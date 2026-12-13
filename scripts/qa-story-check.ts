/**
 * Demo story guard: does a target database still hold exactly the seeded demo story?
 *
 * Builds a fingerprint (row totals; per person: versions, notes, evidence skills; per design: version numbers, open and
 * re-pin notes; per review: status) of the TARGET data dir and of a REFERENCE seeded fresh from the current code, then
 * reports every difference. Exit code 1 on drift. Both databases are opened read-only; the reference is seeded into a
 * QA-owned scratch dir. Run before any demo or live-demo update:
 *
 *   npx tsx scripts/qa-story-check.ts                      # target .data/shared, fresh reference
 *   npx tsx scripts/qa-story-check.ts --target .data/lead  # another data dir
 *   npx tsx scripts/qa-story-check.ts --reference .data/qa/story-ref-<ts>   # reuse a reference
 */
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { DEMO } from "../src/seed/content";

const ROOT = path.resolve(__dirname, "..");
const arg = (name: string) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const target = path.resolve(ROOT, arg("--target") ?? ".data/shared");
let reference = arg("--reference") ? path.resolve(ROOT, arg("--reference")!) : "";

const dbPath = (dir: string) => path.join(dir, "db", "atelier.sqlite");
if (!existsSync(dbPath(target))) {
  console.error(`no database at ${dbPath(target)}`);
  process.exit(2);
}

if (!reference) {
  reference = path.join(ROOT, ".data", "qa", `story-ref-${new Date().toISOString().replace(/[:.]/g, "-")}`);
  const env: Record<string, string | undefined> = { ...process.env, ATELIER_DATA_DIR: reference };
  delete env.ATELIER_SEED; // the default profile is the demo story
  // keep the newest two references (QA-owned scratch dirs under .data/qa)
  const parent = path.join(ROOT, ".data", "qa");
  if (existsSync(parent)) {
    const refs = readdirSync(parent).filter((d) => /^story-ref-\d{4}-\d{2}-\d{2}T/.test(d)).sort().reverse();
    for (const old of refs.slice(1)) rmSync(path.join(parent, old), { recursive: true, force: true });
  }
  for (const script of ["db:migrate", "db:seed"]) execFileSync("npm", ["run", "-s", script], { cwd: ROOT, env: env as NodeJS.ProcessEnv, stdio: "ignore" });
}

type Fingerprint = Map<string, string>;

const TOTALS = ["users", "projects", "designs", "alternatives", "versions", "notes", "evidence", "reviews", "review_decisions", "submissions", "invitations", "shortlist_entries", "portfolio_items", "design_drafts", "ai_runs", "ai_proposals", "tasks"];

function fingerprint(dir: string): Fingerprint {
  const db = new Database(dbPath(dir), { readonly: true, fileMustExist: true });
  const fp: Fingerprint = new Map();
  const all = <T>(sql: string) => db.prepare(sql).all() as T[];
  const tables = new Set(all<{ name: string }>("select name from sqlite_master where type = 'table'").map((r) => r.name));
  for (const t of TOTALS) if (tables.has(t)) fp.set(`total ${t}`, String((db.prepare(`select count(*) as n from ${t}`).get() as { n: number }).n));

  for (const r of all<{ handle: string; n: number }>("select u.handle, count(v.id) as n from users u left join versions v on v.author_id = u.id group by u.id"))
    fp.set(`${r.handle} versions`, String(r.n));
  for (const r of all<{ handle: string; n: number }>("select u.handle, count(n.id) as n from users u left join notes n on n.author_id = u.id group by u.id"))
    fp.set(`${r.handle} notes`, String(r.n));
  for (const r of all<{ handle: string; skills: string | null }>("select u.handle, group_concat(e.kind || ':' || e.skills, ' | ') as skills from users u left join evidence e on e.user_id = u.id group by u.id")) {
    const items = (r.skills ?? "").split(" | ").filter(Boolean).sort();
    fp.set(`${r.handle} evidence`, `${items.length} [${items.join(" ; ")}]`);
  }
  for (const r of all<{ id: string; nums: string | null }>("select d.id, group_concat(v.number) as nums from designs d left join (select * from versions order by number) v on v.design_id = d.id group by d.id"))
    fp.set(`${r.id} versions`, (r.nums ?? "").split(",").filter(Boolean).map(Number).sort((a, b) => a - b).join(","));
  // An unmigrated target lacks newer columns: that is drift in itself, not a crash.
  const columns = (table: string) => new Set(all<{ name: string }>(`pragma table_info(${table})`).map((c) => c.name));
  const noteCols = columns("notes");
  for (const col of ["needs_repin"]) fp.set(`schema notes.${col}`, noteCols.has(col) ? "present" : "missing");
  const repin = noteCols.has("needs_repin") ? "n.needs_repin" : "0";
  for (const r of all<{ id: string; open: number; repin: number }>(`select d.id, sum(case when n.id is not null and n.resolved_at is null then 1 else 0 end) as open, sum(case when ${repin} then 1 else 0 end) as repin from designs d left join notes n on n.design_id = d.id group by d.id`))
    fp.set(`${r.id} notes open/re-pin`, `${r.open}/${r.repin}`);
  for (const r of all<{ id: string; status: string }>("select id, status from reviews")) fp.set(`${r.id} status`, r.status);
  for (const r of all<{ id: string; resolved: string | null }>("select id, resolved_at as resolved from notes where id like 'n-%'"))
    fp.set(`${r.id}`, r.resolved ? "resolved" : "open");
  db.close();
  return fp;
}

/** Rows present in one database and not the other, with who and when (tables that have an id). */
function extraRows(fromDir: string, againstDir: string): string[] {
  const a = new Database(dbPath(fromDir), { readonly: true, fileMustExist: true });
  const b = new Database(dbPath(againstDir), { readonly: true, fileMustExist: true });
  const out: string[] = [];
  const WHO = ["author_id", "user_id", "created_by_id", "requested_by_id", "decided_by_id", "actor_id", "invited_by_id", "owner_id"];
  for (const table of TOTALS) {
    const cols = new Set((a.prepare(`pragma table_info(${table})`).all() as { name: string }[]).map((c) => c.name));
    if (!cols.has("id")) continue;
    const theirs = new Set((b.prepare(`select id from ${table}`).all() as { id: string }[]).map((r) => r.id));
    const who = WHO.find((c) => cols.has(c));
    const when = ["created_at", "updated_at"].find((c) => cols.has(c));
    // seeded rows with generated ids (e.g. derived evidence) differ between any two seeds: compare only non-seed rows
    const seedFilter = cols.has("is_seed") ? " where is_seed = 0" : "";
    const rows = a.prepare(`select id${who ? `, ${who} as who` : ""}${when ? `, ${when} as at` : ""} from ${table}${seedFilter}`).all() as { id: string; who?: string; at?: string | number }[];
    for (const r of rows) {
      if (theirs.has(r.id)) continue;
      const at = typeof r.at === "number" ? new Date(r.at).toISOString() : r.at;
      out.push(`${table} ${r.id}${r.who ? ` by ${r.who}` : ""}${at ? ` at ${at}` : ""}`);
    }
  }
  a.close();
  b.close();
  return out;
}

const want = fingerprint(reference);
const got = fingerprint(target);
const drift: string[] = [];
for (const key of new Set([...want.keys(), ...got.keys()])) {
  const a = want.get(key) ?? "—";
  const b = got.get(key) ?? "—";
  if (a !== b) drift.push(`  ${key}: expected ${a.slice(0, 160)} · found ${b.slice(0, 160)}`);
}

const h = (id: string) => id.replace(/^u-/, "");
const beat = (label: string, key: string) => `${label} ${got.get(key) ?? "—"}${want.get(key) === got.get(key) ? "" : ` (expected ${want.get(key) ?? "—"})`}`;
console.log(`story check: ${path.relative(ROOT, target)} against a fresh seed (${path.relative(ROOT, reference)})`);
console.log(
  [
    beat("versions", "total versions"),
    beat("notes", "total notes"),
    beat(`${h(DEMO.activityOnly)} versions`, `${h(DEMO.activityOnly)} versions`),
    beat(`${h(DEMO.activityOnly)} notes`, `${h(DEMO.activityOnly)} notes`),
    `${h(DEMO.designer)} evidence items ${(got.get(`${h(DEMO.designer)} evidence`) ?? "—").split(" ")[0]}`,
    beat(`${DEMO.mainPiece} V`, `${DEMO.mainPiece} versions`),
    beat(`${DEMO.mainPieceOpenNote}`, DEMO.mainPieceOpenNote),
    beat(`${DEMO.mainPieceReview}`, `${DEMO.mainPieceReview} status`),
  ].join(" · "),
);
if (drift.length) {
  console.log(`DRIFT: ${drift.length} difference(s)`);
  console.log(drift.slice(0, 60).join("\n"));
  const added = extraRows(target, reference);
  const missing = extraRows(reference, target);
  if (added.length) console.log(`rows on the target that the seed does not have (${added.length}):\n${added.slice(0, 40).map((r) => `  + ${r}`).join("\n")}`);
  if (missing.length) console.log(`seeded rows missing on the target (${missing.length}):\n${missing.slice(0, 40).map((r) => `  - ${r}`).join("\n")}`);
  process.exit(1);
}
console.log("OK: the target holds exactly the seeded demo story");
