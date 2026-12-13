/**
 * Integrity of the seed content, so the platform importer (which replays it through real services and authz)
 * never fails half-way: unique keys, resolvable references, chronology, capabilities per action, schema-valid
 * design states, complete briefs with criteria summing to 100, no AI output, and the demo's starting position.
 * Library ids are checked against public/library/catalog.json once it exists (strict when LIBRARY_IDS_PROVISIONAL
 * is false). OWNER: atelier-product.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { AssetManifest } from "@/contracts/asset";
import { designStateSchema, type DesignState } from "@/contracts/design-state";
import { capabilitiesFor, type Capability, type ProjectRole } from "@/contracts/roles";
import { diffStates } from "@/lib/design-state";
import { anchorFromHint, DEMO, seedContent } from "./index";
import { ACCESSORY, FABRIC, GARMENT, LIBRARY_IDS_PROVISIONAL, LIBRARY_PROFILE, PART } from "./library-ids";
import { distanceToSurface, loadSurface, type PartSurface } from "./surface";
import type { SeedDesignState, SeedProject } from "./types";

const C = seedContent;
const FAKE_HASH = "0".repeat(64);
const t = (iso: string) => Date.parse(iso);

function toDesignState(s: SeedDesignState): DesignState {
  return {
    schema: "atelier/design-state@1",
    base: { assetId: s.base.assetId, blobHash: FAKE_HASH },
    parts: s.parts,
    accessories: s.accessories.map((a) => ({ ...a, blobHash: FAKE_HASH })),
    presentation: s.presentation,
  };
}

const people = new Map(C.people.map((p) => [p.key, p]));
const houses = new Map(C.houses.map((h) => [h.key, h]));
const briefs = new Map(C.briefs.map((b) => [b.key, b]));
const projects = new Map(C.projects.map((p) => [p.key, p]));
const allVersions = new Map(C.projects.flatMap((p) => p.designs.flatMap((d) => d.versions.map((v) => [v.key, { v, d, p }] as const))));

function caps(project: SeedProject, personKey: string): Set<Capability> {
  const m = project.members.find((x) => x.personKey === personKey);
  if (!m) return new Set();
  return capabilitiesFor(m.roles, project.ownerKey === personKey);
}
function rolesOf(project: SeedProject, personKey: string): ProjectRole[] {
  return project.members.find((x) => x.personKey === personKey)?.roles ?? [];
}

describe("seed content: identity and references", () => {
  it("uses unique keys across the whole content", () => {
    const keys: string[] = [
      ...C.people.map((x) => x.key),
      ...C.houses.map((x) => x.key),
      ...C.briefs.map((x) => x.key),
      ...C.mentorVerifications.map((x) => x.key),
      ...C.shortlists.map((x) => x.key),
      ...C.invitations.map((x) => x.key),
    ];
    for (const p of C.projects) {
      keys.push(p.key);
      for (const d of p.designs) keys.push(d.key, ...d.alternatives.map((a) => a.key), ...d.versions.map((v) => v.key));
      for (const n of p.notes) keys.push(n.key, ...(n.replies ?? []).map((r) => r.key));
      for (const r of p.reviews) keys.push(r.key, ...r.decisions.map((d) => d.key));
      if (p.submission) keys.push(p.submission.key);
    }
    const dupes = keys.filter((k, i) => keys.indexOf(k) !== i);
    expect(dupes).toEqual([]);
    expect(new Set(C.people.map((p) => p.handle)).size).toBe(C.people.length);
    expect(new Set(C.people.map((p) => p.email)).size).toBe(C.people.length);
  });

  it("only uses reserved demo e-mail addresses and no external links", () => {
    for (const p of C.people) {
      expect(p.email).toMatch(/^[a-z0-9.]+@demo\.atelier3d\.test$/);
      expect(p.links).toEqual([]);
    }
  });

  it("resolves every person, house, brief and project reference", () => {
    const person = (k: string) => expect(people.has(k), k).toBe(true);
    for (const h of C.houses) h.members.forEach((m) => person(m.personKey));
    for (const b of C.briefs) {
      expect(houses.has(b.houseKey), b.key).toBe(true);
      person(b.createdByKey);
      if (b.planApprovedByKey) person(b.planApprovedByKey);
    }
    for (const p of C.projects) {
      person(p.ownerKey);
      p.members.forEach((m) => person(m.personKey));
      if (p.briefKey) expect(briefs.has(p.briefKey), p.key).toBe(true);
      expect(p.members.some((m) => m.personKey === p.ownerKey), `${p.key} owner is a member`).toBe(true);
    }
    for (const mv of C.mentorVerifications) {
      person(mv.learnerKey);
      person(mv.mentorKey);
      if (mv.projectKey) expect(projects.has(mv.projectKey), mv.key).toBe(true);
      if (mv.versionKey) expect(allVersions.has(mv.versionKey), mv.key).toBe(true);
    }
    for (const s of C.shortlists) {
      expect(briefs.has(s.briefKey)).toBe(true);
      person(s.personKey);
      person(s.addedByKey);
    }
    for (const i of C.invitations) {
      person(i.inviteeKey);
      person(i.invitedByKey);
      if (i.projectKey) expect(projects.has(i.projectKey), i.key).toBe(true);
      if (i.briefKey) expect(briefs.has(i.briefKey), i.key).toBe(true);
    }
  });
});

describe("seed content: briefs", () => {
  it("are complete per the founder brief §04, with criteria weights summing to 100", () => {
    for (const b of C.briefs) {
      for (const f of ["title", "summary", "creativeDirection", "targetAudience", "ipTerms"] as const) {
        expect(b[f].trim().length, `${b.key}.${f}`).toBeGreaterThan(0);
      }
      expect(b.identity.palette.length, b.key).toBeGreaterThan(0);
      if (b.identity.paletteNames) expect(b.identity.paletteNames.length, `${b.key} palette names`).toBe(b.identity.palette.length);
      expect(b.requirements.length, b.key).toBeGreaterThan(0);
      expect(b.deliverables.length, b.key).toBeGreaterThan(0);
      expect(b.requiredRoles.length, b.key).toBeGreaterThan(0);
      expect(b.compensation.detail.length, b.key).toBeGreaterThan(0);
      expect(b.evaluationCriteria.reduce((s, c) => s + c.weight, 0), b.key).toBe(100);
      expect(new Set(b.evaluationCriteria.map((c) => c.id)).size, b.key).toBe(b.evaluationCriteria.length);
      expect(t(b.timeline.opensAt), b.key).toBeLessThan(t(b.timeline.submissionDeadline));
      if (b.timeline.reviewDate) expect(t(b.timeline.submissionDeadline), b.key).toBeLessThan(t(b.timeline.reviewDate));
      expect(houses.get(b.houseKey)!.members.some((m) => m.personKey === b.createdByKey), `${b.key} author acts for the house`).toBe(true);
      if (b.status === "draft") expect(b.publishedAt, b.key).toBeNull();
      else expect(b.publishedAt, b.key).not.toBeNull();
    }
  });

  it("carries human-approved plans only, mirroring the brief's criteria", () => {
    for (const b of C.briefs) {
      if (!b.plan) {
        expect(b.planApprovedByKey, b.key).toBeNull();
        continue;
      }
      expect(houses.get(b.houseKey)!.members.some((m) => m.personKey === b.planApprovedByKey), b.key).toBe(true);
      expect(b.plan.evaluationCriteria.map((c) => [c.key, c.weight])).toEqual(b.evaluationCriteria.map((c) => [c.id, c.weight]));
      const tasks = new Set(b.plan.tasks.map((x) => x.key));
      const milestones = new Set(b.plan.milestones.map((x) => x.key));
      for (const task of b.plan.tasks) {
        expect(milestones.has(task.milestoneKey), task.key).toBe(true);
        task.dependsOn.forEach((d) => expect(tasks.has(d), `${task.key} → ${d}`).toBe(true));
      }
    }
  });
});

describe("seed content: no AI output", () => {
  it("has no AI-origin versions, AI notes or AI-attributed plans", () => {
    for (const { v } of allVersions.values()) expect(v.origin).not.toBe("ai_proposal");
    for (const p of C.projects) for (const n of p.notes) expect(["note", "fit"]).toContain(n.kind);
  });
});

describe("seed content: projects replay cleanly through services and authz", () => {
  it("has schema-valid, chronological version chains with real changes", () => {
    for (const p of C.projects) {
      for (const d of p.designs) {
        expect(t(d.createdAt), d.key).toBeGreaterThanOrEqual(t(p.createdAt));
        expect(d.alternatives[0]!.kind, d.key).toBe("main");
        const alts = new Map(d.alternatives.map((a) => [a.key, a]));
        const heads = new Map<string, SeedDesignState>();
        let last = 0;
        for (const v of d.versions) {
          expect(alts.has(v.alternativeKey), v.key).toBe(true);
          expect(t(v.at), `${v.key} chronological`).toBeGreaterThan(last);
          last = t(v.at);
          expect(v.state.base.assetId, v.key).toBe(d.garmentId);
          const parsed = designStateSchema.safeParse(toDesignState(v.state));
          expect(parsed.success, `${v.key}: ${parsed.success ? "" : parsed.error.message}`).toBe(true);
          const alt = alts.get(v.alternativeKey)!;
          const parent =
            heads.get(v.alternativeKey) ?? (alt.forkedFromVersionKey ? allVersions.get(alt.forkedFromVersionKey)?.v.state : undefined);
          if (v.origin === "import") expect(parent, `${v.key} import is the first version`).toBeUndefined();
          else {
            expect(parent, `${v.key} has a parent`).toBeDefined();
            const changes = diffStates(toDesignState(parent!), toDesignState(v.state));
            expect(changes.length, `${v.key} changes something`).toBeGreaterThan(0);
          }
          heads.set(v.alternativeKey, v.state);
          expect(v.note.trim().length, v.key).toBeGreaterThan(0);
          expect(v.credits.length, v.key).toBeGreaterThan(0);
          for (const c of v.credits) expect(rolesOf(p, c.personKey), `${v.key} credit role`).toContain(c.role);
          expect(caps(p, v.authorKey).has("design.version"), `${v.key} author can version`).toBe(true);
        }
        for (const a of d.alternatives.slice(1)) {
          const fork = allVersions.get(a.forkedFromVersionKey ?? "");
          expect(fork, `${a.key} fork`).toBeDefined();
          expect(t(fork!.v.at), a.key).toBeLessThanOrEqual(t(a.createdAt));
          expect(caps(p, a.createdByKey).has("design.alternative"), `${a.key} creator`).toBe(true);
        }
        expect(caps(p, d.createdByKey).has("design.create"), `${d.key} creator`).toBe(true);
      }
    }
  });

  it("has notes, fit notes, replies and resolutions by people allowed to write them, in order", () => {
    for (const p of C.projects) {
      const designKeys = new Set(p.designs.map((d) => d.key));
      for (const n of p.notes) {
        expect(designKeys.has(n.designKey), n.key).toBe(true);
        expect(caps(p, n.authorKey).has(n.kind === "fit" ? "note.fit" : "note.create"), `${n.key} author`).toBe(true);
        if (n.versionKey) {
          const v = allVersions.get(n.versionKey);
          expect(v?.d.key, n.key).toBe(n.designKey);
          expect(t(n.at), n.key).toBeGreaterThanOrEqual(t(v!.v.at));
        }
        if (n.anchor) {
          const design = p.designs.find((d) => d.key === n.designKey)!;
          const slots = Object.entries(GARMENT).filter(([, id]) => id === design.garmentId).map(([slot]) => slot as keyof typeof PART);
          expect(slots.flatMap((slot) => Object.values(PART[slot])), `${n.key} anchor part`).toContain(n.anchor.partId);
        }
        for (const r of n.replies ?? []) {
          expect(t(r.at), r.key).toBeGreaterThan(t(n.at));
          expect(caps(p, r.authorKey).has("note.create"), r.key).toBe(true);
        }
        if (n.resolved) {
          expect(t(n.resolved.at), n.key).toBeGreaterThan(t(n.at));
          expect(caps(p, n.resolved.byKey).has("note.resolve"), `${n.key} resolver`).toBe(true);
        }
        if (n.reviewKey) expect(p.reviews.some((r) => r.key === n.reviewKey), n.key).toBe(true);
      }
    }
  });

  it("has sign-off requests and decisions by people allowed to make them, scored on the right criteria", () => {
    for (const p of C.projects) {
      const brief = p.briefKey ? briefs.get(p.briefKey) : undefined;
      for (const r of p.reviews) {
        const v = allVersions.get(r.versionKey);
        expect(v?.d.key, r.key).toBe(r.designKey);
        expect(t(r.at), r.key).toBeGreaterThan(t(v!.v.at));
        if (r.baseVersionKey) expect(allVersions.get(r.baseVersionKey)?.d.key, r.key).toBe(r.designKey);
        expect(caps(p, r.requestedByKey).has("review.request"), `${r.key} requester`).toBe(true);
        expect(r.reviewerKeys, `${r.key}: the server refuses self-review`).not.toContain(r.requestedByKey);
        const criteria = r.criteria ?? brief?.evaluationCriteria;
        expect(criteria, `${r.key} needs criteria (no brief)`).toBeDefined();
        const ids = new Set(criteria!.map((c) => c.id));
        for (const d of r.decisions) {
          expect(r.reviewerKeys, d.key).toContain(d.reviewerKey);
          expect(caps(p, d.reviewerKey).has("review.decide"), `${d.key} reviewer`).toBe(true);
          expect(rolesOf(p, d.reviewerKey), `${d.key} reviewer role`).toContain(d.reviewerRole);
          expect(t(d.at), d.key).toBeGreaterThan(t(r.at));
          expect(d.scores.map((s) => s.criterionId).sort(), d.key).toEqual([...ids].sort());
        }
      }
      if (p.submission) {
        const s = p.submission;
        expect(brief, `${p.key} submission needs a brief`).toBeDefined();
        for (const vk of s.versionKeys) {
          expect(allVersions.get(vk)?.p.key, `${s.key} → ${vk}`).toBe(p.key);
          expect(t(s.at), s.key).toBeGreaterThan(t(allVersions.get(vk)!.v.at));
        }
        if (s.decision) {
          expect(t(s.decision.at), s.key).toBeGreaterThan(t(s.at));
          expect(houses.get(brief!.houseKey)!.members.some((m) => m.personKey === s.decision!.byKey), `${s.key} decided by the house`).toBe(true);
        }
      }
      for (const item of p.portfolio ?? []) {
        const v = allVersions.get(item.versionKey);
        expect(v?.p.key, item.versionKey).toBe(p.key);
        expect(v?.d.key).toBe(item.designKey);
        if (brief?.portfolioPolicy === "after_decision") expect(p.submission?.decision, `${p.key} publication waits for the decision`).toBeDefined();
        expect(brief?.portfolioPolicy, p.key).not.toBe("not_allowed");
      }
    }
  });

  it("has mentor verifications by mentors of an education partner", () => {
    for (const mv of C.mentorVerifications) {
      const mentor = people.get(mv.mentorKey)!;
      expect(mentor.primaryRole, mv.key).toBe("mentor");
      expect(C.houses.some((h) => h.kind === "school" && h.members.some((m) => m.personKey === mv.mentorKey)), mv.key).toBe(true);
      expect(mv.learnerKey, mv.key).not.toBe(mv.mentorKey);
      expect(mv.skills.length, mv.key).toBeGreaterThan(0);
    }
  });
});

describe("seed content: the demo's starting position", () => {
  const cc = projects.get(DEMO.project)!;

  it("leaves the art director's collar note open and the coat's last decision as 'request changes'", () => {
    const note = cc.notes.find((n) => n.key === DEMO.mainPieceOpenNote)!;
    expect(note.resolved).toBeUndefined();
    const coatReviews = cc.reviews.filter((r) => r.designKey === DEMO.mainPiece);
    expect(coatReviews.at(-1)!.decisions.at(-1)!.decision).toBe("request_changes");
  });

  it("gives the designer no house-verified evidence before the demo (the live approval is her first)", () => {
    for (const p of C.projects.filter((x) => x.briefKey)) {
      for (const r of p.reviews) {
        if (!r.decisions.some((d) => d.decision === "approve")) continue;
        const span = new Set<string>();
        const design = p.designs.find((d) => d.key === r.designKey)!;
        const end = design.versions.findIndex((v) => v.key === r.versionKey);
        const start = r.baseVersionKey ? design.versions.findIndex((v) => v.key === r.baseVersionKey) : -1;
        design.versions.slice(start + 1, end + 1).forEach((v) => v.credits.forEach((c) => span.add(c.personKey)));
        expect(span.has(DEMO.designer), `${r.key} must not credit the demo designer`).toBe(false);
      }
    }
  });

  it("keeps the AI Architect demo brief as an unplanned draft", () => {
    const draft = briefs.get(DEMO.architectDraftBrief)!;
    expect(draft.status).toBe("draft");
    expect(draft.plan).toBeNull();
  });

  it("gives the activity-only persona far more saved versions than verified approvals", () => {
    let saved = 0;
    for (const { v } of allVersions.values()) if (v.authorKey === DEMO.activityOnly) saved++;
    expect(saved).toBeGreaterThanOrEqual(80);
  });
});

describe("seed content: library references", () => {
  const garments = new Set<string>(Object.values(GARMENT));
  const fabrics = new Set<string>(Object.values(FABRIC));
  const accessories = new Set<string>(Object.values(ACCESSORY));

  it("only names garments, fabrics, accessories and parts from library-ids.ts", () => {
    for (const { v, d } of allVersions.values()) {
      expect(garments.has(d.garmentId), d.key).toBe(true);
      // Every slot that maps to this garment id (in the fixture profile all slots share one asset).
      const slots = Object.entries(GARMENT).filter(([, id]) => id === d.garmentId).map(([slot]) => slot as keyof typeof PART);
      const parts = new Set<string>(slots.flatMap((slot) => Object.values(PART[slot])));
      for (const [partId, o] of Object.entries(v.state.parts)) {
        expect(parts.has(partId), `${v.key} part ${partId}`).toBe(true);
        if (o.material) expect(fabrics.has(o.material), `${v.key} fabric ${o.material}`).toBe(true);
      }
      for (const a of v.state.accessories) expect(accessories.has(a.assetId), `${v.key} accessory`).toBe(true);
    }
  });

  const catalogPath = path.join(process.cwd(), "public", "library", "catalog.json");
  it.runIf(existsSync(catalogPath) && LIBRARY_PROFILE === "catalog")("matches public/library/catalog.json", () => {
    const catalog = JSON.parse(readFileSync(catalogPath, "utf8")) as {
      garments: { id: string; manifest: { parts: { id: string }[] } }[];
      accessories: { id: string }[];
      materials: { id: string }[];
    };
    const problems: string[] = [];
    const byId = new Map(catalog.garments.map((g) => [g.id, new Set(g.manifest.parts.map((p) => p.id))]));
    for (const [slot, id] of Object.entries(GARMENT)) {
      const parts = byId.get(id);
      if (!parts) problems.push(`garment ${slot} → "${id}" not in catalog`);
      else for (const [k, pid] of Object.entries(PART[slot as keyof typeof PART])) if (!parts.has(pid)) problems.push(`part ${slot}.${k} → "${pid}" not in manifest`);
    }
    const mats = new Set(catalog.materials.map((m) => m.id));
    for (const [slot, id] of Object.entries(FABRIC)) if (!mats.has(id)) problems.push(`fabric ${slot} → "${id}" not in catalog`);
    const accs = new Set(catalog.accessories.map((a) => a.id));
    for (const [slot, id] of Object.entries(ACCESSORY)) if (!accs.has(id)) problems.push(`accessory ${slot} → "${id}" not in catalog`);
    if (LIBRARY_IDS_PROVISIONAL) {
      if (problems.length) console.warn(`[seed] library-ids.ts is provisional; ${problems.length} id(s) differ from catalog.json:\n${problems.join("\n")}`);
    } else {
      expect(problems).toEqual([]);
    }
  });

  it.runIf(existsSync(catalogPath) && LIBRARY_PROFILE === "catalog")(
    "places every seeded pin on the real cloth (within 1 cm; refit with tools/fit-anchors.ts)",
    async () => {
      const catalog = JSON.parse(readFileSync(catalogPath, "utf8")) as {
        garments: { id: string; file: string; manifest: AssetManifest }[];
      };
      const surfaces = new Map<string, PartSurface[]>();
      const off: string[] = [];
      for (const project of seedContent.projects) {
        const garmentOf = new Map(project.designs.map((d) => [d.key, d.versions[0]?.state.base.assetId]));
        for (const note of project.notes) {
          if (!note.anchor) continue;
          const garment = catalog.garments.find((g) => g.id === garmentOf.get(note.designKey))!;
          if (!surfaces.has(garment.id)) surfaces.set(garment.id, await loadSurface(garment.file));
          const meta = garment.manifest.parts.find((p) => p.id === note.anchor!.partId)!;
          const part = surfaces.get(garment.id)!.find((s) => s.materialIndex === meta.materialIndex)!;
          const d = distanceToSurface(part, anchorFromHint(note.anchor, garment.manifest).position);
          if (d > 0.01) off.push(`${note.key}: ${(d * 100).toFixed(1)} cm off ${meta.name}`);
        }
      }
      expect(off).toEqual([]);
    },
    30_000,
  );
});
