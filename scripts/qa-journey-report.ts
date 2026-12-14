/**
 * Turns e2e/journey.spec.ts results (JSON lines) into Markdown: one table per run, and a before/after comparison.
 *
 *   npx tsx scripts/qa-journey-report.ts .sessions/qa/journey-before.json [.sessions/qa/journey-after.json]
 */
import { readFileSync } from "node:fs";

type Step = { n: number; name: string; ok: boolean; ms: number; interactions: number; how: string };
type Run = { device: string; base: string; at: string; passed: number; total: number; interactionsToStudio: number; createMs: number; steps: Step[] };

const load = (file: string): Run[] =>
  readFileSync(file, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l) as Run);

const files = process.argv.slice(2);
if (!files.length) {
  console.error("usage: qa-journey-report.ts <before.json> [after.json]");
  process.exit(2);
}
const sets = files.map((f) => ({ file: f, runs: load(f) }));
const out: string[] = [];

for (const { file, runs } of sets) {
  for (const r of runs) {
    out.push(`### ${r.device}: ${r.passed}/${r.total} steps (${file.replace(/^.*\//, "")}, ${r.base}, ${r.at.slice(0, 16)})`, "");
    out.push("| # | Step | Result | How | Interactions | Time |", "|---|---|---|---|---|---|");
    for (const s of r.steps) out.push(`| ${s.n} | ${s.name} | ${s.ok ? "✓" : "✗"} | ${s.how.replace(/\|/g, "/")} | ${s.interactions} | ${(s.ms / 1000).toFixed(1)} s |`);
    out.push("");
  }
}

if (sets.length === 2) {
  out.push("### Before → after", "", "| Device | Steps passed | Interactions: start creating → garment open in the studio | Time to create (steps 3–7) |", "|---|---|---|---|");
  for (const b of sets[0].runs) {
    const a = sets[1].runs.find((r) => r.device === b.device);
    if (!a) continue;
    out.push(`| ${b.device} | ${b.passed}/16 → ${a.passed}/16 | ${b.interactionsToStudio} → ${a.interactionsToStudio} | ${(b.createMs / 1000).toFixed(1)} s → ${(a.createMs / 1000).toFixed(1)} s |`);
  }
  out.push("");
}
console.log(out.join("\n"));
