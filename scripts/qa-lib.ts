/**
 * Shared helpers for the QA scripts (findings, file walking, reports). OWNER: atelier-qa.
 */
import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { ownerOf, type Owner } from "./qa-owners";

export type Severity = "error" | "warning" | "info";

export interface Finding {
  check: string;
  severity: Severity;
  owner: Owner;
  file: string; // repo-relative
  line?: number;
  message: string;
  snippet?: string;
}

export const ROOT = process.cwd();

const IGNORED_DIRS = new Set([
  "node_modules",
  ".git",
  ".data",
  "storage",
  "assets-lab",
  "test-results",
  "playwright-report",
  ".sessions",
  ".locks",
  ".claude",
]);

/** Repo-relative POSIX paths of files under `dirs` with one of `exts`, skipping build/data directories. */
export function listFiles(dirs: string[], exts: string[]): string[] {
  const out: string[] = [];
  const walk = (abs: string) => {
    let entries;
    try {
      entries = readdirSync(abs, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      if (e.isDirectory()) {
        if (IGNORED_DIRS.has(e.name) || e.name.startsWith(".next")) continue;
        walk(path.join(abs, e.name));
      } else if (e.isFile() && exts.some((x) => e.name.endsWith(x))) {
        out.push(path.relative(ROOT, path.join(abs, e.name)).split(path.sep).join("/"));
      }
    }
  };
  for (const d of dirs) walk(path.join(ROOT, d));
  return out.sort();
}

export function finding(f: Omit<Finding, "owner"> & { owner?: Owner }): Finding {
  return { ...f, owner: f.owner ?? ownerOf(f.file) };
}

export function lineOf(text: string, index: number): number {
  let line = 1;
  for (let i = 0; i < index && i < text.length; i++) if (text.charCodeAt(i) === 10) line++;
  return line;
}

const SEVERITY_ORDER: Severity[] = ["error", "warning", "info"];

export function countBy<T extends string>(items: Finding[], key: (f: Finding) => T): Record<T, number> {
  const out = {} as Record<T, number>;
  for (const f of items) out[key(f)] = (out[key(f)] ?? 0) + 1;
  return out;
}

function loc(f: Finding): string {
  return f.line ? `${f.file}:${f.line}` : f.file;
}

/** Markdown report grouped by owner → check, capped per group so the report stays readable. */
export function toMarkdown(title: string, findings: Finding[], opts: { perGroup?: number } = {}): string {
  const perGroup = opts.perGroup ?? 25;
  const lines: string[] = [`## ${title}`, ""];
  if (findings.length === 0) {
    lines.push("No findings.", "");
    return lines.join("\n");
  }
  const sev = countBy(findings, (f) => f.severity);
  lines.push(
    `Total ${findings.length}: ${SEVERITY_ORDER.map((s) => `${sev[s] ?? 0} ${s}`).join(" · ")}`,
    "",
    "| Owner | error | warning | info |",
    "|---|---|---|---|",
  );
  const owners = [...new Set(findings.map((f) => f.owner))].sort();
  for (const o of owners) {
    const c = countBy(
      findings.filter((f) => f.owner === o),
      (f) => f.severity,
    );
    lines.push(`| ${o} | ${c.error ?? 0} | ${c.warning ?? 0} | ${c.info ?? 0} |`);
  }
  lines.push("");
  for (const o of owners) {
    lines.push(`### ${o}`, "");
    const mine = findings.filter((f) => f.owner === o);
    const checks = [...new Set(mine.map((f) => `${f.severity}|${f.check}`))].sort(
      (a, b) =>
        SEVERITY_ORDER.indexOf(a.split("|")[0] as Severity) - SEVERITY_ORDER.indexOf(b.split("|")[0] as Severity) ||
        a.localeCompare(b),
    );
    for (const key of checks) {
      const [s, check] = key.split("|");
      const group = mine.filter((f) => f.severity === s && f.check === check);
      lines.push(`- **${s} · ${check}** (${group.length})`);
      for (const f of group.slice(0, perGroup)) {
        const snip = f.snippet ? ` — \`${f.snippet.replace(/`/g, "ˋ").replace(/\s+/g, " ").slice(0, 100)}\`` : "";
        lines.push(`  - \`${loc(f)}\` ${f.message}${snip}`);
      }
      if (group.length > perGroup) lines.push(`  - … and ${group.length - perGroup} more`);
    }
    lines.push("");
  }
  return lines.join("\n");
}

export function printSummary(title: string, findings: Finding[]): void {
  const sev = countBy(findings, (f) => f.severity);
  console.log(`${title}: ${findings.length} findings (${SEVERITY_ORDER.map((s) => `${sev[s] ?? 0} ${s}`).join(", ")})`);
  for (const f of findings.filter((x) => x.severity !== "info").slice(0, 200)) {
    console.log(`  ${f.severity.padEnd(7)} ${f.owner.padEnd(18)} ${loc(f)}  [${f.check}] ${f.message}`);
  }
}

/** Handles `--json <file>` and `--md <file>` flags shared by the QA scripts. */
export function writeOutputs(title: string, findings: Finding[], argv = process.argv.slice(2)): void {
  const get = (flag: string) => {
    const i = argv.indexOf(flag);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const json = get("--json");
  const md = get("--md");
  if (json) {
    mkdirSync(path.dirname(path.resolve(json)), { recursive: true });
    writeFileSync(json, JSON.stringify(findings, null, 2));
  }
  if (md) {
    mkdirSync(path.dirname(path.resolve(md)), { recursive: true });
    writeFileSync(md, toMarkdown(title, findings));
  }
}
