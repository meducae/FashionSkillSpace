/**
 * Before/after comparison for the UX v3 responsive audit (e2e/responsive.spec.ts output): totals, per device class and
 * per route, as Markdown. Deterministic: it only reads the two responsive.jsonl files.
 *
 *   npx tsx scripts/qa-ux-compare.ts .sessions/shots/ux-v3-before .sessions/shots/ux-v3-after
 */
import { readFileSync } from "node:fs";
import path from "node:path";

type Row = {
  route: string;
  viewport: string;
  kind: string;
  status: number;
  overflowX: number;
  covered: string[];
  under24: string[];
  under44: number;
  tinyTextCount: number;
  clippedCount: number;
  loadMs: number;
};

const [beforeDir, afterDir] = process.argv.slice(2);
if (!beforeDir || !afterDir) {
  console.error("usage: qa-ux-compare.ts <before dir> <after dir>");
  process.exit(2);
}
const load = (dir: string): Row[] =>
  readFileSync(path.join(dir, "responsive.jsonl"), "utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l) as Row);
const before = load(beforeDir);
const after = load(afterDir);

const metrics: [string, (r: Row) => number][] = [
  ["pages with horizontal overflow", (r) => (r.overflowX > 0 ? 1 : 0)],
  ["covered controls (a bar or panel over a control that scrolling cannot reveal)", (r) => r.covered.length],
  ["targets under 24 px failing WCAG 2.5.8's spacing test", (r) => r.under24.length],
  ["touch targets under 44 px (phones + tablets)", (r) => r.under44],
  ["text elements under 12 px", (r) => r.tinyTextCount],
  ["clipped text", (r) => r.clippedCount],
  ["pages answering 4xx/5xx", (r) => (r.status >= 400 ? 1 : 0)],
];
const sum = (rows: Row[], f: (r: Row) => number) => rows.reduce((n, r) => n + f(r), 0);
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : 0;
};

const out: string[] = [];
out.push(`| Metric | Before (${before.length} pages) | After (${after.length} pages) |`, "|---|---|---|");
for (const [name, f] of metrics) out.push(`| ${name} | ${sum(before, f)} | ${sum(after, f)} |`);
out.push(`| median load (ms, production build) | ${median(before.map((r) => r.loadMs))} | ${median(after.map((r) => r.loadMs))} |`, "");

out.push("| Device class | Covered (before → after) | Touch < 44 px | Text < 12 px |", "|---|---|---|---|");
for (const kind of ["phone", "tablet", "desktop"]) {
  const b = before.filter((r) => r.kind === kind);
  const a = after.filter((r) => r.kind === kind);
  out.push(`| ${kind} | ${sum(b, (r) => r.covered.length)} → ${sum(a, (r) => r.covered.length)} | ${kind === "desktop" ? "—" : `${sum(b, (r) => r.under44)} → ${sum(a, (r) => r.under44)}`} | ${sum(b, (r) => r.tinyTextCount)} → ${sum(a, (r) => r.tinyTextCount)} |`);
}
out.push("");

const routes = [...new Set([...before, ...after].map((r) => r.route))];
out.push("| Route | Status (before → after) | Covered | Touch < 44 px | Text < 12 px |", "|---|---|---|---|---|");
for (const route of routes) {
  const b = before.filter((r) => r.route === route);
  const a = after.filter((r) => r.route === route);
  const st = (rows: Row[]) => [...new Set(rows.map((r) => r.status))].join("/") || "—";
  out.push(`| ${route} | ${st(b)} → ${st(a)} | ${sum(b, (r) => r.covered.length)} → ${sum(a, (r) => r.covered.length)} | ${sum(b, (r) => r.under44)} → ${sum(a, (r) => r.under44)} | ${sum(b, (r) => r.tinyTextCount)} → ${sum(a, (r) => r.tinyTextCount)} |`);
}
console.log(out.join("\n"));
