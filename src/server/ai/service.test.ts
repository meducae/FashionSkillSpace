/**
 * End-to-end tests of the AI pipeline against a real (in-memory) database, the platform's real services and
 * the fake Codex CLI: context → views → Codex → schema → references → persist → human decisions.
 */
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { CreativeReview, ProjectPlan, TalentMatch } from "@/contracts/ai";
import type { AssetManifest } from "@/contracts/asset";
import type { Viewer } from "@/contracts/domain";
import type { ProjectEvent } from "@/contracts/realtime";
import type { Ctx } from "@/server/context";
import { openDatabase, type Db } from "@/server/db";
import * as t from "@/server/db/schema";
import { createBlobStore } from "@/server/storage/blobs";
import { createDesign, createVersion } from "@/server/services/versions";
import { parseState } from "@/server/dto/versions";
import { AiError } from "./errors";
import { acceptProposal, pinObservation, rejectProposal, undoProposal } from "./proposals";
import { aiRuns } from "./schema";
import { cancelRun, getRunDetail, listRuns, recoverInterrupted, startRun } from "./service";
import { clearUsageLimit } from "./status";
import type { AiRunDetail } from "@/features/ai/api-types";

vi.mock("@/server/library", () => ({
  loadCatalog: () => ({
    schema: "atelier/library-catalog@1",
    garments: [],
    accessories: [],
    mannequins: [],
    environments: [],
    materials: [
      {
        id: "silk-satin",
        name: { en: "Silk satin", uz: "Atlas ipak", ru: "Шёлковый атлас" },
        category: "silk",
        description: { en: "", uz: "", ru: "" },
        maps: { baseColor: null, normal: null, roughness: null, ao: null },
        tileSizeCm: 10,
        defaults: { color: "#f2efe9", roughness: 0.3, metalness: 0, sheen: 0.6, sheenColor: "#ffffff", sheenRoughness: 0.4 },
        tintable: true,
        thumbnail: "/library/materials/silk-satin/thumb.webp",
        license: { license: "CC0-1.0", title: "t", author: "a", sourceUrl: "https://example.org", attribution: null, modifications: null },
      },
    ],
  }),
  knownFabricIds: () => new Set(["silk-satin"]),
}));

const FAKE = fileURLToPath(new URL("./codex/__fixtures__/fake-codex.mjs", import.meta.url));
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);

let tmp: string;
let db: Db;
let ctx: Ctx;
const events: ProjectEvent[] = [];
const ids = { designId: "", v1: "", v2: "" };

function viewer(id: string, role: Viewer["primaryRole"], brandIds: string[] = []): Viewer {
  return { id, handle: id, name: `Person ${id.slice(2)}`, avatarUrl: null, primaryRole: role, headline: null, location: null, isSeed: false, email: `${id}@x.test`, locale: "en", brandIds };
}
const designer = viewer("u_designer", "designer");
const director = viewer("u_director", "art_director");
const outsider = viewer("u_outsider", "designer");
const houseRep = viewer("u_rep", "brand_rep", ["b_house"]);

async function answer(value: unknown) {
  const file = path.join(tmp, `answer-${Math.random().toString(36).slice(2)}.json`);
  await writeFile(file, typeof value === "string" ? value : JSON.stringify(value));
  process.env.FAKE_CODEX_OUTPUT = file;
}

async function finished(id: string, as: Viewer = designer): Promise<AiRunDetail> {
  for (let i = 0; i < 400; i++) {
    const detail = getRunDetail(ctx, as, id);
    if (["succeeded", "failed", "cancelled"].includes(detail.run.status)) return detail;
    await new Promise((r) => setTimeout(r, 15));
  }
  throw new Error("run did not finish");
}

const manifest = {
  schema: "atelier/asset-manifest@1",
  kind: "garment",
  bytes: 10,
  originalBytes: 10,
  generator: null,
  bounds: { min: [-0.3, 0, -0.2], max: [0.3, 1.4, 0.2] },
  dimensionsCm: [60, 140, 40],
  triangles: 100,
  vertices: 100,
  meshes: 2,
  materials: 2,
  textures: 0,
  maxTextureSize: 0,
  hasUVs: true,
  parts: [
    { id: "p0-shell", name: "Shell", materialIndex: 0, meshNames: ["shell"], triangles: 60, hasUVs: true, baseColor: "#222222", textures: [], bounds: { min: [-0.3, 0.2, -0.2], max: [0.3, 1.4, 0.2] } },
    { id: "p1-lining", name: "Lining", materialIndex: 1, meshNames: ["lining"], triangles: 40, hasUVs: true, baseColor: "#5a1e1e", textures: [], bounds: { min: [-0.28, 0.3, -0.18], max: [0.28, 1.3, 0.18] } },
  ],
  variants: [],
  extensionsUsed: [],
  validation: { errors: 0, warnings: 0, infos: 0, messages: [] },
  optimizations: [],
} as unknown as AssetManifest;

beforeAll(async () => {
  tmp = await mkdtemp(path.join(os.tmpdir(), "atelier-ai-svc-"));
  Object.assign(process.env, {
    ATELIER_DATA_DIR: tmp,
    CODEX_BIN: FAKE,
    ATELIER_AI_TEST_DOUBLE: "1",
    FAKE_CODEX_LOG: path.join(tmp, "invocations.jsonl"),
    FAKE_CODEX_DELAY_MS: "5",
  });
  db = openDatabase(":memory:");
  const blobs = createBlobStore(path.join(tmp, "blobs"));
  ctx = { db, blobs, now: () => new Date(), publish: (e) => events.push(e) };
  const at = new Date().toISOString();

  for (const v of [designer, director, outsider, houseRep])
    db.insert(t.users).values({ id: v.id, email: v.email, handle: v.handle, name: v.name, primaryRole: v.primaryRole, createdAt: at }).run();
  db.insert(t.brands).values({ id: "b_house", slug: "house", name: "Maison Test", identity: { palette: ["#6b4f3a"], values: ["restraint"], voice: "quiet", references: [] }, createdAt: at }).run();
  db.insert(t.brandMembers).values({ brandId: "b_house", userId: houseRep.id, createdAt: at }).run();
  db.insert(t.briefs)
    .values({
      id: "br_1",
      brandId: "b_house",
      title: "Quiet resort",
      summary: "A resort capsule.",
      creativeDirection: "Earth tones, fluid silhouettes.",
      targetAudience: "Women 25–45",
      identity: { palette: ["#6b4f3a", "#e9e1d4"], values: ["restraint"], voice: "quiet", references: ["1970s Tashkent"] },
      requirements: ["Two looks"],
      deliverables: ["Signed-off renders"],
      opensAt: at,
      submissionDeadline: new Date(Date.now() + 21 * 86_400_000).toISOString(),
      requiredRoles: [{ role: "designer", count: 1 }],
      evaluationCriteria: [{ id: "c-brand", name: "Brand fit", description: "Fits the house", weight: 100 }],
      compensation: { kind: "paid", detail: "Fee" },
      ipTerms: "Team keeps credit.",
      status: "open",
      createdAt: at,
      updatedAt: at,
    })
    .run();
  db.insert(t.projects).values({ id: "pr_1", title: "Resort capsule", visibility: "private", briefId: "br_1", ownerId: designer.id, createdAt: at, updatedAt: at }).run();
  db.insert(t.projectMembers).values({ projectId: "pr_1", userId: designer.id, roles: ["designer"], joinedAt: at }).run();
  db.insert(t.projectMembers).values({ projectId: "pr_1", userId: director.id, roles: ["art_director"], joinedAt: at }).run();

  const glb = await blobs.put(new TextEncoder().encode("glTF-fake-asset"));
  db.insert(t.blobs).values({ hash: glb.hash, size: glb.size, contentType: "model/gltf-binary", createdAt: at }).run();
  db.insert(t.assets).values({ id: "dress-test", kind: "garment", name: "Column dress", blobHash: glb.hash, originalBlobHash: glb.hash, manifest, createdAt: at }).run();

  const { designId, versionId } = await createDesign(ctx, designer, "pr_1", { title: "Look 1", category: "dress", assetId: "dress-test" });
  ids.designId = designId;
  ids.v1 = versionId;
  const alt = db.select().from(t.alternatives).where(eq(t.alternatives.designId, designId)).get()!;
  const v1 = db.select().from(t.versions).where(eq(t.versions.id, versionId)).get()!;
  const s1 = parseState(v1);
  const v2 = await createVersion(ctx, designer, {
    designId,
    alternativeId: alt.id,
    parentVersionId: versionId,
    state: { ...s1, parts: { "p1-lining": { color: "#5a1e1e" } } },
    note: "Lining to oxblood.",
    origin: "manual",
  });
  ids.v2 = v2.id;

  const png = await blobs.put(PNG);
  db.insert(t.blobs).values({ hash: png.hash, size: png.size, contentType: "image/png", createdAt: at }).run();
  db.insert(t.versionPreviews).values({ versionId: v2.id, view: "front", blobHash: png.hash, width: 2, height: 2, createdAt: at }).run();
  // As a real upload through the previews API would: the blob is referenced by this project (restores copy previews).
  db.insert(t.blobRefs).values({ hash: png.hash, scope: "project", projectId: "pr_1", userId: null, refType: "preview", refId: v2.id, createdAt: at }).run();
});

afterAll(async () => {
  await rm(tmp, { recursive: true, force: true });
});

beforeEach(() => {
  clearUsageLimit();
  process.env.FAKE_CODEX_SCENARIO = "success";
});

const review: CreativeReview = {
  summary: "The oxblood lining fights the brief's earth palette.",
  scores: [
    { criterionId: "colour_harmony", label: "Colour harmony", score: 3, rationale: "Lining is louder than the shell." },
    { criterionId: "c-brand", label: "Brand fit", score: 3, rationale: "Close, the lining breaks the quiet voice." },
    { criterionId: "invented", label: "Invented", score: 5, rationale: "x" },
  ],
  observations: [
    { id: "o1", kind: "issue", title: "Lining too saturated", detail: "Oxblood reads louder than the palette.", partId: "p1-lining", view: "front", severity: "medium" },
    { id: "o2", kind: "issue", title: "Pocket flap", detail: "Not on this garment.", partId: "p7-pocket", view: null, severity: "low" },
  ],
  proposals: [
    { id: "p1", title: "Walnut lining", rationale: "Brings the lining into the house palette.", expectedEffect: "Quieter interior.", patch: [{ op: "set_part", partId: "p1-lining", set: { color: "#6b4f3a", material: "silk-satin" } }] },
    { id: "p2", title: "Ghost part", rationale: "x", expectedEffect: "x", patch: [{ op: "set_part", partId: "p9-ghost", set: { color: "#000000" } }] },
  ],
  outOfScope: ["Drape of the satin lining needs a physical sample."],
};

describe("creative review", () => {
  let detail: AiRunDetail;

  it("runs the whole pipeline with real steps and records what validation dropped", async () => {
    await answer(review);
    const started = await startRun(ctx, designer, { kind: "creative_review", versionId: ids.v2, focus: "Is the lining right?" }, () => ctx);
    expect(["queued", "running"]).toContain(started.run.status);
    detail = await finished(started.run.id);
    expect(detail.run.status).toBe("succeeded");
    expect(detail.run.model).toBe("test-double");
    expect(detail.run.steps.map((s) => [s.key, s.status])).toEqual([
      ["context", "done"],
      ["views", "done"],
      ["dispatch", "done"],
      ["reasoning", "done"],
      ["output", "done"],
      ["schema", "done"],
      ["references", "done"],
      ["persist", "done"],
    ]);
    expect(detail.run.dropped.map((d) => d.reason)).toEqual(["unknown_criterion:invented", "unknown_part:p7-pocket", "unknown_part:p9-ghost"]);
    const output = detail.run.output as CreativeReview;
    expect(output.proposals.map((p) => p.id)).toEqual(["p1"]);
    expect(detail.context).toMatchObject({
      kind: "creative_review",
      brief: { id: "br_1", title: "Quiet resort", house: "Maison Test" },
      parts: 2,
      changes: 1,
      views: [{ view: "front" }],
      focus: "Is the lining right?",
      partNames: { "p0-shell": "Shell", "p1-lining": "Lining" },
      fabricNames: { "silk-satin": "Silk satin" },
    });
    expect(detail.proposals).toHaveLength(1);
    expect(detail.proposals[0].changedPartIds).toEqual(["p1-lining"]);
    expect(detail.proposals[0].previewState?.parts["p1-lining"]).toEqual({ color: "#6b4f3a", material: "silk-satin" });
    expect(events.some((e) => e.type === "ai.run.updated" && e.runId === detail.run.id && e.status === "succeeded")).toBe(true);
  });

  it("showed the model the brief, the diff and the rendered view — and nothing from outside the platform", async () => {
    const { readFile } = await import("node:fs/promises");
    const calls = (await readFile(process.env.FAKE_CODEX_LOG!, "utf8")).trim().split("\n").map((l) => JSON.parse(l));
    const call = calls.at(-1);
    expect(call.prompt).toContain("Quiet resort");
    expect(call.prompt).toContain("Lining (p1-lining)");
    expect(call.prompt).toContain("Is the lining right?");
    expect(call.images).toHaveLength(1);
    expect(call.images[0].exists).toBe(true);
    expect(call.schema.additionalProperties).toBe(false);
  });

  it("lists runs only for a concrete target", () => {
    expect(() => listRuns(ctx, designer, { kind: "creative_review" })).toThrow(/filter by/);
  });

  it("lets the team read it, but not outsiders", () => {
    expect(getRunDetail(ctx, director, detail.run.id).run.id).toBe(detail.run.id);
    expect(() => getRunDetail(ctx, outsider, detail.run.id)).toThrow(/not found/);
    expect(listRuns(ctx, director, { versionId: ids.v2 }).map((r) => r.id)).toContain(detail.run.id);
    expect(listRuns(ctx, outsider, { versionId: ids.v2 })).toEqual([]);
  });

  it("accepting a proposal creates an attributed ai_proposal version authored by the human", async () => {
    const { proposal, version } = await acceptProposal(ctx, designer, detail.proposals[0].id, {});
    expect(proposal.status).toBe("accepted");
    expect(proposal.resultingVersionId).toBe(version.id);
    expect(version.origin).toBe("ai_proposal");
    expect(version.aiRunId).toBe(detail.run.id);
    expect(version.author.id).toBe(designer.id);
    expect(version.credits).toEqual([{ userId: designer.id, role: "designer", contribution: "Walnut lining" }]);
    const row = db.select().from(t.versions).where(eq(t.versions.id, version.id)).get()!;
    expect(parseState(row).parts["p1-lining"]).toEqual({ color: "#6b4f3a", material: "silk-satin" });
    await expect(acceptProposal(ctx, designer, detail.proposals[0].id, {})).rejects.toMatchObject({ code: "proposal_decided" });
  });

  it("undo restores the reviewed version as a new restore version on the same line, and only while it is the head", async () => {
    const applied = getRunDetail(ctx, designer, detail.run.id).proposals[0];
    expect(applied.resultingIsHead).toBe(true);
    expect(applied.undoneVersionNumber).toBeNull();
    await expect(undoProposal(ctx, outsider, applied.id, { note: "Undo" })).rejects.toMatchObject({ code: "not_found" });
    const { proposal, version } = await undoProposal(ctx, designer, applied.id, { note: "Undo: Walnut lining" });
    expect(version.origin).toBe("restore");
    expect(version.restoredFromVersionId).toBe(applied.baseVersionId);
    expect(version.parentId).toBe(applied.resultingVersionId);
    expect(version.note).toBe("Undo: Walnut lining");
    expect(proposal.status).toBe("accepted"); // history stays honest: it was applied, then undone
    expect(proposal.resultingIsHead).toBe(false);
    expect(proposal.undoneVersionNumber).toBe(version.number);
    const restored = db.select().from(t.versions).where(eq(t.versions.id, version.id)).get()!;
    const base = db.select().from(t.versions).where(eq(t.versions.id, applied.baseVersionId)).get()!;
    expect(parseState(restored)).toEqual(parseState(base));
    // The line has moved on (the restore is now the head): a second undo is refused.
    await expect(undoProposal(ctx, designer, applied.id, { note: "again" })).rejects.toMatchObject({ code: "proposal_stale" });
  });

  it("refuses to accept a proposal for a version the line has moved past", async () => {
    await answer({ ...review, proposals: [review.proposals[0]] });
    const run = await finished((await startRun(ctx, designer, { kind: "creative_review", versionId: ids.v2 }, () => ctx)).run.id);
    expect(run.proposals).toHaveLength(1);
    await expect(acceptProposal(ctx, designer, run.proposals[0].id, {})).rejects.toMatchObject({ code: "proposal_stale" });
    const rejected = rejectProposal(ctx, director, run.proposals[0].id, { reason: "Line moved" });
    expect(rejected.status).toBe("rejected");
    expect(rejected.decidedBy?.id).toBe(director.id);
    // Only an applied suggestion can be undone.
    await expect(undoProposal(ctx, designer, rejected.id, { note: "Undo" })).rejects.toMatchObject({ code: "invalid_input" });
  });

  it("pins an observation as an AI note anchored at the part, once", () => {
    const first = pinObservation(ctx, director, detail.run.id, "o1", {});
    expect(first.created).toBe(true);
    const note = db.select().from(t.notes).where(eq(t.notes.id, first.noteId)).get()!;
    expect(note.kind).toBe("ai");
    expect(note.authorId).toBeNull();
    expect(note.requestedById).toBe(director.id);
    expect(note.aiRunId).toBe(detail.run.id);
    expect(note.anchor?.partId).toBe("p1-lining");
    expect(pinObservation(ctx, designer, detail.run.id, "o1", {})).toMatchObject({ noteId: first.noteId, created: false });
    expect(getRunDetail(ctx, designer, detail.run.id).pinned).toEqual([{ observationId: "o1", noteId: first.noteId, noteNumber: note.number }]);
  });

  it("outsiders cannot start a review", async () => {
    await expect(startRun(ctx, outsider, { kind: "creative_review", versionId: ids.v2 }, () => ctx)).rejects.toMatchObject({ code: "not_found" });
  });
});

describe("composer attachments", () => {
  it("a text-only review without the brief sends no images and no brief, but still offers both back", async () => {
    await answer({ ...review, proposals: [] });
    const run = await finished(
      (await startRun(ctx, designer, { kind: "creative_review", versionId: ids.v2, withViews: false, withBrief: false }, () => ctx)).run.id,
    );
    expect(run.run.status).toBe("succeeded");
    expect(run.context).toMatchObject({ kind: "creative_review", brief: null, briefAvailable: { id: "br_1" }, views: [], criteria: { brief: 0 } });
    const { readFile } = await import("node:fs/promises");
    const call = (await readFile(process.env.FAKE_CODEX_LOG!, "utf8")).trim().split("\n").map((l) => JSON.parse(l)).at(-1);
    expect(call.images).toHaveLength(0);
    expect(call.prompt).toContain('"brief": null');
  });

  it("the summary carries each part's look and the library swatches for visual suggestions", async () => {
    await answer({ ...review, proposals: [] });
    const run = await finished((await startRun(ctx, designer, { kind: "creative_review", versionId: ids.v2 }, () => ctx)).run.id);
    const c = run.context as Extract<NonNullable<typeof run.context>, { kind: "creative_review" }>;
    expect(Object.keys(c.looks ?? {})).toContain("p1-lining");
    expect(c.looks?.["p1-lining"]).toHaveProperty("authoredColor");
    expect(Object.values(c.fabricInfo ?? {}).every((f) => typeof f.thumbnail === "string" && /^#[0-9a-f]{6}$/i.test(f.color))).toBe(true);
  });
});

describe("failures are explicit and typed", () => {
  it("a usage limit fails the run with the reset time, and later starts fail fast without a run", async () => {
    process.env.FAKE_CODEX_SCENARIO = "usage_limit";
    const run = await finished((await startRun(ctx, designer, { kind: "creative_review", versionId: ids.v2 }, () => ctx)).run.id);
    expect(run.run.status).toBe("failed");
    expect(run.run.error?.code).toBe("usage_limited");
    expect(run.retryAt).toMatch(/T/);
    expect(run.run.steps.find((s) => s.status === "failed")?.key).toBe("reasoning");
    const before = db.select().from(aiRuns).all().length;
    const err = await startRun(ctx, designer, { kind: "creative_review", versionId: ids.v2 }, () => ctx).catch((e) => e);
    expect(err).toBeInstanceOf(AiError);
    expect((err as AiError).code).toBe("usage_limited");
    expect(db.select().from(aiRuns).all().length).toBe(before);
  });

  it("a non-JSON answer fails at the schema step", async () => {
    process.env.FAKE_CODEX_SCENARIO = "not_json";
    const run = await finished((await startRun(ctx, designer, { kind: "creative_review", versionId: ids.v2 }, () => ctx)).run.id);
    expect(run.run.error?.code).toBe("schema_invalid");
    expect(run.run.steps.find((s) => s.key === "schema")?.status).toBe("failed");
    expect(run.run.output).toBeNull();
  });

  it("cancelling a running run kills Codex and records it", async () => {
    process.env.FAKE_CODEX_SCENARIO = "hang";
    const started = await startRun(ctx, designer, { kind: "creative_review", versionId: ids.v2 }, () => ctx);
    for (let i = 0; i < 200 && getRunDetail(ctx, designer, started.run.id).run.status !== "running"; i++) await new Promise((r) => setTimeout(r, 10));
    await new Promise((r) => setTimeout(r, 150));
    cancelRun(ctx, designer, started.run.id);
    const run = await finished(started.run.id);
    expect(run.run.status).toBe("cancelled");
    expect(run.run.error?.code).toBe("cancelled");
  });

  it("a second click while a review is running returns the same run", async () => {
    process.env.FAKE_CODEX_SCENARIO = "hang";
    const a = await startRun(ctx, designer, { kind: "creative_review", versionId: ids.v2 }, () => ctx);
    const b = await startRun(ctx, designer, { kind: "creative_review", versionId: ids.v2 }, () => ctx);
    expect(b.run.id).toBe(a.run.id);
    cancelRun(ctx, designer, a.run.id);
    await finished(a.run.id);
  });

  it("marks runs lost to a restart as interrupted", () => {
    const at = new Date(Date.now() - 120_000).toISOString();
    db.insert(aiRuns)
      .values({ id: "air_ghost", kind: "creative_review", status: "running", model: "m", reasoningEffort: "low", requestedById: designer.id, projectId: "pr_1", designId: ids.designId, versionId: ids.v2, locale: "en", input: {}, createdAt: at, updatedAt: at, heartbeatAt: at, steps: [{ key: "reasoning", status: "active", at }] })
      .run();
    expect(recoverInterrupted(ctx)).toBe(1);
    const run = getRunDetail(ctx, designer, "air_ghost").run;
    expect(run.status).toBe("failed");
    expect(run.error?.code).toBe("interrupted");
    expect(run.steps[0].status).toBe("failed");
  });
});

describe("change note", () => {
  it("narrates the server-computed diff and stays private to its requester", async () => {
    await answer({ note: "Lining toned down to walnut (#6b4f3a)." });
    const base = db.select().from(t.versions).where(eq(t.versions.id, ids.v2)).get()!;
    const state = { ...parseState(base), parts: { "p1-lining": { color: "#6b4f3a" } } };
    const run = await finished((await startRun(ctx, designer, { kind: "change_note", designId: ids.designId, baseVersionId: ids.v2, state }, () => ctx)).run.id);
    expect(run.run.status).toBe("succeeded");
    expect(run.run.output).toEqual({ note: "Lining toned down to walnut (#6b4f3a)." });
    expect(run.context).toEqual({ kind: "change_note", changes: 1, baseVersion: 2 });
    expect(() => getRunDetail(ctx, director, run.run.id)).toThrow(/not found/);
    await expect(
      startRun(ctx, designer, { kind: "change_note", designId: ids.designId, baseVersionId: ids.v2, state: parseState(base) }, () => ctx),
    ).rejects.toMatchObject({ code: "invalid_input" });
  });
});

describe("project plan and talent", () => {
  it("plans a brief for the house only, with validated dependencies and weights", async () => {
    const plan: ProjectPlan = {
      title: "Quiet resort capsule",
      summary: "Two looks in earth tones.",
      roles: [{ role: "designer", count: 1, responsibility: "Looks", why: "Core" }],
      milestones: [{ key: "m1", title: "Develop", dueInDays: 10, deliverables: ["2 looks"] }],
      tasks: [
        { key: "t1", title: "Silhouettes", description: "d", role: "designer", milestoneKey: "m1", dependsOn: ["t2"] },
        { key: "t2", title: "Fabrics", description: "d", role: "designer", milestoneKey: "m1", dependsOn: ["t1"] },
      ],
      evaluationCriteria: [{ key: "c1", name: "Brand fit", description: "d", weight: 80 }],
      deliverables: [],
      risks: [],
      questionsForBrand: [],
    };
    await answer(plan);
    await expect(startRun(ctx, designer, { kind: "project_plan", briefId: "br_1" }, () => ctx)).rejects.toMatchObject({ code: "forbidden" });
    const run = await finished((await startRun(ctx, houseRep, { kind: "project_plan", briefId: "br_1" }, () => ctx)).run.id, houseRep);
    expect(run.run.status).toBe("succeeded");
    const out = run.run.output as ProjectPlan;
    expect(out.tasks.map((x) => x.dependsOn)).toEqual([[], ["t1"]]);
    expect(out.evaluationCriteria[0].weight).toBe(100);
    expect(run.run.dropped.map((d) => d.reason)).toEqual(["dependency_cycle:t1→t2", "weights_normalised:80"]);
    expect(run.context).toMatchObject({ kind: "project_plan", brief: { id: "br_1" }, daysToDeadline: 21 });
  });

  it("only ranks given candidates and only keeps claims citing their own visible evidence", async () => {
    const at = new Date().toISOString();
    db.insert(t.projects).values({ id: "pr_pub", title: "Public archive", visibility: "public", ownerId: designer.id, createdAt: at, updatedAt: at }).run();
    db.insert(t.evidence)
      .values([
        { id: "ev_pub", userId: designer.id, kind: "approved_version", role: "designer", skills: ["colour_direction"], projectId: "pr_pub", credibility: 1, outcome: 1, scope: 1, sourceKey: "s1", createdAt: at },
        { id: "ev_private", userId: director.id, kind: "review_given", role: "art_director", skills: ["critique"], projectId: "pr_1", statement: "Private statement about the capsule", credibility: 1, outcome: 1, scope: 1, sourceKey: "s2", createdAt: at },
      ])
      .run();
    const match: TalentMatch = {
      method: "Weighed verified sign-offs.",
      recommendations: [
        { userId: director.id, fit: "promising", summary: "s", gaps: [], reasons: [{ claim: "hidden", evidenceIds: ["ev_private"] }] },
        { userId: designer.id, fit: "strong", summary: "s", gaps: [], reasons: [{ claim: "own", evidenceIds: ["ev_pub"] }, { claim: "borrowed", evidenceIds: ["ev_private"] }] },
        { userId: "u_stranger", fit: "strong", summary: "s", gaps: [], reasons: [{ claim: "c", evidenceIds: ["ev_pub"] }] },
      ],
    };
    await answer(match);
    // QA-012: the rep is personally a member (mentor) of the private project — still, a run every housemate can
    // read must not contain that project's evidence. Visibility is evaluated as the house.
    db.insert(t.projectMembers).values({ projectId: "pr_1", userId: houseRep.id, roles: ["mentor"], joinedAt: at }).run();
    await expect(
      startRun(ctx, designer, { kind: "talent_match", briefId: "br_1", candidateIds: [designer.id] }, () => ctx),
    ).rejects.toMatchObject({ code: "forbidden" });
    const run = await finished(
      (await startRun(ctx, houseRep, { kind: "talent_match", briefId: "br_1", candidateIds: [designer.id, director.id] }, () => ctx)).run.id,
      houseRep,
    );
    expect(run.run.status).toBe("succeeded");
    const out = run.run.output as TalentMatch;
    // The director's own private-project item is part of their record as REDACTED proof → citable;
    // the designer's claim borrowing it is not (foreign evidence).
    expect(out.recommendations.map((r) => r.userId)).toEqual([designer.id, director.id]);
    expect(out.recommendations[0].reasons.map((r) => r.claim)).toEqual(["own"]);
    expect(run.run.dropped.map((d) => d.reason)).toEqual(["foreign_evidence:ev_private", "unknown_candidate:u_stranger"]);
    expect(run.context).toMatchObject({ kind: "talent_match", brief: { id: "br_1", title: "Quiet resort", house: "Maison Test" }, candidates: 2, evidence: 2, candidateIds: [designer.id, director.id] });
    if (run.context?.kind !== "talent_match") throw new Error("context");
    expect(run.context.evidenceIndex.ev_pub).toMatchObject({ userId: designer.id, kind: "approved_version", project: "Public archive", redacted: false });
    expect(run.context.evidenceIndex.ev_private).toMatchObject({ userId: director.id, redacted: true, project: null });
    expect(run.people.map((p) => p.name)).toEqual(["Person designer", "Person director"]);
    // QA-012: even though the rep can personally open the private project, the shared run never contains its
    // title or statement — only the redacted proof any outsider sees on the Folio. And no candidate names.
    const { readFile } = await import("node:fs/promises");
    const call = (await readFile(process.env.FAKE_CODEX_LOG!, "utf8")).trim().split("\n").map((l) => JSON.parse(l)).at(-1);
    expect(call.prompt).toContain("ev_pub");
    expect(call.prompt).toContain("ev_private");
    expect(call.prompt).not.toContain("Resort capsule");
    expect(call.prompt).not.toContain("Private statement");
    expect(call.prompt).not.toContain("Person ");
  });
});

describe("e2e test double (FAKE_CODEX_SCENARIO=auto)", () => {
  it("answers every kind with schema-valid output grounded in the real context, labelled as a test double", async () => {
    process.env.FAKE_CODEX_SCENARIO = "auto";
    const review = await finished((await startRun(ctx, director, { kind: "creative_review", versionId: ids.v2 }, () => ctx)).run.id, director);
    expect(review.run.status).toBe("succeeded");
    expect(review.run.dropped).toEqual([]);
    const output = review.run.output as CreativeReview;
    expect(output.summary.startsWith("[Test double]")).toBe(true);
    expect(output.observations[0].partId).toBe("p0-shell");
    expect(review.proposals).toHaveLength(1);
    expect(review.proposals[0].changedPartIds).toEqual(["p0-shell"]);

    const check = await finished((await startRun(ctx, director, { kind: "brief_check", projectId: "pr_1" }, () => ctx)).run.id, director);
    expect(check.run.status).toBe("succeeded");
    expect(check.run.dropped).toEqual([]);
    const checked = check.run.output as { summary: string; items: { id: string }[] };
    expect(checked.summary.startsWith("[Test double]")).toBe(true);
    if (check.context?.kind !== "brief_check") throw new Error("context");
    // Every brief item gets an answer from the double, so e2e sees a full checklist (no "Not checked").
    expect(checked.items.map((i) => i.id)).toEqual(check.context.checklist.map((c) => c.id));

    const story = await finished(
      (await startRun(ctx, director, { kind: "colour_story", garmentId: "dress-test", state: parseState(db.select().from(t.versions).where(eq(t.versions.id, ids.v2)).get()!) }, () => ctx)).run.id,
      director,
    );
    expect(story.run.status).toBe("succeeded");
    expect(story.run.dropped).toEqual([]);
    expect((story.run.output as { options: { name: string }[] }).options.map((o) => o.name)).toEqual(["[Test double] Story one", "[Test double] Story two"]);

    const plan = await finished((await startRun(ctx, houseRep, { kind: "project_plan", briefId: "br_1" }, () => ctx)).run.id, houseRep);
    expect(plan.run.status).toBe("succeeded");
    expect((plan.run.output as ProjectPlan).evaluationCriteria.map((c) => c.weight)).toEqual([100]);

    const talent = await finished(
      (await startRun(ctx, houseRep, { kind: "talent_match", briefId: "br_1", candidateIds: [designer.id, director.id] }, () => ctx)).run.id,
      houseRep,
    );
    expect(talent.run.status).toBe("succeeded");
    // the director's private-project item is included as redacted proof, so both are rankable
    expect((talent.run.output as TalentMatch).recommendations.map((r) => r.userId)).toEqual([designer.id, director.id]);

    const base = db.select().from(t.versions).where(eq(t.versions.id, ids.v2)).get()!;
    const state = { ...parseState(base), parts: { "p1-lining": { color: "#1f3a5f" } } };
    const note = await finished((await startRun(ctx, designer, { kind: "change_note", designId: ids.designId, baseVersionId: ids.v2, state }, () => ctx)).run.id);
    expect((note.run.output as { note: string }).note).toContain("Lining (p1-lining)");
  });
});

describe("hardening (security review)", () => {
  it("a run whose model tries a tool fails tool_blocked and keeps nothing", async () => {
    process.env.FAKE_CODEX_SCENARIO = "tool_item";
    const run = await finished((await startRun(ctx, designer, { kind: "creative_review", versionId: ids.v2 }, () => ctx)).run.id);
    expect(run.run.status).toBe("failed");
    expect(run.run.error?.code).toBe("tool_blocked");
    expect(run.run.output).toBeNull();
    expect(run.proposals).toEqual([]);
  });

  it("refuses a change note whose working state names an asset the project cannot use", async () => {
    const at = new Date().toISOString();
    db.insert(t.projects).values({ id: "pr_other", title: "Other", visibility: "private", ownerId: outsider.id, createdAt: at, updatedAt: at }).run();
    const glb = db.select().from(t.assets).where(eq(t.assets.id, "dress-test")).get()!;
    db.insert(t.assets).values({ ...glb, id: "secret-asset", projectId: "pr_other", name: "Unreleased capsule coat" }).run();
    const base = db.select().from(t.versions).where(eq(t.versions.id, ids.v2)).get()!;
    const state = { ...parseState(base), base: { assetId: "secret-asset", blobHash: glb.blobHash } };
    await expect(startRun(ctx, designer, { kind: "change_note", designId: ids.designId, baseVersionId: ids.v2, state }, () => ctx)).rejects.toMatchObject({
      code: "invalid_input",
    });
  });

  it("limits a person to two active runs on the shared slot", async () => {
    process.env.FAKE_CODEX_SCENARIO = "hang";
    const base = db.select().from(t.versions).where(eq(t.versions.id, ids.v2)).get()!;
    const a = await startRun(ctx, designer, { kind: "creative_review", versionId: ids.v2 }, () => ctx);
    const b = await startRun(ctx, designer, { kind: "change_note", designId: ids.designId, baseVersionId: ids.v2, state: { ...parseState(base), parts: { "p1-lining": { color: "#123456" } } } }, () => ctx);
    await expect(startRun(ctx, designer, { kind: "brief_check", projectId: "pr_1" }, () => ctx)).rejects.toMatchObject({ code: "too_many_runs" });
    cancelRun(ctx, designer, b.run.id);
    cancelRun(ctx, designer, a.run.id);
    await finished(a.run.id);
    await finished(b.run.id);
  });
});

describe("brief check (D-017)", () => {
  it("checks every brief item against the team's package, citing package versions only", async () => {
    const head = db.select().from(t.alternatives).where(and(eq(t.alternatives.designId, ids.designId), eq(t.alternatives.kind, "main"))).get()!.headVersionId!;
    await answer({
      summary: "Two looks are not there yet; renders are missing.",
      items: [
        { id: "r1", kind: "requirement", text: "Two looks", status: "partly", rationale: "One look so far.", versionIds: [head] },
        { id: "d1", kind: "deliverable", text: "Signed-off renders", status: "not_evidenced", rationale: "No previews.", versionIds: [] },
        { id: "c-brand", kind: "requirement", text: "Brand fit", status: "met", rationale: "On palette.", versionIds: [head] },
        { id: "r1", kind: "requirement", text: "dup", status: "met", rationale: "x", versionIds: [head] },
        { id: "d1", kind: "deliverable", text: "x", status: "met", rationale: "x", versionIds: ["ver_from_elsewhere"] },
      ],
      missing: ["Add the second look", "Capture front/back/three-quarter renders"],
    });
    await expect(startRun(ctx, outsider, { kind: "brief_check", projectId: "pr_1" }, () => ctx)).rejects.toMatchObject({ code: "not_found" });
    const run = await finished((await startRun(ctx, designer, { kind: "brief_check", projectId: "pr_1", statement: "Our resort look." }, () => ctx)).run.id);
    expect(run.run.status).toBe("succeeded");
    expect(run.context).toMatchObject({
      kind: "brief_check",
      brief: { id: "br_1" },
      versions: 1,
      items: 3,
      checklist: [
        { id: "r1", kind: "requirement", text: "Two looks" },
        { id: "d1", kind: "deliverable", text: "Signed-off renders" },
        { id: "c-brand", kind: "criterion" },
      ],
    });
    const out = run.run.output as { items: { id: string; kind: string; status: string }[] };
    expect(out.items.map((i) => [i.id, i.kind, i.status])).toEqual([
      ["r1", "requirement", "partly"],
      ["d1", "deliverable", "not_evidenced"],
      ["c-brand", "criterion", "met"],
    ]);
    expect(run.run.dropped.map((d) => d.reason)).toEqual(["kind_corrected:c-brand", "duplicate:r1", "duplicate:d1"]);
    const { readFile } = await import("node:fs/promises");
    const call = (await readFile(process.env.FAKE_CODEX_LOG!, "utf8")).trim().split("\n").map((l) => JSON.parse(l)).at(-1);
    expect(call.prompt).toContain("Our resort look.");
    // the project's team (house members included) can read it; a stranger cannot
    expect(getRunDetail(ctx, director, run.run.id).run.id).toBe(run.run.id);
    expect(() => getRunDetail(ctx, outsider, run.run.id)).toThrow(/not found/);
  });

  it("refuses a package with versions from another project", async () => {
    await expect(startRun(ctx, designer, { kind: "brief_check", projectId: "pr_1", versionIds: ["ver_nope"] }, () => ctx)).rejects.toMatchObject({
      code: "invalid_input",
    });
  });
});

describe("colour story (garment builder, D-022)", () => {
  it("proposes library-only options for an unsaved look, private to the requester", async () => {
    const state = parseState(db.select().from(t.versions).where(eq(t.versions.id, ids.v2)).get()!);
    await answer({
      options: [
        {
          id: "o1",
          name: "Brick lining",
          reason: "Warmer lining under the shell.",
          parts: [
            { partId: "p1-lining", fabricId: null, colourId: "terracotta" },
            { partId: "p0-shell", fabricId: "velvet-nope", colourId: null },
          ],
        },
        { id: "o2", name: "Ghost", reason: "r", parts: [{ partId: "p9-pocket", fabricId: null, colourId: "teal" }] },
        { id: "o3", name: "Brief", reason: "r", parts: [{ partId: "p0-shell", fabricId: null, colourId: "brief-2" }] },
      ],
    });
    const started = await startRun(ctx, designer, { kind: "colour_story", garmentId: "dress-test", state, briefId: "br_1" }, () => ctx);
    expect(started.run.projectId).toBeNull();
    const run = await finished(started.run.id);
    expect(run.run.status).toBe("succeeded");
    expect((run.run.output as { options: { id: string }[] }).options.map((o) => o.id)).toEqual(["o1", "o3"]);
    expect(run.run.dropped.map((d) => d.reason)).toEqual(["unknown_fabric:velvet-nope", "unknown_part:p9-pocket", "patch_noop:o2"]);
    expect(run.context).toMatchObject({
      kind: "colour_story",
      garment: { id: "dress-test" },
      brief: { id: "br_1", title: "Quiet resort", house: "Maison Test" },
      colourInfo: { "brief-2": { hex: "#e9e1d4", source: "brief" }, terracotta: { hex: "#a5533b", source: "builder" } },
    });
    // The model saw the fabrics and colours to choose from, but not the UI-only refs.
    const { readFile } = await import("node:fs/promises");
    const call = (await readFile(process.env.FAKE_CODEX_LOG!, "utf8")).trim().split("\n").map((l) => JSON.parse(l)).at(-1);
    expect(call.prompt).toContain('"id": "brief-2"');
    expect(call.prompt).not.toContain("fabricInfo");
    expect(call.args).toContain('model_reasoning_effort="low"');
    // An unsaved look in someone's builder is theirs alone.
    expect(() => getRunDetail(ctx, director, run.run.id)).toThrow(/not found/);
  });

  it("refuses a look on another garment and a brief the person cannot see", async () => {
    const state = parseState(db.select().from(t.versions).where(eq(t.versions.id, ids.v2)).get()!);
    await expect(
      startRun(ctx, designer, { kind: "colour_story", garmentId: "dress-test", state: { ...state, base: { ...state.base, assetId: "other" } } }, () => ctx),
    ).rejects.toMatchObject({ code: "invalid_input" });
    await expect(startRun(ctx, designer, { kind: "colour_story", garmentId: "nope", state }, () => ctx)).rejects.toMatchObject({ code: "not_found" });
    await expect(
      startRun(ctx, designer, { kind: "colour_story", garmentId: "dress-test", state, briefId: "br_missing" }, () => ctx),
    ).rejects.toMatchObject({ code: "not_found" });
  });
});

describe("garment proposal (FDS, D-023)", () => {
  it("makes the proposed spec buildable, keeps only real regions and library fabrics, and lists every repair", async () => {
    await answer({
      spec: {
        type: "coat",
        body: { length: 140, ease: 32, flare: 10, shoulderDrop: 2 },
        neckline: "crew",
        sleeve: { length: 63, width: 10, cuff: "none" },
        closure: "buttons",
        hem: "split",
        pockets: { chest: "welt", hip: "welt" },
        panels: { yoke: false, side: true, sleeveStripe: false, edgeTrim: false },
      },
      look: [
        { region: "body", fabricId: "silk-satin", colour: "#253455" },
        { region: "side-panels", fabricId: "adras-silk", colour: "#a5533b" },
        { region: "hood", fabricId: "silk-satin", colour: null },
      ],
      notes: ["Adras is not in the library yet: the side panels use a colour from the adras palette."],
    });
    const started = await startRun(ctx, designer, { kind: "garment_proposal", description: "A long denim coat with adras side panels", briefId: "br_1" }, () => ctx);
    expect(started.run.projectId).toBeNull();
    const run = await finished(started.run.id);
    expect(run.run.status).toBe("succeeded");
    const out = run.run.output as { spec: { body: { length: number }; neckline: string }; look: { region: string; fabricId: string | null }[] };
    expect(out.spec.body.length).toBe(125);
    expect(out.spec.neckline).toBe("lapel");
    expect(out.look).toEqual([
      { region: "body", fabricId: "silk-satin", colour: "#253455" },
      { region: "side-panels", fabricId: null, colour: "#a5533b" },
    ]);
    expect(run.run.dropped.map((d) => d.reason)).toEqual(
      expect.arrayContaining(["spec_repaired:body.length", "spec_repaired:neckline", "unknown_fabric:adras-silk", "region_absent:hood"]),
    );
    expect(run.context).toMatchObject({ kind: "garment_proposal", description: "A long denim coat with adras side panels", brief: { id: "br_1" } });
    const { readFile } = await import("node:fs/promises");
    const call = (await readFile(process.env.FAKE_CODEX_LOG!, "utf8")).trim().split("\n").map((l) => JSON.parse(l)).at(-1);
    expect(call.args).toContain('model_reasoning_effort="low"');
    expect(call.prompt).toContain('"chapan"');
    expect(call.prompt).not.toContain("fabricInfo");
    expect(() => getRunDetail(ctx, director, run.run.id)).toThrow(/not found/);
  });

  it("the e2e test double proposes a buildable jacket from the real context", async () => {
    process.env.FAKE_CODEX_SCENARIO = "auto";
    const run = await finished((await startRun(ctx, designer, { kind: "garment_proposal", description: "A jacket" }, () => ctx)).run.id);
    expect(run.run.status).toBe("succeeded");
    expect(run.run.dropped).toEqual([]);
    const out = run.run.output as { spec: { type: string; panels: { side: boolean } }; look: { region: string }[]; notes: string[] };
    expect(out.spec.type).toBe("jacket");
    expect(out.spec.panels.side).toBe(true);
    expect(out.look.map((l) => l.region)).toEqual(["body", "side-panels"]);
    expect(out.notes[0].startsWith("[Test double]")).toBe(true);
  });
});

describe("reference images (garment proposal)", () => {
  it("re-encodes without metadata, caps the size, and only the uploader can use it", async () => {
    const { default: sharp } = await import("sharp");
    const { storeReferenceImage, ownsReference } = await import("./references");
    // A 2000×1000 JPEG carrying EXIF (as a phone photo would).
    const jpeg = new Uint8Array(
      await sharp({ create: { width: 2000, height: 1000, channels: 3, background: "#253455" } })
        .jpeg()
        .withMetadata({ exif: { IFD0: { Copyright: "secret-camera-owner" } } })
        .toBuffer(),
    );
    expect((await sharp(jpeg).metadata()).exif).toBeDefined();
    const ref = await storeReferenceImage(ctx, designer, jpeg);
    expect([ref.width, ref.height]).toEqual([1024, 512]);
    const stored = await sharp(await ctx.blobs.read(ref.hash)).metadata();
    expect(stored.format).toBe("png");
    expect(stored.exif).toBeUndefined();
    expect(ownsReference(ctx, designer.id, ref.hash)).toBe(true);
    expect(ownsReference(ctx, director.id, ref.hash)).toBe(false);
    await expect(storeReferenceImage(ctx, designer, new TextEncoder().encode("not an image"))).rejects.toMatchObject({ code: "image_invalid" });

    // The run attaches it as the model's image; someone else cannot use it.
    process.env.FAKE_CODEX_SCENARIO = "auto";
    await expect(
      startRun(ctx, director, { kind: "garment_proposal", description: "A jacket like my sketch", referenceHash: ref.hash }, () => ctx),
    ).rejects.toMatchObject({ code: "not_found" });
    const run = await finished((await startRun(ctx, designer, { kind: "garment_proposal", description: "A jacket like my sketch", referenceHash: ref.hash }, () => ctx)).run.id);
    expect(run.run.status).toBe("succeeded");
    expect(run.context).toMatchObject({ kind: "garment_proposal", reference: true });
    expect(run.run.steps.find((s) => s.key === "views")?.detail).toContain('"count":1');
    const { readFile } = await import("node:fs/promises");
    const call = (await readFile(process.env.FAKE_CODEX_LOG!, "utf8")).trim().split("\n").map((l) => JSON.parse(l)).at(-1);
    expect(call.images.map((i: { file: string }) => i.file.split("/").at(-1))).toEqual(["reference.png"]);
  });
});

describe("answers follow the UI language, not the stored profile language", () => {
  it("a person with an English profile reading the Uzbek UI gets an Uzbek creative review prompt", async () => {
    process.env.FAKE_CODEX_SCENARIO = "auto";
    expect(designer.locale).not.toBe("uz");
    const run = await finished((await startRun(ctx, designer, { kind: "creative_review", versionId: ids.v2 }, () => ctx, { locale: "uz" })).run.id);
    expect(run.run.status).toBe("succeeded");
    const row = db.select().from(aiRuns).where(eq(aiRuns.id, run.run.id)).get()!;
    expect(row.locale).toBe("uz");
    const { readFile } = await import("node:fs/promises");
    const call = (await readFile(process.env.FAKE_CODEX_LOG!, "utf8")).trim().split("\n").map((l) => JSON.parse(l)).at(-1);
    expect(call.prompt).toContain("Write every human-readable field in Uzbek, Latin script");
    expect(call.prompt).toContain("stay exactly as given: they are data, not text");
  });
});
