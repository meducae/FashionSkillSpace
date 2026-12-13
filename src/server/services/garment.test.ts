/** "Update garment file" (D-020) through the real asset pipeline. */
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { notes } from "../db/schema";
import { readDesign, readDesignNotes } from "../read/designs";
import { buildDevFixtureGlb } from "../seed/dev-fixture";
import { createWorld, withParts, type World } from "../test/world";
import { uploadAsset } from "./assets";
import { createNote, repinNote } from "./collab";
import { updateGarment } from "./garment";
import { createVersion } from "./versions";
import { AppError } from "../errors";

const anchor = (partId: string) => ({ partId, position: [0, 1, 0.1] as [number, number, number], normal: [0, 0, 1] as [number, number, number], view: null });

describe("update garment file", () => {
  let w: World;
  let projectId: string;
  beforeEach(async () => {
    w = await createWorld();
    w.person("u-3d", "3d_artist");
    w.person("u-ph", "photographer");
    projectId = w.project("u-3d", { ownerRoles: ["3d_artist"] });
    w.member(projectId, "u-ph", ["photographer"]);
  });
  afterEach(() => w.cleanup());

  async function pieceOnRealGarment() {
    // Start from a real pipeline-processed garment (parts p0-shell, p1-lining, p2-waistband).
    const original = await uploadAsset(w.ctx, { id: "u-3d" }, projectId, {
      bytes: await buildDevFixtureGlb(),
      filename: "dress-v1.glb",
      kind: "garment",
      name: "Dress",
    });
    const { createDesign } = await import("./versions");
    const { designId } = await createDesign(w.ctx, { id: "u-3d" }, projectId, { title: "Dress", category: "dress", assetId: original.id });
    const design = readDesign(w.ctx, { id: "u-3d" }, designId)!;
    const mainId = design.alternatives.find((a) => a.kind === "main")!.id;
    const v1 = design.line!.id;
    const base = { schema: "atelier/design-state@1" as const, base: { assetId: original.id, blobHash: original.blobHash }, parts: {}, accessories: [], presentation: { environment: "atelier" as const, exposure: 1, background: "#2a2a2a", mannequin: true } };
    const v2 = await createVersion(w.ctx, { id: "u-3d" }, {
      designId,
      alternativeId: mainId,
      parentVersionId: v1,
      state: withParts(base, { "p0-shell": { color: "#7a2e2a" }, "p2-waistband": { color: "#111111" } }),
      note: "Colour",
      origin: "manual",
    });
    return { designId, mainId, v2: v2.id, original };
  }

  it("carries overrides for parts that still exist, drops the rest, and flags stale pins", async () => {
    const { designId, mainId, v2, original } = await pieceOnRealGarment();
    const onShell = createNote(w.ctx, { id: "u-3d" }, { designId, kind: "note", body: "shell", anchor: anchor("p0-shell"), versionId: v2, parentId: null });
    const onBand = createNote(w.ctx, { id: "u-3d" }, { designId, kind: "note", body: "band", anchor: anchor("p2-waistband"), versionId: v2, parentId: null });
    // Revised file: the band material is renamed (→ new part id) and a hem trim is added.
    const result = await updateGarment(w.ctx, { id: "u-3d" }, {
      designId,
      alternativeId: mainId,
      parentVersionId: v2,
      bytes: await buildDevFixtureGlb({ bandName: "Belt", hemTrim: true }),
      filename: "dress-v2.glb",
      note: "Rebuilt the belt",
    });
    expect(result.parts.carried).toEqual(["p0-shell"]);
    expect(result.parts.dropped).toEqual(["p2-waistband"]);
    expect(result.parts.added).toEqual(["p2-belt", "p3-hem-trim"]);
    expect(result.parts.removed).toEqual(["p2-waistband"]);
    expect(result.version.origin).toBe("import");
    expect(result.version.state.base.assetId).toBe(result.asset.id);
    expect(result.version.state.base.assetId).not.toBe(original.id);
    expect(result.version.state.parts).toEqual({ "p0-shell": { color: "#7a2e2a" } });
    expect(result.version.changes.map((c) => c.scope)).toEqual(expect.arrayContaining(["base", "part"]));
    expect(result.version.credits[0]).toMatchObject({ userId: "u-3d", role: "3d_artist" });
    expect(result.version.integrity).toBe("verified");
    expect(result.notesNeedingRepin).toEqual([onBand.id]);
    const listed = readDesignNotes(w.ctx, { id: "u-3d" }, designId)!;
    expect(listed.find((n) => n.id === onBand.id)?.needsRepin).toBe(true);
    expect(listed.find((n) => n.id === onShell.id)?.needsRepin).toBe(false);
    // The line's garment follows the update.
    expect(readDesign(w.ctx, { id: "u-3d" }, designId)?.baseAsset.id).toBe(result.asset.id);
    // Re-pinning onto a part of the new garment clears the flag; a part that no longer exists is refused.
    expect(() => repinNote(w.ctx, { id: "u-3d" }, onBand.id, anchor("p2-waistband"))).toThrow(AppError);
    const repinned = repinNote(w.ctx, { id: "u-3d" }, onBand.id, anchor("p2-belt"));
    expect(repinned.needsRepin).toBe(false);
    expect(w.db.select().from(notes).where(eq(notes.id, onBand.id)).get()?.anchor?.partId).toBe("p2-belt");
  });

  it("refuses a stale parent (409) and people who cannot import assets", async () => {
    const { designId, mainId, v2 } = await pieceOnRealGarment();
    const bytes = await buildDevFixtureGlb({ hemTrim: true });
    const code = async (p: Promise<unknown>) => {
      try {
        await p;
        return "no error";
      } catch (err) {
        return (err as AppError).code;
      }
    };
    const v1 = readDesign(w.ctx, { id: "u-3d" }, designId)!.alternatives.find((a) => a.kind === "main")!.forkedFromVersionId;
    expect(v1).toBeNull();
    expect(await code(updateGarment(w.ctx, { id: "u-3d" }, { designId, alternativeId: mainId, parentVersionId: "ver-stale", bytes, filename: "x.glb" }))).toBe(
      "version_conflict",
    );
    expect(await code(updateGarment(w.ctx, { id: "u-ph" }, { designId, alternativeId: mainId, parentVersionId: v2, bytes, filename: "x.glb" }))).toBe("forbidden");
    expect(await code(updateGarment(w.ctx, { id: "u-3d" }, { designId, alternativeId: mainId, parentVersionId: v2, bytes: new Uint8Array([1, 2, 3]), filename: "x.glb" }))).toBe(
      "asset_not_gltf",
    );
  });
});
