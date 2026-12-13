/**
 * Idempotent reset of demo data: wipes every application row, imports the library, then replays the seed content
 * through the real services (hash chains, evidence and scores come from live code paths). OWNER: atelier-platform.
 *
 *   ATELIER_DATA_DIR=.data/shared npm run db:seed
 *
 * Profiles (printed loudly):
 *   default          product's content (src/seed/content) on the curated library — only when public/library/catalog.json
 *                    lists EVERY garment/accessory id the content references; otherwise the development content.
 *   ATELIER_SEED=dev              the small development content on the fixture dress.
 *   ATELIER_SEED=product-fixture  REHEARSAL: product's content mapped onto the fixture dress (product's library-ids.ts
 *                                 reads the same variable), fabric ids not validated. Opt-in only, never the default.
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { SeedContent } from "@/seed/content/types";
import { closeDb, getDb } from "@/server/db";
import { dbFile } from "@/server/env";
import { catalogAssetIds, disableFabricValidation, knownFabricIds, loadCatalog } from "@/server/library";
import { DEV_FIXTURE_ACCESSORY_ID, DEV_FIXTURE_ID } from "@/server/seed/dev-fixture";
import { devSeedContent } from "@/server/seed/dev-content";
import { importLibrary, importSeedContent, referencedFabricIds, referencedLibraryIds, wipeDatabase } from "@/server/seed/importer";
import { getBlobStore } from "@/server/storage/blobs";

const log = (line: string) => console.log(`db:seed ${line}`);

type Profile = "catalog" | "dev" | "product-fixture";
interface Plan {
  profile: Profile;
  content: SeedContent;
  fixture: boolean;
  reason: string;
}

async function loadProductContent(): Promise<{ content: SeedContent; libraryProfile: string | null } | null> {
  const productIndex = path.join(process.cwd(), "src", "seed", "content", "index.ts");
  if (!fs.existsSync(productIndex)) return null;
  const mod = (await import(pathToFileURL(productIndex).href)) as {
    seedContent?: SeedContent;
    LIBRARY_PROFILE?: string;
    default?: { seedContent?: SeedContent; LIBRARY_PROFILE?: string };
  };
  const content = mod.seedContent ?? mod.default?.seedContent;
  if (!content || content.schema !== "atelier/seed-content@1") throw new Error("src/seed/content/index.ts must export seedContent (atelier/seed-content@1)");
  return { content, libraryProfile: mod.LIBRARY_PROFILE ?? mod.default?.LIBRARY_PROFILE ?? null };
}

async function plan(): Promise<Plan> {
  const requested = process.env.ATELIER_SEED?.trim();
  if (requested === "dev") return { profile: "dev", content: devSeedContent, fixture: true, reason: "ATELIER_SEED=dev" };
  if (requested === "product-fixture") {
    const product = await loadProductContent();
    if (!product) throw new Error("ATELIER_SEED=product-fixture needs src/seed/content/index.ts");
    if (product.libraryProfile && product.libraryProfile !== "fixture")
      throw new Error(`product content reports LIBRARY_PROFILE=${product.libraryProfile}; expected "fixture" when ATELIER_SEED=product-fixture`);
    const unknown = [...referencedLibraryIds(product.content)].filter((id) => id !== DEV_FIXTURE_ID && id !== DEV_FIXTURE_ACCESSORY_ID);
    if (unknown.length) throw new Error(`product-fixture content still references non-fixture library ids: ${unknown.join(", ")}`);
    disableFabricValidation();
    return { profile: "product-fixture", content: product.content, fixture: true, reason: "ATELIER_SEED=product-fixture" };
  }
  if (requested) throw new Error(`unknown ATELIER_SEED profile "${requested}" (use dev or product-fixture)`);
  const product = await loadProductContent();
  if (!product) return { profile: "dev", content: devSeedContent, fixture: true, reason: "no product content" };
  if (!loadCatalog()) return { profile: "dev", content: devSeedContent, fixture: true, reason: "public/library/catalog.json not found" };
  const available = catalogAssetIds();
  const fabrics = knownFabricIds();
  const missing = [
    ...[...referencedLibraryIds(product.content)].filter((id) => !available.has(id)),
    ...(fabrics ? [...referencedFabricIds(product.content)].filter((id) => !fabrics.has(id)).map((id) => `fabric:${id}`) : []),
  ];
  if (missing.length)
    return {
      profile: "dev",
      content: devSeedContent,
      fixture: true,
      reason: `catalog.json lacks ${missing.length} library id(s) product content needs (${missing.slice(0, 8).join(", ")}${missing.length > 8 ? ", …" : ""})`,
    };
  return { profile: "catalog", content: product.content, fixture: false, reason: "catalog covers every referenced library id" };
}

async function main() {
  const started = Date.now();
  const chosen = await plan();
  const banner =
    chosen.profile === "product-fixture"
      ? "profile: fixture (rehearsal) — product content on the development fixture dress, fabrics not validated"
      : chosen.profile === "catalog"
        ? "profile: catalog — product content on the curated library"
        : "profile: dev — development content on the fixture dress";
  log("=".repeat(banner.length));
  log(banner);
  log(`why: ${chosen.reason}`);
  log("=".repeat(banner.length));
  const db = getDb();
  log(`database ${dbFile()}`);
  const ctx = { db, blobs: getBlobStore(), now: () => new Date(), publish: () => {} };
  wipeDatabase(db);
  const library = await importLibrary(ctx, log, { fixture: chosen.fixture });
  const report = await importSeedContent(ctx, chosen.content, library, log);
  log(
    `done in ${((Date.now() - started) / 1000).toFixed(1)} s [${chosen.profile}] — ${report.people} people, ${report.houses} houses, ${report.briefs} briefs, ` +
      `${report.projects} projects, ${report.versions} versions, ${report.reviews} sign-offs (${report.events} events)`,
  );
  closeDb();
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
