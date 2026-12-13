/**
 * Garments from a GarmentSpec (D-023): POST /api/projects/:id/garments and /garment-assets, with a test double for
 * src/garment's buildGarmentGlb that honours its contract (one region-named material per region).
 */
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DesignState } from "@/contracts/design-state";
import { presetFor, regionsFor, type GarmentSpec } from "@/contracts/garment";
import { diffStates } from "@/lib/design-state";
import { alternatives, assets, designs, versions } from "../db/schema";
import { AppError } from "../errors";
import { fakeGarmentGlb } from "../test/garment-double";
import { createWorld, type World } from "../test/world";
import { resetRateLimit } from "../auth/rate-limit";
import { DESIGN_BUILDER_CONTRIBUTION, GARMENT_BUILD_LIMIT, buildGarmentAsset, createGarmentDesign, garmentBuildKey } from "./garments";
import { createVersion, restoreVersion } from "./versions";

vi.mock("../library", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../library")>()),
  knownFabricIds: () => new Set(["wool-coating", "cotton-poplin"]),
}));

let w: World;
let projectId: string;
const build = (spec: GarmentSpec) => fakeGarmentGlb(spec);
const shirt = () => presetFor("shirt");

beforeEach(async () => {
  w = await createWorld();
  w.person("u-des", "designer");
  w.person("u-tex", "textile_specialist");
  w.person("u-model", "model");
  w.person("u-out", "designer");
  projectId = w.project("u-des");
  w.member(projectId, "u-tex", ["textile_specialist"]);
  w.member(projectId, "u-model", ["model"]);
  for (const id of ["u-des", "u-tex", "u-model", "u-out"]) resetRateLimit(garmentBuildKey(id));
});
afterEach(() => w.cleanup());

async function refused(p: Promise<unknown>): Promise<AppError> {
  const err = await p.then(
    () => null,
    (e: unknown) => e,
  );
  expect(err).toBeInstanceOf(AppError);
  return err as AppError;
}
const counts = () => ({ assets: w.db.select().from(assets).all().length, designs: w.db.select().from(designs).all().length });
const v1State = (versionId: string) => JSON.parse(w.db.select().from(versions).where(eq(versions.id, versionId)).get()!.state) as DesignState;

describe("POST /api/projects/:id/garments", () => {
  it("creates the piece and V1 = generated base + spec + the look mapped from regions to part ids", async () => {
    const spec = shirt();
    const look = { parts: { body: { color: "#a5533b", material: "wool-coating" }, collar: { color: "#c9bba4", material: "cotton-poplin" } } };
    const made = await createGarmentDesign(w.ctx, { id: "u-des" }, projectId, { title: "Courtyard shirt", spec, look }, { build });

    expect(Object.keys(made.asset.regions)).toEqual(regionsFor(spec));
    for (const part of made.asset.asset.manifest.parts) expect(made.asset.regions[part.name as keyof typeof made.asset.regions]).toBe(part.id);
    expect(made.asset.asset).toMatchObject({ kind: "garment", name: "Courtyard shirt" });
    expect(w.db.select().from(assets).where(eq(assets.id, made.asset.asset.id)).get()?.category).toBe("shirt");
    expect(w.db.select().from(designs).where(eq(designs.id, made.designId)).get()).toMatchObject({ title: "Courtyard shirt", category: "shirt" });

    const state = v1State(made.versionId);
    expect(state.garment).toEqual(spec);
    expect(state.base).toEqual({ assetId: made.asset.asset.id, blobHash: made.asset.asset.blobHash });
    expect(state.parts).toEqual({ [made.asset.regions.body!]: look.parts.body, [made.asset.regions.collar!]: look.parts.collar });
    const v1 = w.db.select().from(versions).where(eq(versions.id, made.versionId)).get()!;
    expect(v1.credits).toEqual([{ userId: "u-des", role: "designer", contribution: DESIGN_BUILDER_CONTRIBUTION }]);
  });

  it("refuses an incoherent spec with its issues and builds nothing", async () => {
    const before = counts();
    const spec = { ...shirt(), neckline: "hood" as const };
    const err = await refused(createGarmentDesign(w.ctx, { id: "u-des" }, projectId, { title: "X", spec, look: { parts: {} } }, { build }));
    expect(err.code).toBe("garment_incompatible");
    expect(err.details).toEqual({ issues: [{ code: "option_not_for_type", path: "neckline" }] });
    expect(counts()).toEqual(before);
  });

  it("refuses a look for parts the garment does not have, and unknown fabrics, before generating", async () => {
    const before = counts();
    const hood = await refused(
      createGarmentDesign(w.ctx, { id: "u-des" }, projectId, { title: "X", spec: shirt(), look: { parts: { hood: { color: "#000000" } } } }, { build }),
    );
    expect([hood.code, hood.details]).toEqual(["invalid_input", { field: "look.parts", regions: ["hood"] }]);
    const fabric = await refused(
      createGarmentDesign(w.ctx, { id: "u-des" }, projectId, { title: "X", spec: shirt(), look: { parts: { body: { material: "neoprene-x" } } } }, { build }),
    );
    expect([fabric.code, fabric.details]).toEqual(["reference_invalid", { field: "fabrics", materials: ["neoprene-x"] }]);
    expect(counts()).toEqual(before);
  });

  it("says garment_build_failed when the generator misses a region or throws", async () => {
    const missing = await refused(
      createGarmentDesign(w.ctx, { id: "u-des" }, projectId, { title: "X", spec: shirt(), look: { parts: {} } }, { build: (s) => fakeGarmentGlb(s, { drop: "collar" }) }),
    );
    expect(missing.code).toBe("garment_build_failed");
    const renamed = await refused(
      buildGarmentAsset(w.ctx, { id: "u-des" }, projectId, shirt(), { build: (s) => fakeGarmentGlb(s, { rename: ["collar", "Collar 2"] }) }),
    );
    expect(renamed.code).toBe("garment_build_failed");
    const thrown = await refused(
      buildGarmentAsset(w.ctx, { id: "u-des" }, projectId, shirt(), {
        build: () => {
          throw new Error("boom");
        },
      }),
    );
    expect(thrown.code).toBe("garment_build_failed");
  });

  it("needs design.create; the outsider learns nothing", async () => {
    const tex = await refused(createGarmentDesign(w.ctx, { id: "u-tex" }, projectId, { title: "X", spec: shirt(), look: { parts: {} } }, { build }));
    expect(tex.code).toBe("forbidden");
    const out = await refused(createGarmentDesign(w.ctx, { id: "u-out" }, projectId, { title: "X", spec: shirt(), look: { parts: {} } }, { build }));
    expect(out.code).toBe("not_found");
  });
});

describe("POST /api/projects/:id/garment-assets", () => {
  it("builds once per spec per project and reuses it", async () => {
    const a = await buildGarmentAsset(w.ctx, { id: "u-des" }, projectId, shirt(), { build });
    const again = await buildGarmentAsset(w.ctx, { id: "u-des" }, projectId, shirt(), { build });
    expect(again.asset.id).toBe(a.asset.id);
    expect(again.regions).toEqual(a.regions);
    const longer = await buildGarmentAsset(w.ctx, { id: "u-des" }, projectId, { ...shirt(), body: { ...shirt().body, length: 80 } }, { build });
    expect(longer.asset.id).not.toBe(a.asset.id);
    const other = w.project("u-des");
    expect((await buildGarmentAsset(w.ctx, { id: "u-des" }, other, shirt(), { build })).asset.id).not.toBe(a.asset.id);
  });

  it("names a new base after the piece and the version it is for; a reused base keeps its first name", async () => {
    const made = await createGarmentDesign(w.ctx, { id: "u-des" }, projectId, { title: "Oxblood wrap coat", spec: shirt(), look: { parts: {} } }, { build });
    expect(made.asset.asset.name).toBe("Oxblood wrap coat");
    const longer = { ...shirt(), body: { ...shirt().body, length: 84 } };
    const v2base = await buildGarmentAsset(w.ctx, { id: "u-des" }, projectId, longer, { build, designId: made.designId });
    expect(v2base.asset.name).toBe("Oxblood wrap coat · V2");
    // Back to the original spec: the V1 base is reused with its own name.
    expect((await buildGarmentAsset(w.ctx, { id: "u-des" }, projectId, shirt(), { build, designId: made.designId })).asset.name).toBe("Oxblood wrap coat");
    // Without a piece the type stays the name; a piece from another project is not found.
    expect((await buildGarmentAsset(w.ctx, { id: "u-des" }, projectId, { ...shirt(), body: { ...shirt().body, length: 70 } }, { build })).asset.name).toBe("shirt");
    const other = w.project("u-des");
    expect((await refused(buildGarmentAsset(w.ctx, { id: "u-des" }, other, longer, { build, designId: made.designId }))).code).toBe("not_found");
  });

  it("needs design.edit (a textile specialist may build, a model may not)", async () => {
    await expect(buildGarmentAsset(w.ctx, { id: "u-tex" }, projectId, shirt(), { build })).resolves.toMatchObject({ regions: expect.any(Object) });
    expect((await refused(buildGarmentAsset(w.ctx, { id: "u-model" }, projectId, shirt(), { build }))).code).toBe("forbidden");
  });
});

describe("versions of a generated garment", () => {
  it("Edit design saves a version on a regenerated base; restoring the older base works", async () => {
    const spec = shirt();
    const made = await createGarmentDesign(
      w.ctx,
      { id: "u-des" },
      projectId,
      { title: "Shirt", spec, look: { parts: { body: { color: "#a5533b", material: "wool-coating" } } } },
      { build },
    );
    const main = w.db.select().from(alternatives).where(eq(alternatives.designId, made.designId)).get()!;
    const v1 = v1State(made.versionId);

    // Edit design: longer body and a hip pocket → a new base; the body's look follows by region name.
    const next: GarmentSpec = { ...spec, body: { ...spec.body, length: 82 }, pockets: { ...spec.pockets, hip: "patch" } };
    const base2 = await buildGarmentAsset(w.ctx, { id: "u-des" }, projectId, next, { build });
    const state2: DesignState = {
      ...v1,
      base: { assetId: base2.asset.id, blobHash: base2.asset.blobHash },
      garment: next,
      parts: { [base2.regions.body!]: v1.parts[made.asset.regions.body!] },
    };
    const changes = diffStates(v1, state2);
    expect(changes.filter((c) => c.scope === "garment").map((c) => (c as { path: string }).path).sort()).toEqual(["body.length", "pockets.hip"]);

    // A textile specialist can't re-cut the garment (spec + base are design work)…
    w.advance();
    const tex = await refused(
      createVersion(w.ctx, { id: "u-tex" }, { designId: made.designId, alternativeId: main.id, parentVersionId: made.versionId, state: state2, note: "Longer", origin: "manual" }),
    );
    expect(tex.code).toBe("capability_field");
    // …the designer can.
    const v2 = await createVersion(w.ctx, { id: "u-des" }, {
      designId: made.designId,
      alternativeId: main.id,
      parentVersionId: made.versionId,
      state: state2,
      note: "Longer body, hip pocket",
      origin: "manual",
    });
    expect(v1State(v2.id).garment).toEqual(next);

    // Restore V1: a different base and spec come back as V3.
    w.advance();
    const v3 = await restoreVersion(w.ctx, { id: "u-des" }, made.versionId, { alternativeId: main.id, parentVersionId: v2.id });
    expect(v1State(v3.id).base).toEqual(v1.base);
    expect(v1State(v3.id).garment).toEqual(spec);
  });
});

describe("generation limit (shared by /garments and /garment-assets)", () => {
  const withLength = (length: number): GarmentSpec => ({ ...shirt(), body: { ...shirt().body, length } });

  it("allows 30 new bases per 10 minutes per person; reuse is free; then 429 with a retry time", async () => {
    expect(GARMENT_BUILD_LIMIT).toEqual({ builds: 30, windowMs: 600_000 });
    for (let i = 0; i < 29; i++) await buildGarmentAsset(w.ctx, { id: "u-des" }, projectId, withLength(56 + i), { build });
    // The 30th new base comes through the other endpoint: one shared budget.
    await createGarmentDesign(w.ctx, { id: "u-des" }, projectId, { title: "Thirty", spec: withLength(85), look: { parts: {} } }, { build });

    const before = counts();
    const over = await refused(buildGarmentAsset(w.ctx, { id: "u-des" }, projectId, withLength(86), { build }));
    expect(over.code).toBe("rate_limited");
    const retry = (over.details as { retryAfterSeconds: number }).retryAfterSeconds;
    expect(retry).toBeGreaterThan(0);
    expect(retry).toBeLessThanOrEqual(600);
    expect(counts()).toEqual(before);
    expect((await refused(createGarmentDesign(w.ctx, { id: "u-des" }, projectId, { title: "X", spec: withLength(86), look: { parts: {} } }, { build }))).code).toBe(
      "rate_limited",
    );

    // Same spec again stores nothing, so it is never limited, and a piece can still start from an existing base.
    await expect(buildGarmentAsset(w.ctx, { id: "u-des" }, projectId, withLength(56), { build })).resolves.toMatchObject({ regions: expect.any(Object) });
    await expect(
      createGarmentDesign(w.ctx, { id: "u-des" }, projectId, { title: "Again", spec: withLength(60), look: { parts: {} } }, { build }),
    ).resolves.toMatchObject({ designId: expect.any(String) });

    // Another person has their own budget; ten minutes later the designer has theirs back.
    await expect(buildGarmentAsset(w.ctx, { id: "u-tex" }, projectId, withLength(86), { build })).resolves.toMatchObject({ regions: expect.any(Object) });
    w.advance(10 * 60_000);
    await expect(buildGarmentAsset(w.ctx, { id: "u-des" }, projectId, withLength(87), { build })).resolves.toMatchObject({ regions: expect.any(Object) });
  });
});
