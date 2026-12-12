/**
 * QA-004 regression probe against the REAL schema, seed and connection code. OWNER: atelier-qa.
 *
 *   ATELIER_DATA_DIR=<throwaway dir> npm run db:seed          # never the shared or live-demo data dir
 *   npx tsx e2e/fixtures/history-immutability-probe.ts <throwaway dir>/db/atelier.sqlite
 *
 * Opens the database with the platform's `openDatabase()` and, inside a transaction that is always rolled back,
 * tries to rewrite an existing row of versions / review_decisions / evidence with UPDATE, DELETE and
 * INSERT OR REPLACE. Exit 1 if any attempt succeeds.
 */
import path from "node:path";
import { openDatabase } from "../../src/server/db";

const file = process.argv[2];
if (!file || /\.data\/(shared|qa)\b|storage\/db/.test(path.resolve(file))) {
  console.error("usage: npx tsx e2e/fixtures/history-immutability-probe.ts <throwaway>/db/atelier.sqlite");
  process.exit(2);
}

const client = openDatabase(file, { migrate: false }).$client;
let failures = 0;
console.log(`recursive_triggers = ${client.pragma("recursive_triggers", { simple: true })}`);

for (const table of ["versions", "review_decisions", "evidence"]) {
  const row = client.prepare(`SELECT rowid AS rid, * FROM "${table}" LIMIT 1`).get() as Record<string, unknown> | undefined;
  if (!row) {
    console.log(`skip ${table}: no rows in the seed`);
    continue;
  }
  const rid = row.rid;
  const cols = Object.keys(row).filter((c) => c !== "rid");
  const attempts: [string, string][] = [
    ["UPDATE", `UPDATE "${table}" SET "${cols[1]}" = "${cols[1]}" WHERE rowid = ${Number(rid)}`],
    ["DELETE", `DELETE FROM "${table}" WHERE rowid = ${Number(rid)}`],
    [
      "INSERT OR REPLACE",
      `INSERT OR REPLACE INTO "${table}" (${cols.map((c) => `"${c}"`).join(", ")}) SELECT ${cols.map((c) => `"${c}"`).join(", ")} FROM "${table}" WHERE rowid = ${Number(rid)}`,
    ],
  ];
  for (const [label, sql] of attempts) {
    client.exec("BEGIN");
    try {
      client.exec(sql);
      console.log(`FAIL ${table}: ${label} rewrote an existing row`);
      failures++;
    } catch (err) {
      console.log(`ok   ${table}: ${label} blocked (${(err as Error).message})`);
    } finally {
      client.exec("ROLLBACK");
    }
  }
}
process.exitCode = failures ? 1 : 0;
