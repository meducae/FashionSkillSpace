/**
 * Drop every table and trigger, re-run all migrations, then seed. For local data dirs during development
 * (a running dev server on the same data dir keeps working: SQLite re-prepares after schema changes).
 * Refuses .data/shared unless --force. OWNER: atelier-platform.
 *   ATELIER_DATA_DIR=.data/platform npm run db:reset
 */
import { execFileSync } from "node:child_process";
import { dataDir, dbFile } from "@/server/env";
import { migrateDatabase, openDatabase } from "@/server/db";

function main() {
  if (dataDir().endsWith("/.data/shared") && !process.argv.includes("--force")) {
    console.error("db:reset refuses the shared data dir; use npm run db:seed (logical reset) or pass --force");
    process.exit(2);
  }
  const db = openDatabase(dbFile(), { migrate: false });
  const client = db.$client;
  client.pragma("foreign_keys = OFF");
  const objects = client
    .prepare("SELECT type, name FROM sqlite_master WHERE type IN ('table', 'trigger') AND name NOT LIKE 'sqlite_%'")
    .all() as { type: string; name: string }[];
  for (const o of objects.filter((x) => x.type === "trigger")) client.exec(`DROP TRIGGER IF EXISTS "${o.name}"`);
  for (const o of objects.filter((x) => x.type === "table")) client.exec(`DROP TABLE IF EXISTS "${o.name}"`);
  client.pragma("foreign_keys = ON");
  const applied = migrateDatabase(client);
  client.close();
  console.log(`db:reset ${dbFile()}: dropped ${objects.length} objects, applied ${applied} migration(s)`);
  execFileSync(process.execPath, [...process.execArgv, "scripts/db-seed.ts"], { stdio: "inherit", env: process.env });
}

main();
