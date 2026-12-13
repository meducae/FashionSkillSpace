/** The seed replays through the real services; it can run twice on the same database (QA-014). */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { evidence, versions } from "../db/schema";
import { chainVerifierFor } from "../dto/versions";
import { readFolio } from "../read/skills";
import { createWorld, type World } from "../test/world";
import { devSeedContent } from "./dev-content";
import { importLibrary, importSeedContent, wipeDatabase } from "./importer";

describe("seed importer", () => {
  let w: World;
  beforeEach(async () => {
    w = await createWorld();
  });
  afterEach(() => w.cleanup());

  async function seed() {
    wipeDatabase(w.db);
    const library = await importLibrary(w.ctx, () => undefined, { fixture: true });
    return importSeedContent(w.ctx, devSeedContent, library, () => undefined, { finalNow: new Date("2026-12-13T09:00:00.000Z") });
  }

  it("imports the content through real services, twice, with verified chains and D-012 evidence", async () => {
    const first = await seed();
    const firstHashes = w.db.select({ id: versions.id, hash: versions.hash }).from(versions).all();
    const second = await seed();
    expect(second).toEqual(first);
    // Deterministic: stable ids + event-time clock → identical hashes across reseeds.
    expect(w.db.select({ id: versions.id, hash: versions.hash }).from(versions).all()).toEqual(firstHashes);
    const designIds = [...new Set(w.db.select({ d: versions.designId }).from(versions).all().map((r) => r.d))];
    const verifier = chainVerifierFor(w.db, designIds);
    for (const v of firstHashes) expect(verifier.verify(v.id), v.id).toBe(true);
    const rows = w.db.select().from(evidence).all();
    expect(rows.every((r) => r.isSeed)).toBe(true);
    // The contrast persona: lots of saved versions, nothing verified → activity shown, no skills.
    const jasur = readFolio(w.ctx, null, "jasur")!;
    expect(jasur.skills).toEqual([]);
    expect(jasur.activity.versionsSaved).toBeGreaterThanOrEqual(9);
    const nilufar = readFolio(w.ctx, null, "nilufar")!;
    expect(nilufar.skills.find((s) => s.skillId === "colour_direction")).toBeDefined();
  });
});
