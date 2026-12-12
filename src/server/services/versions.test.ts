import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { hashState } from "@/lib/design-state";
import { alternatives, versions } from "../db/schema";
import { chainVerifierFor, parseState, versionDetail } from "../dto/versions";
import { AppError } from "../errors";
import { createWorld, withParts, type World } from "../test/world";
import { computeStateHash } from "../versioning/hash";
import {
  adoptAlternative,
  archiveAlternative,
  createAlternative,
  createVersion,
  discardDraft,
  getDraft,
  restoreVersion,
  saveDraft,
} from "./versions";

const code = async (p: Promise<unknown> | (() => unknown)) => {
  try {
    await (typeof p === "function" ? p() : p);
  } catch (err) {
    return err instanceof AppError ? err.code : `unexpected: ${String(err)}`;
  }
  return "no error";
};

describe("versioning", () => {
  let w: World;
  let projectId: string;
  beforeEach(async () => {
    w = await createWorld();
    w.person("u-des", "designer");
    w.person("u-tex", "textile_specialist");
    w.person("u-ph", "photographer");
    w.person("u-ad", "art_director");
    w.person("u-out", "designer");
    projectId = w.project("u-des");
    w.member(projectId, "u-tex", ["textile_specialist"]);
    w.member(projectId, "u-ph", ["photographer"]);
    w.member(projectId, "u-ad", ["art_director"]);
  });
  afterEach(() => w.cleanup());

  it("creates a design with V1 (origin import) and a verified chain", async () => {
    const { designId, v1 } = await w.design(projectId, "u-des");
    const row = w.db.select().from(versions).where(eq(versions.id, v1)).get()!;
    expect(row.number).toBe(1);
    expect(row.origin).toBe("import");
    expect(row.parentId).toBeNull();
    expect(row.stateHash).toBe(await hashState(parseState(row)));
    expect(chainVerifierFor(w.db, [designId]).verify(v1)).toBe(true);
    expect(w.events.some((e) => e.type === "version.created" && e.versionId === v1)).toBe(true);
  });

  it("server stateHash equals the isomorphic hashState()", async () => {
    const s = withParts(w.initialState(), { "p0-shell": { color: "#AABBCC", roughness: 0.123456 } });
    expect(computeStateHash(s)).toBe(await hashState(s));
  });

  it("saves a manual version chained to its parent; rejects a stale parent with 409 + head", async () => {
    const { designId, mainId, v1 } = await w.design(projectId, "u-des");
    w.advance();
    const v2 = await createVersion(w.ctx, { id: "u-des" }, {
      designId,
      alternativeId: mainId,
      parentVersionId: v1,
      state: withParts(w.initialState(), { "p0-shell": { color: "#7a2e2a" } }),
      note: "Madder shell",
      origin: "manual",
    });
    expect(v2.number).toBe(2);
    expect(v2.parentId).toBe(v1);
    const row2 = w.db.select().from(versions).where(eq(versions.id, v2.id)).get()!;
    const row1 = w.db.select().from(versions).where(eq(versions.id, v1)).get()!;
    expect(row2.parentHash).toBe(row1.hash);
    // Another collaborator still editing from V1:
    let caught: AppError | null = null;
    try {
      await createVersion(w.ctx, { id: "u-tex" }, {
        designId,
        alternativeId: mainId,
        parentVersionId: v1,
        state: withParts(w.initialState(), { "p0-shell": { roughness: 0.6 } }),
        note: "Finish",
        origin: "manual",
      });
    } catch (err) {
      caught = err as AppError;
    }
    expect(caught?.code).toBe("version_conflict");
    expect(caught?.status).toBe(409);
    expect((caught?.details as { headVersionId: string }).headVersionId).toBe(v2.id);
    expect((caught?.details as { head: { id: string } }).head.id).toBe(v2.id);
  });

  it("detects tampering anywhere in the chain", async () => {
    const { designId, mainId, v1 } = await w.design(projectId, "u-des");
    const v2 = await createVersion(w.ctx, { id: "u-des" }, {
      designId,
      alternativeId: mainId,
      parentVersionId: v1,
      state: withParts(w.initialState(), { "p0-shell": { color: "#112233" } }),
      note: "x",
      origin: "manual",
    });
    expect(versionDetail(w.db, w.db.select().from(versions).where(eq(versions.id, v2.id)).get()!).integrity).toBe("verified");
    // Bypass the triggers (as an attacker with file access would) and rewrite V1's note.
    w.db.$client.exec("DROP TRIGGER versions_no_update");
    w.db.$client.prepare("UPDATE versions SET note = 'forged' WHERE id = ?").run(v1);
    const verifier = chainVerifierFor(w.db, [designId]);
    expect(verifier.verify(v1)).toBe(false);
    expect(verifier.verify(v2.id)).toBe(false); // a broken ancestor breaks every descendant
    expect(versionDetail(w.db, w.db.select().from(versions).where(eq(versions.id, v2.id)).get()!).integrity).toBe("broken");
  });

  it("enforces role capabilities per kind of change", async () => {
    const { designId, mainId, v1 } = await w.design(projectId, "u-des");
    // A photographer may re-light but not re-colour.
    expect(
      await code(
        createVersion(w.ctx, { id: "u-ph" }, {
          designId,
          alternativeId: mainId,
          parentVersionId: v1,
          state: withParts(w.initialState(), { "p0-shell": { color: "#000000" } }),
          note: "x",
          origin: "manual",
        }),
      ),
    ).toBe("capability_field");
    const lit = await createVersion(w.ctx, { id: "u-ph" }, {
      designId,
      alternativeId: mainId,
      parentVersionId: v1,
      state: { ...w.initialState(), presentation: { ...w.initialState().presentation, exposure: 1.4 } },
      note: "Brighter key light for the lookbook",
      origin: "manual",
    });
    expect(lit.credits[0]).toMatchObject({ userId: "u-ph", role: "photographer" });
    // The art director has no design.version.
    expect(
      await code(
        createVersion(w.ctx, { id: "u-ad" }, {
          designId,
          alternativeId: mainId,
          parentVersionId: lit.id,
          state: w.initialState(),
          note: "x",
          origin: "manual",
        }),
      ),
    ).toBe("forbidden");
    // Outsiders cannot even see the design.
    expect(
      await code(
        createVersion(w.ctx, { id: "u-out" }, {
          designId,
          alternativeId: mainId,
          parentVersionId: lit.id,
          state: w.initialState(),
          note: "x",
          origin: "manual",
        }),
      ),
    ).toBe("not_found");
  });

  it("validates notes, diffs, credits and references", async () => {
    const { designId, mainId, v1 } = await w.design(projectId, "u-des");
    const base = { designId, alternativeId: mainId, parentVersionId: v1, origin: "manual" as const };
    const changed = withParts(w.initialState(), { "p0-shell": { color: "#123456" } });
    expect(await code(createVersion(w.ctx, { id: "u-des" }, { ...base, state: changed, note: "  " }))).toBe("note_required");
    expect(await code(createVersion(w.ctx, { id: "u-des" }, { ...base, state: w.initialState(), note: "same" }))).toBe("no_changes");
    expect(
      await code(
        createVersion(w.ctx, { id: "u-des" }, { ...base, state: changed, note: "x", credits: [{ userId: "u-tex", role: "designer", contribution: "" }] }),
      ),
    ).toBe("credit_invalid");
    expect(
      await code(createVersion(w.ctx, { id: "u-des" }, { ...base, state: withParts(w.initialState(), { "p9-ghost": { color: "#000000" } }), note: "x" })),
    ).toBe("reference_invalid");
    expect(
      await code(createVersion(w.ctx, { id: "u-des" }, { ...base, state: { ...changed, base: { ...changed.base, blobHash: "f".repeat(64) } }, note: "x" })),
    ).toBe("blob_missing");
    expect(await code(createVersion(w.ctx, { id: "u-des" }, { ...base, state: { nope: true }, note: "x" }))).toBe("state_invalid");
  });

  it("alternatives fork from a version; restore and adopt create new versions", async () => {
    const { designId, mainId, v1 } = await w.design(projectId, "u-des");
    const v2 = await createVersion(w.ctx, { id: "u-des" }, {
      designId,
      alternativeId: mainId,
      parentVersionId: v1,
      state: withParts(w.initialState(), { "p0-shell": { color: "#7a2e2a" } }),
      note: "Madder",
      origin: "manual",
    });
    const alt = createAlternative(w.ctx, { id: "u-des" }, designId, { name: "Ivory", kind: "colourway", fromVersionId: v2.id });
    expect(alt.headVersionId).toBeNull();
    // First save on the alternative must start from its fork point.
    expect(
      await code(
        createVersion(w.ctx, { id: "u-des" }, {
          designId,
          alternativeId: alt.id,
          parentVersionId: null,
          state: withParts(w.initialState(), { "p0-shell": { color: "#efe6d8" } }),
          note: "Ivory",
          origin: "manual",
        }),
      ),
    ).toBe("version_conflict");
    const a1 = await createVersion(w.ctx, { id: "u-tex" }, {
      designId,
      alternativeId: alt.id,
      parentVersionId: v2.id,
      state: withParts(w.initialState(), { "p0-shell": { color: "#7a2e2a", roughness: 0.6 } }),
      note: "Matte",
      origin: "manual",
    });
    // Restore V1 onto the line → a new version (history untouched).
    const restored = await restoreVersion(w.ctx, { id: "u-des" }, v1, { alternativeId: mainId, parentVersionId: v2.id, note: "Back to plain" });
    expect(restored.origin).toBe("restore");
    expect(restored.restoredFromVersionId).toBe(v1);
    expect(restored.number).toBe(4);
    // Only the art director adopts; the adopt version carries the alternative's credits.
    expect(await code(adoptAlternative(w.ctx, { id: "u-des" }, alt.id, { expectedLineHeadId: restored.id }))).toBe("forbidden");
    expect(await code(adoptAlternative(w.ctx, { id: "u-ad" }, alt.id, { expectedLineHeadId: v2.id }))).toBe("version_conflict");
    const adopted = await adoptAlternative(w.ctx, { id: "u-ad" }, alt.id, { expectedLineHeadId: restored.id, note: "The matte madder is the line" });
    expect(adopted.origin).toBe("adopt");
    expect(adopted.adoptedFromVersionId).toBe(a1.id);
    expect(adopted.credits.map((c) => `${c.userId}:${c.role}`)).toEqual(expect.arrayContaining(["u-ad:art_director", "u-tex:textile_specialist"]));
    expect(w.db.select().from(alternatives).where(eq(alternatives.id, alt.id)).get()?.status).toBe("adopted");
    expect(await code(archiveAlternative(w.ctx, { id: "u-ad" }, mainId) as never)).toBe("main_alternative");
    expect(chainVerifierFor(w.db, [designId]).verify(adopted.id)).toBe(true);
  });

  it("keeps drafts private to their author and clears them on save", async () => {
    const { designId, mainId, v1 } = await w.design(projectId, "u-des");
    const state = withParts(w.initialState(), { "p1-lining": { color: "#eeeeee" } });
    saveDraft(w.ctx, { id: "u-des" }, designId, mainId, { state, baseVersionId: v1 });
    expect(getDraft(w.ctx, { id: "u-des" }, designId, mainId)?.state.parts["p1-lining"]?.color).toBe("#eeeeee");
    expect(getDraft(w.ctx, { id: "u-tex" }, designId, mainId)).toBeNull();
    expect(await code(() => getDraft(w.ctx, { id: "u-out" }, designId, mainId))).toBe("not_found");
    await createVersion(w.ctx, { id: "u-des" }, { designId, alternativeId: mainId, parentVersionId: v1, state, note: "Lining", origin: "manual" });
    expect(getDraft(w.ctx, { id: "u-des" }, designId, mainId)).toBeNull();
    discardDraft(w.ctx, { id: "u-des" }, designId, mainId);
  });
});
