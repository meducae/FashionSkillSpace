/**
 * Dry run of atelier-product's full seed content through the real services, BEFORE the curated library exists:
 * a synthetic library is derived from the content itself (every referenced garment/accessory id gets a fake asset
 * whose manifest lists exactly the part ids the content uses). Catches permission, ordering, criteria, credit and
 * evidence problems in the content early, and reports the demo numbers product designs against.
 */
import { describe, expect, it } from "vitest";
import { DEMO, seedContent } from "@/seed/content";
import { versions } from "../db/schema";
import { chainVerifierFor } from "../dto/versions";
import { readFolio } from "../read/skills";
import { storeBlob, upsertLibraryAsset } from "../services/assets";
import { decideReview, requestReview } from "../services/collab";
import { createVersion } from "../services/versions";
import { createWorld, fakeManifest } from "../test/world";
import { disableFabricValidation } from "../library";
import { importSeedContent, type LibraryEntry } from "./importer";

describe("product seed content (dry run on a synthetic library)", () => {
  it("replays every event through the services with verified chains", async () => {
    // The synthetic library has no fabrics; independent of the live catalog's state (fabric ids are product's mapping).
    disableFabricValidation();
    const w = await createWorld("2024-01-01T00:00:00.000Z");
    try {
      const parts = new Map<string, Set<string>>();
      const kinds = new Map<string, "garment" | "accessory">();
      for (const p of seedContent.projects)
        for (const d of p.designs) {
          kinds.set(d.garmentId, "garment");
          for (const v of d.versions) {
            const base = parts.get(v.state.base.assetId) ?? new Set<string>();
            Object.keys(v.state.parts).forEach((id) => base.add(id));
            parts.set(v.state.base.assetId, base);
            kinds.set(v.state.base.assetId, "garment");
            for (const a of v.state.accessories) {
              kinds.set(a.assetId, "accessory");
              const acc = parts.get(a.assetId) ?? new Set<string>();
              Object.keys(a.parts).forEach((id) => acc.add(id));
              parts.set(a.assetId, acc);
            }
          }
          // Notes may anchor on parts the states never override.
          for (const n of p.notes) if (n.anchor && n.designKey === d.key) (parts.get(d.garmentId) ?? parts.set(d.garmentId, new Set()).get(d.garmentId)!).add(n.anchor.partId);
        }
      const library = new Map<string, LibraryEntry>();
      for (const [id, kind] of kinds) {
        const hash = await storeBlob(w.ctx, new TextEncoder().encode(`synthetic ${id}`), "model/gltf-binary");
        const manifest = fakeManifest(kind, [...(parts.get(id) ?? new Set(["p0-default"]))]);
        upsertLibraryAsset(w.db, w.ctx, { id, kind, name: id, names: null, category: kind, hash, thumbnailUrl: null, manifest, license: null });
        library.set(id, { assetId: id, blobHash: hash, manifest });
      }
      const report = await importSeedContent(w.ctx, seedContent, library, () => undefined, { finalNow: new Date("2026-12-13T09:00:00.000Z") });
      expect(report.people).toBe(seedContent.people.length);
      expect(report.projects).toBe(seedContent.projects.length);
      const all = w.db.select({ id: versions.id, designId: versions.designId }).from(versions).all();
      const verifier = chainVerifierFor(w.db, [...new Set(all.map((v) => v.designId))]);
      expect(all.filter((v) => !verifier.verify(v.id))).toEqual([]);

      // Demo numbers, read at demo day through the real read layer (logged for atelier-product).
      w.setNow("2026-12-13T09:00:00.000Z");
      const line = (handle: string) => {
        const f = readFolio(w.ctx, null, handle);
        return f
          ? `${handle}: ${f.skills.map((s) => `${s.skillId} ${s.score} ${s.band} (${s.evidenceCount}/${s.projectCount})`).join(", ") || "no verified skills"}` +
              ` · activity ${f.activity.versionsSaved} versions, ${f.activity.notesWritten} notes`
          : `${handle}: missing`;
      };
      console.log(["nilufar", "sevara", "jasur", "akmal", "freja"].map(line).join("\n"));
      const nilufar = readFolio(w.ctx, null, "nilufar")!;
      expect(nilufar.skills.find((s) => s.skillId === "colour_direction")?.band).toBe("emerging");

      // The live demo beat: Nilufar saves a new coat version (a colour change) and Akmal approves it, 4/5 on every criterion.
      const coat = seedContent.projects.flatMap((p) => p.designs).find((d) => d.key === DEMO.mainPiece)!;
      const head = w.db.$client
        .prepare("SELECT id, state, alternative_id AS alt FROM versions WHERE design_id = ? AND alternative_id = ? ORDER BY number DESC LIMIT 1")
        .get(coat.key, coat.alternatives[0].key) as { id: string; state: string; alt: string };
      const state = JSON.parse(head.state);
      const partId = Object.keys(state.parts)[0] ?? [...(parts.get(coat.garmentId) ?? [])][0];
      state.parts[partId] = { ...(state.parts[partId] ?? {}), color: "#8a3b2e" };
      w.advance(60_000);
      const v = await createVersion(w.ctx, { id: DEMO.designer }, {
        designId: coat.key,
        alternativeId: head.alt,
        parentVersionId: head.id,
        state,
        note: "Terracotta collar after Akmal's note",
        origin: "manual",
      });
      const review = requestReview(w.ctx, { id: DEMO.designer }, {
        designId: coat.key,
        versionId: v.id,
        baseVersionId: null,
        title: "Coat — terracotta",
        message: "",
        reviewerIds: [DEMO.artDirector],
      });
      w.advance(60_000);
      const { evidenceIds } = decideReview(w.ctx, { id: DEMO.artDirector }, review.id, {
        decision: "approve",
        criteriaScores: review.criteria.map((c) => ({ criterionId: c.id, score: 4, note: "" })),
        summary: "Approved",
      });
      const after = readFolio(w.ctx, null, "nilufar")!.skills.find((s) => s.skillId === "colour_direction")!;
      console.log(`demo beat: ${evidenceIds.length} evidence items; nilufar colour_direction → ${after.score} ${after.band}`);
      expect(after.band).toBe("proficient");
    } finally {
      w.cleanup();
    }
  }, 60_000);
});
