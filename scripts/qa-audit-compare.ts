/**
 * Compare two redesign-audit captures (scripts/qa-audit-capture.ts). OWNER: atelier-qa.
 *
 *   npx tsx scripts/qa-audit-compare.ts .sessions/shots/audit-v1 .sessions/shots/audit-v2 [--md <file>]
 *
 * Per page (1440 unless noted): words, uppercase runs, mono runs, bordered elements, distinct control radii,
 * phone (390) height and horizontal overflow, before → after.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

type Metrics = Record<
  string,
  Record<string, { words: number; uppercase: string[]; mono: string[]; bordered: number; controlRadii: Record<string, number>; height: number; overflowX: number; status: number | null }>
>;

const [a, b] = process.argv.slice(2, 4);
if (!a || !b) {
  console.error("usage: npx tsx scripts/qa-audit-compare.ts <before-dir> <after-dir> [--md <file>]");
  process.exit(2);
}
const before = JSON.parse(readFileSync(path.join(a, "metrics.json"), "utf8")) as Metrics;
const after = JSON.parse(readFileSync(path.join(b, "metrics.json"), "utf8")) as Metrics;

const arrow = (x: number | undefined, y: number | undefined) => `${x ?? "–"} → ${y ?? "–"}`;
const radii = (r: Record<string, number> | undefined) => (r ? Object.keys(r).length : undefined);

const rows: string[] = [
  "| Page | Words | Uppercase | Mono | Bordered | Distinct radii | Phone height | Overflow 390 |",
  "|---|---|---|---|---|---|---|---|",
];
for (const id of Object.keys({ ...before, ...after })) {
  const x = before[id]?.["1440"];
  const y = after[id]?.["1440"];
  const xp = before[id]?.["390"];
  const yp = after[id]?.["390"];
  rows.push(
    `| ${id} | ${arrow(x?.words, y?.words)} | ${arrow(x?.uppercase.length, y?.uppercase.length)} | ${arrow(x?.mono.length, y?.mono.length)} | ${arrow(x?.bordered, y?.bordered)} | ${arrow(radii(x?.controlRadii), radii(y?.controlRadii))} | ${arrow(xp?.height, yp?.height)} | ${arrow(xp?.overflowX, yp?.overflowX)} |`,
  );
}
const out = rows.join("\n");
console.log(out);
const mdIdx = process.argv.indexOf("--md");
if (mdIdx > 0 && process.argv[mdIdx + 1]) writeFileSync(process.argv[mdIdx + 1], `${out}\n`);
