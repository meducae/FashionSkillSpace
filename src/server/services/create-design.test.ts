/**
 * createDesign with a configured state (garment builder, D-022): V1 is exactly the configured garment, validated
 * like any version, and nothing is written when it is refused.
 */
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DesignState } from "@/contracts/design-state";
import { designs, versions } from "../db/schema";
import { AppError } from "../errors";
import { createWorld, withParts, type World } from "../test/world";
import { canonicalStateText, computeStateHash } from "../versioning/hash";
import { BUILDER_CONTRIBUTION, createDesign, createVersion } from "./versions";

vi.mock("../library", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../library")>()),
  knownFabricIds: () => new Set(["wool-coating", "silk-satin"]),
}));

let world: World;
let owner: { id: string };
let projectId: string;

beforeEach(async () => {
  world = await createWorld();
  owner = world.person("u-owner", "designer");
  projectId = world.project(owner.id);
});
afterEach(() => world.cleanup());

const INPUT = { title: "Builder dress", category: "dress", assetId: "lib-dress" };

function configured(): DesignState {
  const state = withParts(world.initialState(), {
    "p0-shell": { color: "#a5533b", material: "wool-coating" },
    "p2-band": { color: "#c9bba4", material: "silk-satin" },
  });
  state.accessories.push({
    id: "acc-1",
    assetId: world.bag.assetId,
    blobHash: world.bag.blobHash,
    transform: { position: [0, 1.1, 0.05], rotation: [0, 15, 0], scale: 1 },
    parts: { "p0-leather": { color: "#2b2420" } },
    visible: true,
  });
  state.presentation = { ...state.presentation, environment: "daylight", exposure: 1.2 };
  return state;
}

function v1Of(designId: string) {
  return world.db.select().from(versions).where(eq(versions.designId, designId)).all();
}

async function refusal(promise: Promise<unknown>): Promise<AppError> {
  const err = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(err).toBeInstanceOf(AppError);
  return err as AppError;
}

/** Every refused create leaves no design, line or version behind. */
async function expectRefused(state: unknown, code: string, actor = owner): Promise<AppError> {
  const before = world.db.select().from(designs).all().length;
  const err = await refusal(createDesign(world.ctx, actor, projectId, { ...INPUT, state }));
  expect(err.code).toBe(code);
  expect(world.db.select().from(designs).all().length).toBe(before);
  return err;
}

describe("createDesign with a configured state", () => {
  it("creates V1 with exactly the configured state and credits the creator", async () => {
    const state = configured();
    const { designId, versionId } = await createDesign(world.ctx, owner, projectId, { ...INPUT, state });
    const rows = v1Of(designId);
    expect(rows).toHaveLength(1);
    const v1 = rows[0];
    expect(v1.id).toBe(versionId);
    expect(v1.number).toBe(1);
    expect(v1.origin).toBe("import");
    expect(v1.parentId).toBeNull();
    expect(v1.state).toBe(canonicalStateText(state));
    expect(v1.stateHash).toBe(computeStateHash(state));
    expect(v1.credits).toEqual([{ userId: owner.id, role: "designer", contribution: BUILDER_CONTRIBUTION }]);
  });

  it("credits a 3D artist with their own role", async () => {
    const artist = world.person("u-artist", "3d_artist");
    world.member(projectId, artist.id, ["3d_artist"]);
    const { designId } = await createDesign(world.ctx, artist, projectId, { ...INPUT, state: configured() });
    expect(v1Of(designId)[0].credits).toEqual([{ userId: artist.id, role: "3d_artist", contribution: BUILDER_CONTRIBUTION }]);
  });

  it("the studio continues from V1: the next save starts from the configured garment", async () => {
    const state = configured();
    const { designId } = await createDesign(world.ctx, owner, projectId, { ...INPUT, state });
    const main = world.db.$client.prepare("SELECT id, head_version_id AS head FROM alternatives WHERE design_id = ?").get(designId) as {
      id: string;
      head: string;
    };
    world.advance();
    const v2 = await createVersion(world.ctx, owner, {
      designId,
      alternativeId: main.id,
      parentVersionId: main.head,
      state: withParts(state, { "p1-lining": { color: "#f2efe9" } }),
      note: "Lighter lining",
      origin: "manual",
    });
    expect(v2.number).toBe(2);
  });

  it("without a state, V1 is the template default (unchanged behaviour)", async () => {
    const { designId } = await createDesign(world.ctx, owner, projectId, INPUT);
    const v1 = v1Of(designId)[0];
    expect(v1.state).toBe(canonicalStateText(world.initialState()));
    expect(v1.credits).toEqual([{ userId: owner.id, role: "designer", contribution: "" }]);
  });

  it("refuses a state for another garment", async () => {
    const state = configured();
    state.base = { ...world.bag };
    const err = await expectRefused(state, "state_invalid");
    expect(err.details).toMatchObject({ field: "base", expected: "lib-dress" });
  });

  it("refuses a stale garment file", async () => {
    const state = configured();
    state.base = { assetId: "lib-dress", blobHash: world.bag.blobHash };
    const err = await expectRefused(state, "reference_invalid");
    expect(err.details).toMatchObject({ field: "base", assetId: "lib-dress" });
  });

  it("refuses a part the garment does not have", async () => {
    const err = await expectRefused(withParts(configured(), { "p9-sleeve": { color: "#000000" } }), "reference_invalid");
    expect(err.details).toEqual({ field: "parts", partIds: ["p9-sleeve"] });
  });

  it("refuses a fabric that is not in the library", async () => {
    const err = await expectRefused(withParts(configured(), { "p1-lining": { material: "neoprene-x" } }), "reference_invalid");
    expect(err.details).toEqual({ field: "fabrics", materials: ["neoprene-x"] });
  });

  it("refuses an invalid colour with its path", async () => {
    const err = await expectRefused(withParts(configured(), { "p0-shell": { color: "red" } }), "state_invalid");
    expect(JSON.stringify(err.details)).toContain("parts.p0-shell.color");
  });

  it("refuses an accessory that is not a library accessory", async () => {
    const garmentAsAccessory = configured();
    garmentAsAccessory.accessories[0] = { ...garmentAsAccessory.accessories[0], assetId: "lib-dress", blobHash: world.garment.blobHash, parts: {} };
    expect((await expectRefused(garmentAsAccessory, "reference_invalid")).details).toEqual({ field: "accessories", assetId: "lib-dress" });

    const unknown = configured();
    unknown.accessories[0] = { ...unknown.accessories[0], assetId: "lib-nothing" };
    expect((await expectRefused(unknown, "reference_invalid")).details).toEqual({ field: "accessories", assetId: "lib-nothing" });
  });

  it("refuses an invalid accessory transform", async () => {
    const state = configured();
    state.accessories[0].transform.scale = 0;
    await expectRefused(state, "state_invalid");
  });

  it("refuses an invalid presentation", async () => {
    const state = configured() as unknown as { presentation: Record<string, unknown> };
    state.presentation.environment = "nightclub";
    await expectRefused(state, "state_invalid");
  });

  it("refuses a state over the size limit", async () => {
    const parts: DesignState["parts"] = {};
    for (let i = 0; i < 12_000; i++) parts[`p${i}-x`] = { color: "#aaaaaa" };
    await expectRefused({ ...configured(), parts }, "state_too_large");
  });

  it("needs the same role capabilities as an edit: an art-director owner cannot configure parts", async () => {
    const ad = world.person("u-ad", "art_director");
    projectId = world.project(ad.id, { ownerRoles: ["art_director"] });
    const err = await expectRefused(configured(), "capability_field", ad);
    expect(err.details).toMatchObject({ scope: "part" });
    // …but can still start a piece from the template, as before.
    await expect(createDesign(world.ctx, ad, projectId, INPUT)).resolves.toMatchObject({ designId: expect.any(String) });
  });

  it("still requires design.create on the project", async () => {
    const outsider = world.person("u-outsider", "designer");
    await expectRefused(configured(), "not_found", outsider);
  });
});

describe("the builder's project list (GET /api/projects?can=design.create,design.edit)", () => {
  it("keeps only projects where the viewer can create and configure a piece", async () => {
    const { readMyProjects } = await import("../read/projects");
    const { updateProject } = await import("./projects");
    const other = world.person("u-other", "designer");
    const asModel = world.project(other.id);
    world.member(asModel, owner.id, ["model"]);
    const archived = world.project(owner.id);
    updateProject(world.ctx, owner, archived, { status: "archived" });
    const directed = world.project(owner.id, { ownerRoles: ["art_director"] });

    const all = readMyProjects(world.ctx, owner).map((p) => p.id);
    expect(all).toEqual(expect.arrayContaining([projectId, asModel, archived, directed]));
    expect(readMyProjects(world.ctx, owner, { can: ["design.create", "design.edit"] }).map((p) => p.id)).toEqual([projectId]);
    expect(readMyProjects(world.ctx, null, { can: ["design.create"] })).toEqual([]);
  });
});

describe("the builder credit language", () => {
  it("stores the contribution the route resolved for the creator's locale", async () => {
    const { designId } = await createDesign(world.ctx, owner, projectId, { ...INPUT, state: configured() }, { builderContribution: "Kiyim konstruktorida boshlangan" });
    expect(v1Of(designId)[0].credits).toEqual([{ userId: owner.id, role: "designer", contribution: "Kiyim konstruktorida boshlangan" }]);
  });
});
