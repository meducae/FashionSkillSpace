/**
 * Integration: the REAL src/garment generator through the real asset pipeline (processAsset) and the platform's
 * garment service. Every type's preset must come out with exactly regionsFor(spec) as part names, be reused on
 * identical bytes, and become a V1 whose look lands on the right regions. A failure here points at the generator
 * contract (names, order, determinism, distinct materials), not at the service (garments.test.ts uses a double).
 */
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { DesignState } from "@/contracts/design-state";
import { GARMENT_TYPES, presetFor, regionsFor } from "@/contracts/garment";
import { buildGarmentGlb } from "@/garment";
import { resetRateLimit } from "../auth/rate-limit";
import { versions } from "../db/schema";
import { createWorld, type World } from "../test/world";
import { buildGarmentAsset, createGarmentDesign, garmentBuildKey } from "./garments";

let w: World;
let projectId: string;
beforeEach(async () => {
  w = await createWorld();
  w.person("u-des", "designer");
  projectId = w.project("u-des");
  resetRateLimit(garmentBuildKey("u-des"));
});
afterEach(() => w.cleanup());

describe("real generator → asset pipeline → piece", () => {
  it.each(GARMENT_TYPES)("%s preset: regions by name, reuse on identical bytes, V1 look on the right part", async (type) => {
    const spec = presetFor(type);
    const t0 = performance.now();
    const base = await buildGarmentAsset(w.ctx, { id: "u-des" }, projectId, spec, { build: buildGarmentGlb });
    const ms = performance.now() - t0;
    expect(Object.keys(base.regions)).toEqual(regionsFor(spec));
    expect(base.asset.manifest.parts.map((p) => p.name)).toEqual(regionsFor(spec));
    expect(base.asset.manifest.validation.errors).toBe(0);
    expect(ms).toBeLessThan(5_000);

    const again = await buildGarmentAsset(w.ctx, { id: "u-des" }, projectId, spec, { build: buildGarmentGlb });
    expect(again.asset.id).toBe(base.asset.id);

    const made = await createGarmentDesign(
      w.ctx,
      { id: "u-des" },
      projectId,
      { title: `${type} piece`, spec, look: { parts: { body: { color: "#a5533b" } } } },
      { build: buildGarmentGlb },
    );
    expect(made.asset.asset.id).toBe(base.asset.id);
    const state = JSON.parse(w.db.select().from(versions).where(eq(versions.id, made.versionId)).get()!.state) as DesignState;
    expect(state.garment).toEqual(spec);
    expect(state.parts).toEqual({ [base.regions.body!]: { color: "#a5533b" } });
  });
});
