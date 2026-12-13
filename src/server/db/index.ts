/**
 * Database access. OWNER: atelier-platform.
 *
 *   getDb()             process-wide connection for $ATELIER_DATA_DIR (globalThis singleton, survives HMR)
 *   openDatabase(file)  a fresh connection (tests use ":memory:")
 *
 * Pragmas: WAL (concurrent readers + one writer across the dev server and scripts), foreign keys ON,
 * busy_timeout so a script and the server never fail on a brief lock. Migrations are applied on open
 * (idempotent, serialised with BEGIN IMMEDIATE so two processes cannot apply the same migration twice).
 */
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { dbFile, migrationsDir } from "../env";
import * as schema from "./schema";

export type Db = BetterSQLite3Database<typeof schema> & { $client: Database.Database };
export { schema };

const MIGRATIONS_TABLE = "__drizzle_migrations";

/** Apply pending migrations (same bookkeeping table as drizzle's migrator, but race-free). */
export function migrateDatabase(client: Database.Database, folder = migrationsDir()): number {
  const migrations = readMigrationFiles({ migrationsFolder: folder });
  client.exec(
    `CREATE TABLE IF NOT EXISTS "${MIGRATIONS_TABLE}" (id SERIAL PRIMARY KEY, hash text NOT NULL, created_at numeric)`,
  );
  let applied = 0;
  const run = client.transaction(() => {
    const last = client
      .prepare(`SELECT created_at FROM "${MIGRATIONS_TABLE}" ORDER BY created_at DESC LIMIT 1`)
      .get() as { created_at: number | string } | undefined;
    for (const migration of migrations) {
      if (last && Number(last.created_at) >= migration.folderMillis) continue;
      for (const statement of migration.sql) if (statement.trim()) client.exec(statement);
      client
        .prepare(`INSERT INTO "${MIGRATIONS_TABLE}" ("hash", "created_at") VALUES (?, ?)`)
        .run(migration.hash, migration.folderMillis);
      applied++;
    }
  });
  run.immediate();
  return applied;
}

export function openDatabase(file: string, opts: { migrate?: boolean; readonly?: boolean } = {}): Db {
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  const client = new Database(file, { readonly: opts.readonly ?? false });
  if (file !== ":memory:" && !opts.readonly) client.pragma("journal_mode = WAL");
  client.pragma("foreign_keys = ON");
  // Without this, INSERT OR REPLACE deletes conflicting rows WITHOUT firing the append-only DELETE triggers (QA-004).
  client.pragma("recursive_triggers = ON");
  client.pragma("busy_timeout = 8000");
  client.pragma("synchronous = NORMAL");
  if (opts.migrate !== false && !opts.readonly) migrateDatabase(client);
  return drizzle({ client, schema }) as Db;
}

type DbHolder = { file: string; db: Db; journalMtimeMs: number };
const holder = globalThis as typeof globalThis & { __atelierDb?: DbHolder };

function journalMtime(): number {
  try {
    return fs.statSync(path.join(migrationsDir(), "meta", "_journal.json")).mtimeMs;
  } catch {
    return 0;
  }
}

/**
 * The process-wide connection for the configured data dir. Outside production, migrations added while the
 * server runs (a new drizzle/NNNN_*.sql) are applied on the next call, so long-running dev servers never hit
 * "no such column" after a schema change.
 */
export function getDb(): Db {
  const file = dbFile();
  if (!holder.__atelierDb || holder.__atelierDb.file !== file) {
    holder.__atelierDb = { file, db: openDatabase(file), journalMtimeMs: journalMtime() };
  } else if (process.env.NODE_ENV !== "production") {
    const mtime = journalMtime();
    if (mtime !== holder.__atelierDb.journalMtimeMs) {
      holder.__atelierDb.journalMtimeMs = mtime;
      const applied = migrateDatabase(holder.__atelierDb.db.$client);
      if (applied) console.log(`[db] applied ${applied} new migration(s) to ${file}`);
    }
  }
  return holder.__atelierDb.db;
}

/** Close the process-wide connection (scripts call this before exiting). */
export function closeDb(): void {
  holder.__atelierDb?.db.$client.close();
  holder.__atelierDb = undefined;
}

/** Run `fn` in an IMMEDIATE transaction (takes the write lock up front; no lost updates across processes). */
export function writeTx<T>(db: Db, fn: (tx: Db) => T extends Promise<unknown> ? never : T): T {
  // better-sqlite3 transactions are synchronous: an async callback would commit before its awaits run.
  return db.transaction((tx) => fn(tx as unknown as Db), { behavior: "immediate" }) as T;
}
