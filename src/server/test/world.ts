/**
 * Test world: an in-memory database (all migrations), a temp blob store, a controllable clock and an event
 * recorder, plus helpers to create people, projects, assets and designs through the real services.
 * Used by *.test.ts under src/server. OWNER: atelier-platform.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { AssetManifest } from "@/contracts/asset";
import type { DesignState } from "@/contracts/design-state";
import type { ProjectVisibility } from "@/contracts/domain";
import type { ProjectEvent } from "@/contracts/realtime";
import type { ProjectRole } from "@/contracts/roles";
import { createInitialState } from "@/lib/design-state";
import type { Ctx } from "../context";
import { openDatabase, type Db } from "../db";
import { brandMembers, brands, projectMembers, users } from "../db/schema";
import { storeBlob, upsertLibraryAsset } from "../services/assets";
import { createProject } from "../services/projects";
import { createDesign } from "../services/versions";
import { createBlobStore } from "../storage/blobs";

export function fakeManifest(kind: "garment" | "accessory", partIds: string[]): AssetManifest {
  const bounds = { min: [-0.3, 0, -0.3] as [number, number, number], max: [0.3, 1.4, 0.3] as [number, number, number] };
  return {
    schema: "atelier/asset-manifest@1",
    kind,
    bytes: 1000,
    originalBytes: 1000,
    generator: "test",
    bounds,
    dimensionsCm: [60, 140, 60],
    triangles: 100,
    vertices: 100,
    meshes: 1,
    materials: partIds.length,
    textures: 0,
    maxTextureSize: 0,
    hasUVs: true,
    parts: partIds.map((id, i) => ({
      id,
      name: id,
      materialIndex: i,
      meshNames: ["m"],
      triangles: 10,
      hasUVs: true,
      baseColor: null,
      textures: [],
      bounds,
    })),
    variants: [],
    extensionsUsed: [],
    validation: { errors: 0, warnings: 0, infos: 0, messages: [] },
    optimizations: [],
  };
}

export interface World {
  ctx: Ctx;
  db: Db;
  events: ProjectEvent[];
  advance(ms?: number): void;
  setNow(iso: string): void;
  garment: { assetId: string; blobHash: string };
  bag: { assetId: string; blobHash: string };
  person(id: string, role: ProjectRole): { id: string };
  house(id: string, members: string[], opts?: { kind?: "house" | "education"; verified?: boolean }): string;
  project(ownerId: string, opts?: { id?: string; visibility?: ProjectVisibility; briefId?: string | null; ownerRoles?: ProjectRole[] }): string;
  member(projectId: string, userId: string, roles: ProjectRole[]): void;
  design(projectId: string, actorId: string, title?: string): Promise<{ designId: string; mainId: string; v1: string }>;
  initialState(): DesignState;
  cleanup(): void;
}

export async function createWorld(start = "2026-12-01T10:00:00.000Z"): Promise<World> {
  const db = openDatabase(":memory:");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "atelier-test-"));
  const blobs = createBlobStore(dir);
  let clock = new Date(start);
  const events: ProjectEvent[] = [];
  const ctx: Ctx = { db, blobs, now: () => clock, publish: (e) => events.push(e) };

  const garmentHash = await storeBlob(ctx, new TextEncoder().encode("glTF test garment bytes"), "model/gltf-binary");
  upsertLibraryAsset(db, ctx, {
    id: "lib-dress",
    kind: "garment",
    name: "Test dress",
    names: null,
    category: "dress",
    hash: garmentHash,
    thumbnailUrl: null,
    manifest: fakeManifest("garment", ["p0-shell", "p1-lining", "p2-band"]),
    license: null,
  });
  const bagHash = await storeBlob(ctx, new TextEncoder().encode("glTF test bag bytes"), "model/gltf-binary");
  upsertLibraryAsset(db, ctx, {
    id: "lib-bag",
    kind: "accessory",
    name: "Test bag",
    names: null,
    category: "bag",
    hash: bagHash,
    thumbnailUrl: null,
    manifest: fakeManifest("accessory", ["p0-leather"]),
    license: null,
  });

  const world: World = {
    ctx,
    db,
    events,
    advance(ms = 60_000) {
      clock = new Date(clock.getTime() + ms);
    },
    setNow(iso) {
      clock = new Date(iso);
    },
    garment: { assetId: "lib-dress", blobHash: garmentHash },
    bag: { assetId: "lib-bag", blobHash: bagHash },
    person(id, role) {
      db.insert(users)
        .values({ id, email: `${id}@test.invalid`, handle: id.replace(/^u-/, ""), name: id, primaryRole: role, createdAt: clock.toISOString() })
        .run();
      return { id };
    },
    house(id, members, opts = {}) {
      db.insert(brands)
        .values({
          id,
          slug: id,
          name: id,
          kind: opts.kind ?? "house",
          verified: opts.verified ?? true,
          identity: { palette: [], values: [], voice: "", references: [] },
          createdAt: clock.toISOString(),
        })
        .run();
      for (const userId of members) db.insert(brandMembers).values({ brandId: id, userId, title: "", createdAt: clock.toISOString() }).run();
      return id;
    },
    project(ownerId, opts = {}) {
      return createProject(
        ctx,
        { id: ownerId },
        {
          title: "Project",
          description: "",
          visibility: opts.visibility ?? "private",
          briefId: opts.briefId ?? null,
          myRoles: opts.ownerRoles ?? ["designer"],
        },
        { id: opts.id },
      ).projectId;
    },
    member(projectId, userId, roles) {
      db.insert(projectMembers).values({ projectId, userId, roles, joinedAt: clock.toISOString() }).run();
    },
    async design(projectId, actorId, title = "Dress") {
      const { designId, versionId } = await createDesign(ctx, { id: actorId }, projectId, { title, category: "dress", assetId: "lib-dress" });
      const main = db.$client.prepare("SELECT id FROM alternatives WHERE design_id = ? AND kind = 'main'").get(designId) as { id: string };
      return { designId, mainId: main.id, v1: versionId };
    },
    initialState() {
      return createInitialState(world.garment);
    },
    cleanup() {
      db.$client.close();
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
  return world;
}

/** A state derived from `base` with part overrides merged in. */
export function withParts(base: DesignState, parts: DesignState["parts"]): DesignState {
  const next: DesignState = structuredClone(base);
  for (const [id, o] of Object.entries(parts)) next.parts[id] = { ...(next.parts[id] ?? {}), ...o };
  return next;
}
