/**
 * Apply pending migrations to $ATELIER_DATA_DIR/db/atelier.sqlite (default ./storage). OWNER: atelier-platform.
 *   ATELIER_DATA_DIR=.data/shared npm run db:migrate
 */
import { dbFile } from "@/server/env";
import { migrateDatabase, openDatabase } from "@/server/db";

function main() {
  const file = dbFile();
  const db = openDatabase(file, { migrate: false });
  const applied = migrateDatabase(db.$client);
  const tables = db.$client.prepare("SELECT count(*) AS n FROM sqlite_master WHERE type = 'table'").get() as { n: number };
  console.log(`db:migrate ${file}: ${applied} migration(s) applied, ${tables.n} tables`);
  db.$client.close();
}

main();
