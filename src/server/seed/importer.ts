/**
 * Seed importer: replays SeedContent (src/seed/content/types.ts, owned by atelier-product) through the real services
 * with an injected clock, so hashes, D-012 evidence and scores come from the same code paths as live use.
 * Content keys are used as database ids (stable across reseeds). OWNER: atelier-platform.
 */
import fs from "node:fs";
import path from "node:path";
import { and, eq } from "drizzle-orm";
import type { AssetManifest } from "@/contracts/asset";
import { DESIGN_STATE_SCHEMA, type DesignState } from "@/contracts/design-state";
import type { AnnotationAnchor } from "@/contracts/viewport";
import type { SeedAnchorHint, SeedContent, SeedDesignState } from "@/seed/content/types";
import type { Ctx } from "../context";
import { writeTx, type Db } from "../db";
import {
  alternatives,
  brandMembers,
  brands,
  briefs,
  designs,
  invitations,
  projectMembers,
  projects,
  tasks,
  users,
} from "../db/schema";
import { loadCatalog } from "../library";
import { recordActivity } from "../services/activity";
import { importLibraryAsset, storeBlob, upsertLibraryAsset } from "../services/assets";
import { addToShortlist, createBriefDraft, decideSubmission, publishBrief, submitToBrief } from "../services/briefs";
import { createNote, decideReview, normalizeCriteria, requestReview, setNoteResolved } from "../services/collab";
import { publishPortfolioItem, verifySkills } from "../services/portfolio";
import { createProject, instantiatePlan } from "../services/projects";
import { archiveAlternative, createAlternative, createVersion } from "../services/versions";
import { buildDevFixtureGlb, DEV_FIXTURE_ACCESSORY_ID, DEV_FIXTURE_ID } from "./dev-fixture";
import { processAsset } from "@/three/server/process-asset";

export interface LibraryEntry {
  assetId: string;
  blobHash: string;
  manifest: AssetManifest;
}

export type Logger = (line: string) => void;

/* ------------------------------------------------------------------ */
/* Reset                                                               */
/* ------------------------------------------------------------------ */

/** Append-only tables go first: no foreign-key action may ever turn into an UPDATE of them (QA-014). */
const WIPE_FIRST = ["evidence", "review_decisions", "version_previews", "versions"];

/** Delete every application row (all tables except migrations), inside one transaction. Refused in production. */
export function wipeDatabase(db: Db): void {
  if (process.env.NODE_ENV === "production" && process.env.ATELIER_ALLOW_WIPE !== "1")
    throw new Error("refusing to wipe a production database (set ATELIER_ALLOW_WIPE=1 to override)");
  const client = db.$client;
  const all = (
    client
      .prepare(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT IN ('__drizzle_migrations', 'maintenance')",
      )
      .all() as { name: string }[]
  ).map((t) => t.name);
  const tables = [...WIPE_FIRST.filter((t) => all.includes(t)), ...all.filter((t) => !WIPE_FIRST.includes(t))];
  const wipe = client.transaction(() => {
    client.pragma("defer_foreign_keys = ON");
    client.prepare("UPDATE maintenance SET enabled = 1 WHERE id = 1").run();
    for (const t of tables) client.prepare(`DELETE FROM "${t}"`).run();
    client.prepare("UPDATE maintenance SET enabled = 0 WHERE id = 1").run();
  });
  wipe.immediate();
}

/* ------------------------------------------------------------------ */
/* Library                                                             */
/* ------------------------------------------------------------------ */

/** Fabric ids a seed content references (part and accessory-part overrides). */
export function referencedFabricIds(content: SeedContent): Set<string> {
  const ids = new Set<string>();
  for (const p of content.projects)
    for (const d of p.designs)
      for (const v of d.versions) {
        for (const o of Object.values(v.state.parts)) if (o.material) ids.add(o.material);
        for (const a of v.state.accessories) for (const o of Object.values(a.parts)) if (o.material) ids.add(o.material);
      }
  return ids;
}

/** Library ids (garments + accessories) a seed content references. */
export function referencedLibraryIds(content: SeedContent): Set<string> {
  const ids = new Set<string>();
  for (const p of content.projects)
    for (const d of p.designs) {
      ids.add(d.garmentId);
      for (const v of d.versions) {
        ids.add(v.state.base.assetId);
        for (const a of v.state.accessories) ids.add(a.assetId);
      }
    }
  return ids;
}

/**
 * Import the library as public assets: the curated catalog (public/library/catalog.json) when it exists, plus the
 * development fixture garment when `fixture` is requested (dev content, the product-fixture profile, or no catalog).
 */
export async function importLibrary(ctx: Ctx, log: Logger, opts: { fixture?: boolean } = {}): Promise<Map<string, LibraryEntry>> {
  const out = new Map<string, LibraryEntry>();
  const catalog = loadCatalog();
  if (opts.fixture || !catalog) await importFixture(ctx, out, log);
  if (catalog) {
    for (const item of [...catalog.garments, ...catalog.accessories, ...catalog.mannequins]) {
      const file = path.join(process.cwd(), "public", item.file.replace(/^\/+/, ""));
      if (!fs.existsSync(file)) {
        log(`! library file missing for ${item.id}: ${item.file} — skipped`);
        continue;
      }
      const hash = await importLibraryAsset(ctx, item, new Uint8Array(fs.readFileSync(file)));
      out.set(item.id, { assetId: item.id, blobHash: hash, manifest: item.manifest });
    }
    log(`library: ${catalog.garments.length + catalog.accessories.length + catalog.mannequins.length} catalog assets, ${catalog.materials.length} fabrics`);
  }
  return out;
}

async function importFixture(ctx: Ctx, out: Map<string, LibraryEntry>, log: Logger): Promise<void> {
  const glb = await buildDevFixtureGlb();
  const processed = await processAsset(glb, { kind: "garment", filename: `${DEV_FIXTURE_ID}.glb` });
  const hash = await storeBlob(ctx, processed.optimized, "model/gltf-binary");
  upsertLibraryAsset(ctx.db, ctx, {
    id: DEV_FIXTURE_ID,
    kind: "garment",
    name: "Development fixture dress",
    names: null,
    category: "dress",
    hash,
    thumbnailUrl: null,
    manifest: processed.manifest,
    license: {
      license: "Original",
      title: "Development fixture dress",
      author: "ATELIER 3D",
      sourceUrl: "https://example.invalid/atelier3d/dev-fixture",
      attribution: null,
      modifications: null,
    },
  });
  out.set(DEV_FIXTURE_ID, { assetId: DEV_FIXTURE_ID, blobHash: hash, manifest: processed.manifest });
  // The same bytes as an accessory, so rehearsal content can place "accessories" without a real accessory library.
  const accessoryManifest = { ...processed.manifest, kind: "accessory" as const };
  upsertLibraryAsset(ctx.db, ctx, {
    id: DEV_FIXTURE_ACCESSORY_ID,
    kind: "accessory",
    name: "Development fixture accessory",
    names: null,
    category: "accessory",
    hash,
    thumbnailUrl: null,
    manifest: accessoryManifest,
    license: {
      license: "Original",
      title: "Development fixture accessory",
      author: "ATELIER 3D",
      sourceUrl: "https://example.invalid/atelier3d/dev-fixture",
      attribution: null,
      modifications: null,
    },
  });
  out.set(DEV_FIXTURE_ACCESSORY_ID, { assetId: DEV_FIXTURE_ACCESSORY_ID, blobHash: hash, manifest: accessoryManifest });
  log(`library: imported the development fixture (${DEV_FIXTURE_ID}, ${DEV_FIXTURE_ACCESSORY_ID})`);
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

export function anchorFromHint(hint: SeedAnchorHint, manifest: AssetManifest): AnnotationAnchor {
  const part = manifest.parts.find((p) => p.id === hint.partId);
  const { min, max } = part?.bounds ?? manifest.bounds;
  const lerp = (a: number, b: number, t: number) => a + (b - a) * Math.min(1, Math.max(0, t));
  const y = lerp(min[1], max[1], hint.v);
  let position: [number, number, number];
  let normal: [number, number, number];
  switch (hint.face) {
    case "front":
      position = [lerp(min[0], max[0], hint.u), y, max[2]];
      normal = [0, 0, 1];
      break;
    case "back":
      position = [lerp(max[0], min[0], hint.u), y, min[2]];
      normal = [0, 0, -1];
      break;
    case "left":
      position = [min[0], y, lerp(min[2], max[2], hint.u)];
      normal = [-1, 0, 0];
      break;
    case "right":
      position = [max[0], y, lerp(max[2], min[2], hint.u)];
      normal = [1, 0, 0];
      break;
  }
  const distance = 1.4;
  return {
    partId: part ? part.id : null,
    position,
    normal,
    view: {
      position: [position[0] + normal[0] * distance, position[1] + 0.1, position[2] + normal[2] * distance],
      target: position,
      fov: 35,
    },
  };
}

function fillState(s: SeedDesignState, library: Map<string, LibraryEntry>, where: string): DesignState {
  const base = library.get(s.base.assetId);
  if (!base) throw new Error(`${where}: library asset "${s.base.assetId}" is not imported`);
  return {
    schema: DESIGN_STATE_SCHEMA,
    base: { assetId: base.assetId, blobHash: base.blobHash },
    parts: s.parts,
    accessories: s.accessories.map((a) => {
      const entry = library.get(a.assetId);
      if (!entry) throw new Error(`${where}: library accessory "${a.assetId}" is not imported`);
      return { ...a, blobHash: entry.blobHash };
    }),
    presentation: s.presentation,
  };
}

/* ------------------------------------------------------------------ */
/* Replay                                                              */
/* ------------------------------------------------------------------ */

interface SeedEvent {
  at: number;
  seq: number;
  label: string;
  run: () => Promise<void> | void;
}

export interface SeedReport {
  people: number;
  houses: number;
  briefs: number;
  projects: number;
  versions: number;
  reviews: number;
  events: number;
}

export async function importSeedContent(
  ctx: Ctx,
  content: SeedContent,
  library: Map<string, LibraryEntry>,
  log: Logger,
  opts: { finalNow?: Date } = {},
): Promise<SeedReport> {
  let clock = new Date(0);
  const seeded: Ctx = { ...ctx, seed: true, now: () => clock };
  const events: SeedEvent[] = [];
  let seq = 0;
  const push = (at: string, label: string, run: SeedEvent["run"]) => {
    const t = Date.parse(at);
    if (Number.isNaN(t)) throw new Error(`${label}: invalid time ${at}`);
    events.push({ at: t, seq: seq++, label, run });
  };
  const actor = (key: string) => ({ id: key });
  const report: SeedReport = { people: 0, houses: 0, briefs: 0, projects: 0, versions: 0, reviews: 0, events: 0 };

  // People and houses are a prelude (no verifiable event involved; memberships may predate account dates in content),
  // inserted before the timeline with their own createdAt.
  for (const p of content.people) {
    seeded.db
      .insert(users)
      .values({
        id: p.key,
        email: p.email.toLowerCase(),
        handle: p.handle.toLowerCase(),
        name: p.name,
        passwordHash: null,
        primaryRole: p.primaryRole,
        headline: p.headline,
        location: p.location,
        bio: p.bio,
        disciplines: p.disciplines,
        links: p.links,
        avatarUrl: null,
        locale: p.locale,
        demoStory: p.demo?.story ?? null,
        demoOrder: p.demo?.order ?? null,
        demoStep: (p.demo as { step?: number } | undefined)?.step ?? null,
        isSeed: true,
        createdAt: new Date(p.createdAt).toISOString(),
      })
      .run();
    report.people++;
  }
  for (const h of content.houses) {
    const at = new Date(h.createdAt).toISOString();
    seeded.db
      .insert(brands)
      .values({
        id: h.key,
        slug: h.slug,
        name: h.name,
        city: h.city,
        logoUrl: (h as { logoUrl?: string | null }).logoUrl ?? null,
        coverUrl: (h as { coverUrl?: string | null }).coverUrl ?? null,
        about: h.about,
        website: h.website,
        kind: h.kind === "school" ? "education" : "house",
        verified: true,
        identity: h.identity,
        isSeed: true,
        createdAt: at,
      })
      .run();
    for (const m of h.members)
      seeded.db.insert(brandMembers).values({ brandId: h.key, userId: m.personKey, title: m.title, createdAt: at }).run();
    report.houses++;
  }

  for (const b of content.briefs) {
    push(b.createdAt, `brief ${b.key}`, () => {
      createBriefDraft(
        seeded,
        actor(b.createdByKey),
        {
          brandId: b.houseKey,
          title: b.title,
          summary: b.summary,
          creativeDirection: b.creativeDirection,
          targetAudience: b.targetAudience,
          identity: b.identity,
          requirements: b.requirements,
          deliverables: b.deliverables,
          opensAt: new Date(b.timeline.opensAt).toISOString(),
          submissionDeadline: new Date(b.timeline.submissionDeadline).toISOString(),
          reviewDate: b.timeline.reviewDate ? new Date(b.timeline.reviewDate).toISOString() : null,
          requiredRoles: b.requiredRoles,
          evaluationCriteria: b.evaluationCriteria,
          compensation: b.compensation,
          ipTerms: b.ipTerms,
          portfolioPolicy: b.portfolioPolicy,
          coverUrl: (b as { coverUrl?: string | null }).coverUrl ?? null,
        },
        { id: b.key },
      );
      report.briefs++;
    });
    if (b.publishedAt && b.status !== "draft") {
      push(b.publishedAt, `publish ${b.key}`, () => {
        if (b.plan && b.planApprovedByKey) {
          publishBrief(seeded, actor(b.planApprovedByKey), b.key, { plan: b.plan, aiPlanRunId: null });
          // Keep the brief's own wording of its criteria (the plan mirrors them).
          seeded.db.update(briefs).set({ evaluationCriteria: normalizeCriteria(b.evaluationCriteria) }).where(eq(briefs.id, b.key)).run();
        } else {
          seeded.db
            .update(briefs)
            .set({ status: "open", publishedAt: clock.toISOString(), updatedAt: clock.toISOString() })
            .where(eq(briefs.id, b.key))
            .run();
        }
      });
    }
  }

  const finals: (() => void)[] = [];

  for (const p of content.projects) {
    const owner = p.members.find((m) => m.personKey === p.ownerKey);
    let taskIds = new Map<string, string>();
    push(p.createdAt, `project ${p.key}`, () => {
      const created = createProject(
        seeded,
        actor(p.ownerKey),
        {
          title: p.title,
          description: p.description,
          visibility: p.visibility,
          briefId: p.briefKey,
          myRoles: owner?.roles.length ? owner.roles : ["designer"],
        },
        { id: p.key, planStartsAt: p.planStartsAt ? new Date(p.planStartsAt) : undefined },
      );
      taskIds = created.taskIds;
      const cover = (p as { coverUrl?: string | null }).coverUrl;
      if (cover) seeded.db.update(projects).set({ coverUrl: cover }).where(eq(projects.id, p.key)).run();
      if (!p.briefKey && p.plan) {
        taskIds = writeTx(seeded.db, (tx) =>
          instantiatePlan(tx, seeded, p.key, p.plan!.plan, new Date(p.planStartsAt ?? p.createdAt), null).taskIds,
        );
      }
      report.projects++;
    });
    for (const m of p.members) {
      if (m.personKey === p.ownerKey) continue;
      push(m.joinedAt, `member ${m.personKey} → ${p.key}`, () => {
        writeTx(seeded.db, (tx) => {
          tx.insert(projectMembers).values({ projectId: p.key, userId: m.personKey, roles: m.roles, joinedAt: clock.toISOString() }).run();
          recordActivity(tx, seeded, {
            projectId: p.key,
            actorId: m.personKey,
            verb: "member.joined",
            objectId: m.personKey,
            data: { roles: m.roles.join(",") },
          });
          return null;
        });
      });
    }

    for (const d of p.designs) {
      const main = d.alternatives[0];
      if (!main || main.kind !== "main") throw new Error(`design ${d.key}: the first alternative must be the Line (kind main)`);
      const garment = library.get(d.garmentId);
      push(d.createdAt, `design ${d.key}`, () => {
        if (!garment) throw new Error(`design ${d.key}: garment "${d.garmentId}" is not in the library`);
        const at = clock.toISOString();
        writeTx(seeded.db, (tx) => {
          tx.insert(designs)
            .values({
              id: d.key,
              projectId: p.key,
              title: d.title,
              category: d.category,
              baseAssetId: garment.assetId,
              createdById: d.createdByKey,
              createdAt: at,
              updatedAt: at,
            })
            .run();
          tx.insert(alternatives)
            .values({
              id: main.key,
              designId: d.key,
              name: "main",
              kind: "main",
              status: "open",
              headVersionId: null,
              forkedFromVersionId: null,
              createdById: main.createdByKey,
              createdAt: at,
              updatedAt: at,
            })
            .run();
          recordActivity(tx, seeded, { projectId: p.key, actorId: d.createdByKey, verb: "design.created", objectId: d.key, summary: d.title });
          return null;
        });
      });

      const versionAt = new Map(d.versions.map((v) => [v.key, v.at]));
      for (const alt of d.alternatives.slice(1)) {
        const forkAt = alt.forkedFromVersionKey ? versionAt.get(alt.forkedFromVersionKey) : undefined;
        const at = forkAt && Date.parse(forkAt) > Date.parse(alt.createdAt) ? forkAt : alt.createdAt;
        push(at, `alternative ${alt.key}`, () => {
          if (!alt.forkedFromVersionKey) throw new Error(`alternative ${alt.key}: needs forkedFromVersionKey`);
          createAlternative(seeded, actor(alt.createdByKey), d.key, {
            id: alt.key,
            name: alt.name,
            kind: alt.kind as "colourway" | "fabrication" | "silhouette" | "styling",
            fromVersionId: alt.forkedFromVersionKey,
          });
        });
        if (alt.archivedAt) push(alt.archivedAt, `archive ${alt.key}`, () => void archiveAlternative(seeded, actor(alt.createdByKey), alt.key));
      }

      // Parent = previous version on the same alternative, or the alternative's fork point.
      const lastOnAlt = new Map<string, string>();
      for (const alt of d.alternatives) if (alt.forkedFromVersionKey) lastOnAlt.set(alt.key, alt.forkedFromVersionKey);
      for (const v of d.versions) {
        const parent = lastOnAlt.get(v.alternativeKey) ?? null;
        lastOnAlt.set(v.alternativeKey, v.key);
        push(v.at, `version ${v.key}`, async () => {
          const state = fillState(v.state, library, `version ${v.key}`);
          await createVersion(seeded, actor(v.authorKey), {
            id: v.key,
            designId: d.key,
            alternativeId: v.alternativeKey,
            parentVersionId: parent,
            state,
            note: v.note,
            credits: v.credits.map((c) => ({ userId: c.personKey, role: c.role, contribution: c.contribution })),
            origin: v.origin,
            restoredFromVersionId: v.restoredFromKey ?? null,
            adoptedFromVersionId: v.adoptedFromKey ?? null,
          });
          if (v.origin === "adopt" && v.adoptedFromKey) {
            const source = d.versions.find((x) => x.key === v.adoptedFromKey);
            if (source)
              seeded.db
                .update(alternatives)
                .set({ status: "adopted", updatedAt: clock.toISOString() })
                .where(and(eq(alternatives.id, source.alternativeKey), eq(alternatives.status, "open")))
                .run();
          }
          report.versions++;
        });
      }
    }

    const manifestFor = (designKey: string) => {
      const d = p.designs.find((x) => x.key === designKey);
      return d ? library.get(d.garmentId)?.manifest : undefined;
    };
    for (const n of p.notes) {
      push(n.at, `note ${n.key}`, () => {
        const manifest = manifestFor(n.designKey);
        createNote(seeded, actor(n.authorKey), {
          id: n.key,
          designId: n.designKey,
          kind: n.kind,
          body: n.body,
          anchor: n.anchor && manifest ? anchorFromHint(n.anchor, manifest) : null,
          versionId: n.versionKey,
          parentId: null,
          reviewId: n.reviewKey ?? null,
        });
      });
      for (const r of n.replies ?? [])
        push(r.at, `reply ${r.key}`, () => {
          createNote(seeded, actor(r.authorKey), {
            id: r.key,
            designId: n.designKey,
            kind: "note",
            body: r.body,
            anchor: null,
            versionId: null,
            parentId: n.key,
          });
        });
      if (n.resolved) push(n.resolved.at, `resolve ${n.key}`, () => void setNoteResolved(seeded, actor(n.resolved!.byKey), n.key, true));
    }

    for (const r of p.reviews) {
      push(r.at, `review ${r.key}`, () => {
        requestReview(seeded, actor(r.requestedByKey), {
          id: r.key,
          designId: r.designKey,
          versionId: r.versionKey,
          baseVersionId: r.baseVersionKey,
          title: r.title,
          message: r.message,
          reviewerIds: r.reviewerKeys,
          criteria: r.criteria,
        });
        report.reviews++;
      });
      for (const dec of r.decisions)
        push(dec.at, `decision ${dec.key}`, () => {
          decideReview(seeded, actor(dec.reviewerKey), r.key, {
            id: dec.key,
            decision: dec.decision,
            criteriaScores: dec.scores.map((s) => ({ criterionId: s.criterionId, score: s.score, note: s.note })),
            summary: dec.summary,
          });
        });
    }

    if (p.submission) {
      const s = p.submission;
      push(s.at, `submission ${s.key}`, () => {
        submitToBrief(seeded, actor(s.submittedByKey), p.briefKey!, {
          id: s.key,
          projectId: p.key,
          statement: s.statement,
          versionIds: s.versionKeys,
        });
      });
      if (s.decision)
        push(s.decision.at, `submission decision ${s.key}`, () => {
          decideSubmission(seeded, actor(s.decision!.byKey), s.key, { status: s.decision!.status, feedback: s.decision!.feedback });
        });
    }

    finals.push(() => {
      for (const t of p.taskProgress ?? []) {
        const id = taskIds.get(t.taskKey);
        if (!id) {
          log(`! ${p.key}: task key ${t.taskKey} not in the plan — skipped`);
          continue;
        }
        seeded.db.update(tasks).set({ status: t.status, assigneeId: t.assigneeKey, updatedAt: clock.toISOString() }).where(eq(tasks.id, id)).run();
      }
      for (const item of p.portfolio ?? [])
        publishPortfolioItem(seeded, actor(item.personKey), {
          versionId: item.versionKey,
          title: item.title,
          statement: item.statement,
          order: item.order,
        });
      const project = seeded.db.select().from(projects).where(eq(projects.id, p.key)).get();
      if (project && (project.status !== p.status || project.visibility !== p.visibility))
        seeded.db.update(projects).set({ status: p.status, visibility: p.visibility }).where(eq(projects.id, p.key)).run();
    });
  }

  for (const m of content.mentorVerifications)
    push(m.at, `mentor ${m.key}`, () => {
      verifySkills(seeded, actor(m.mentorKey), {
        projectId: m.projectKey,
        versionId: m.versionKey,
        userId: m.learnerKey,
        role: m.role,
        skills: m.skills,
        statement: m.statement,
      });
    });

  for (const s of content.shortlists)
    push(s.at, `shortlist ${s.key}`, () => {
      addToShortlist(seeded, actor(s.addedByKey), s.briefKey, { userId: s.personKey, note: s.note, aiRunId: null });
    });

  for (const inv of content.invitations)
    push(inv.at, `invitation ${inv.key}`, () => {
      seeded.db
        .insert(invitations)
        .values({
          id: inv.key,
          kind: inv.kind,
          projectId: inv.projectKey,
          briefId: inv.briefKey,
          userId: inv.inviteeKey,
          roles: inv.roles,
          message: inv.message,
          invitedById: inv.invitedByKey,
          status: inv.status,
          isSeed: true,
          createdAt: clock.toISOString(),
          respondedAt: inv.respondedAt ? new Date(inv.respondedAt).toISOString() : null,
        })
        .run();
    });

  events.sort((a, b) => a.at - b.at || a.seq - b.seq);
  for (const e of events) {
    clock = new Date(e.at);
    try {
      await e.run();
    } catch (err) {
      const detail = err instanceof Error ? `${err.message}${"details" in err ? ` ${JSON.stringify((err as { details?: unknown }).details)}` : ""}` : String(err);
      throw new Error(`seed event failed — ${e.label} @ ${clock.toISOString()}: ${detail}`);
    }
    report.events++;
  }

  clock = opts.finalNow ?? new Date(Math.max(Date.now(), events.length ? events[events.length - 1].at + 60_000 : Date.now()));
  for (const f of finals) f();
  for (const b of content.briefs) {
    if (b.status === "reviewing" || b.status === "closed")
      seeded.db
        .update(briefs)
        .set({ status: b.status, ...(b.status === "closed" ? { decidedAt: b.timeline.reviewDate ? new Date(b.timeline.reviewDate).toISOString() : clock.toISOString() } : {}) })
        .where(eq(briefs.id, b.key))
        .run();
  }
  return report;
}
