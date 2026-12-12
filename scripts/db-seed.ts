/**
 * Idempotent reset of demo data: wipes every application row, imports the library, then replays the seed content
 * through the real services (hash chains, evidence and scores come from live code paths). OWNER: atelier-platform.
 *
 *   ATELIER_DATA_DIR=.data/shared npm run db:seed
 *
 * Content: src/seed/content/index.ts (`seedContent`, atelier-product) when it exists AND the curated library
 * (public/library/catalog.json) exists; otherwise the minimal development content in src/server/seed/dev-content.ts.
 * Force the dev content with ATELIER_SEED=dev.
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { SeedContent } from "@/seed/content/types";
import { closeDb, getDb } from "@/server/db";
import { dbFile } from "@/server/env";
import { loadCatalog } from "@/server/library";
import { devSeedContent } from "@/server/seed/dev-content";
import { importLibrary, importSeedContent, wipeDatabase } from "@/server/seed/importer";
import { getBlobStore } from "@/server/storage/blobs";

const log = (line: string) => console.log(`db:seed ${line}`);

async function loadContent(): Promise<{ content: SeedContent; source: string }> {
  const productIndex = path.join(process.cwd(), "src", "seed", "content", "index.ts");
  if (process.env.ATELIER_SEED !== "dev" && fs.existsSync(productIndex)) {
    if (!loadCatalog()) {
      log("! product content found but public/library/catalog.json is missing — using the development content");
    } else {
      const mod = (await import(pathToFileURL(productIndex).href)) as { seedContent?: SeedContent; default?: { seedContent?: SeedContent } };
      const content = mod.seedContent ?? mod.default?.seedContent;
      if (!content || content.schema !== "atelier/seed-content@1") throw new Error("src/seed/content/index.ts must export seedContent (atelier/seed-content@1)");
      return { content, source: "src/seed/content (atelier-product)" };
    }
  }
  return { content: devSeedContent, source: "src/server/seed/dev-content.ts (development)" };
}

async function main() {
  const started = Date.now();
  const db = getDb();
  log(`database ${dbFile()}`);
  const ctx = { db, blobs: getBlobStore(), now: () => new Date(), publish: () => {} };
  const { content, source } = await loadContent();
  log(`content: ${source}`);
  wipeDatabase(db);
  const library = await importLibrary(ctx, log);
  const report = await importSeedContent(ctx, content, library, log);
  log(
    `done in ${((Date.now() - started) / 1000).toFixed(1)} s — ${report.people} people, ${report.houses} houses, ${report.briefs} briefs, ` +
      `${report.projects} projects, ${report.versions} versions, ${report.reviews} sign-offs (${report.events} events)`,
  );
  closeDb();
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
