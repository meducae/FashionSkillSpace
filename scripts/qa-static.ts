/**
 * One static QA pass: TypeScript, ESLint, Vitest, i18n completeness and the code scan, grouped by owner.
 * OWNER: atelier-qa.
 *
 *   npx tsx scripts/qa-static.ts            # writes docs/qa/static-report.md, raw output in .sessions/qa/
 *   npx tsx scripts/qa-static.ts --quick    # skip Vitest
 *
 * TypeScript runs with its own build-info file so it never races other sessions on tsconfig.tsbuildinfo.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { countBy, finding, ROOT, toMarkdown, type Finding } from "./qa-lib";

const OUT = path.join(ROOT, ".sessions/qa");
mkdirSync(OUT, { recursive: true });
const quick = process.argv.includes("--quick");

interface StepResult {
  name: string;
  command: string;
  ok: boolean;
  seconds: number;
  summary: string;
  findings: Finding[];
}

function run(cmd: string, args: string[], timeoutMs = 600_000) {
  const started = Date.now();
  const r = spawnSync(cmd, args, { cwd: ROOT, encoding: "utf8", timeout: timeoutMs, maxBuffer: 64 * 1024 * 1024, env: { ...process.env, FORCE_COLOR: "0" } });
  return { status: r.status, stdout: r.stdout ?? "", stderr: r.stderr ?? "", seconds: (Date.now() - started) / 1000, error: r.error };
}

const rel = (p: string) => path.relative(ROOT, path.resolve(ROOT, p)).split(path.sep).join("/");

/* ---------------- TypeScript ---------------- */
function typescript(): StepResult {
  // Machine load (lead, 13 Dec): never run a full `tsc --noEmit`; read the lead's shared incremental watcher instead.
  // Errors inside other dist dirs (.next-*/types) are stale generated types, reported separately from owner bugs.
  const args = ["scripts/tsc-status.mjs"];
  const r = run("node", args, 900_000);
  if (r.status === 2) {
    return { name: "TypeScript", command: "node scripts/tsc-status.mjs", ok: true, seconds: r.seconds, summary: "skipped: the shared tsc watcher is not running", findings: [] };
  }
  const text = r.stdout + r.stderr;
  writeFileSync(path.join(OUT, "tsc.txt"), text);
  const findings: Finding[] = [];
  for (const m of text.matchAll(/^(.+?)\((\d+),(\d+)\): error (TS\d+): (.+)$/gm)) {
    const file = rel(m[1]);
    const dist = /^(\.next[^/]*)\//.exec(file)?.[1];
    findings.push(
      dist
        ? finding({
            check: "tsc/stale-generated-types",
            severity: "warning",
            file,
            line: Number(m[2]),
            owner: "shared",
            message: `${m[5]} — generated types in ${dist} are stale; regenerate with NEXT_DIST_DIR=${dist} npx next typegen`,
          })
        : finding({ check: `tsc/${m[4]}`, severity: "error", file, line: Number(m[2]), message: m[5] }),
    );
  }
  const errors = findings.filter((f) => f.severity === "error").length;
  const stale = findings.length - errors;
  const other = r.status !== 0 && findings.length === 0;
  return {
    name: "TypeScript",
    command: `node ${args.join(" ")}`,
    ok: r.status === 0 || (errors === 0 && !other),
    seconds: r.seconds,
    summary:
      r.status === 0
        ? "no errors"
        : other
          ? `failed: ${text.trim().split("\n").slice(-3).join(" ")}`
          : `${errors} errors${stale ? `, ${stale} in stale generated types` : ""}`,
    findings,
  };
}

/* ---------------- ESLint ---------------- */
/** Same paths as `npm run lint` (package.json: "eslint src scripts e2e"); build output is never linted. */
const LINT_PATHS = ["src", "scripts", "e2e"];

function eslint(): StepResult {
  const jsonPath = path.join(OUT, "eslint.json");
  const args = ["eslint", ...LINT_PATHS, "--format", "json", "--output-file", jsonPath];
  const r = run("npx", args);
  const findings: Finding[] = [];
  let summary = "";
  if (existsSync(jsonPath)) {
    try {
      const results = JSON.parse(readFileSync(jsonPath, "utf8")) as {
        filePath: string;
        messages: { ruleId: string | null; severity: number; message: string; line?: number }[];
      }[];
      for (const res of results) {
        for (const msg of res.messages) {
          findings.push(
            finding({
              check: `eslint/${msg.ruleId ?? "parse"}`,
              severity: msg.severity === 2 ? "error" : "warning",
              file: rel(res.filePath),
              line: msg.line,
              message: msg.message.split("\n")[0].slice(0, 220),
            }),
          );
        }
      }
      const c = countBy(findings, (f) => f.severity);
      summary = `${c.error ?? 0} errors, ${c.warning ?? 0} warnings`;
    } catch (err) {
      summary = `could not read ESLint JSON: ${(err as Error).message}`;
    }
  } else {
    summary = `ESLint did not run: ${(r.stderr || r.stdout).trim().split("\n").slice(-3).join(" ")}`;
  }
  return {
    name: "ESLint",
    command: `npx eslint ${LINT_PATHS.join(" ")}`,
    ok: r.status === 0,
    seconds: r.seconds,
    summary,
    findings,
  };
}

/* ---------------- Vitest ---------------- */
function vitest(): StepResult {
  const jsonPath = path.join(OUT, "vitest.json");
  const args = ["vitest", "run", "--reporter=json", `--outputFile=${jsonPath}`];
  const r = run("npx", args);
  writeFileSync(path.join(OUT, "vitest.txt"), r.stdout + r.stderr);
  const findings: Finding[] = [];
  let summary = "";
  if (existsSync(jsonPath)) {
    try {
      const j = JSON.parse(readFileSync(jsonPath, "utf8")) as {
        numTotalTests: number;
        numPassedTests: number;
        numFailedTests: number;
        numPendingTests: number;
        testResults: { name: string; status: string; message: string; assertionResults: { fullName: string; status: string; failureMessages: string[] }[] }[];
      };
      for (const file of j.testResults) {
        for (const a of file.assertionResults.filter((x) => x.status === "failed")) {
          findings.push(
            finding({ check: "vitest/failed", severity: "error", file: rel(file.name), message: `${a.fullName}: ${(a.failureMessages[0] ?? "").split("\n")[0].slice(0, 200)}` }),
          );
        }
        if (file.status === "failed" && file.assertionResults.length === 0) {
          findings.push(finding({ check: "vitest/suite-error", severity: "error", file: rel(file.name), message: file.message.split("\n")[0].slice(0, 200) }));
        }
      }
      summary = `${j.numPassedTests}/${j.numTotalTests} passed, ${j.numFailedTests} failed, ${j.numPendingTests} skipped, ${j.testResults.length} files`;
    } catch (err) {
      summary = `could not read Vitest JSON: ${(err as Error).message}`;
    }
  } else {
    summary = `Vitest did not run: ${(r.stderr || r.stdout).trim().split("\n").slice(-3).join(" ")}`;
  }
  return { name: "Vitest", command: "npx vitest run", ok: r.status === 0, seconds: r.seconds, summary, findings };
}

/* ---------------- QA scripts ---------------- */
function qaScript(name: string, script: string): StepResult {
  const jsonPath = path.join(OUT, `${name}.json`);
  const r = run("npx", ["tsx", script, "--json", jsonPath]);
  let findings: Finding[] = [];
  try {
    findings = JSON.parse(readFileSync(jsonPath, "utf8")) as Finding[];
  } catch {
    findings = [finding({ check: `${name}/crash`, severity: "error", file: script, message: (r.stderr || r.stdout).trim().split("\n").slice(-3).join(" ") })];
  }
  const c = countBy(findings, (f) => f.severity);
  const titles: Record<string, string> = { i18n: "i18n completeness", scan: "Code scan", contrast: "Token contrast" };
  return {
    name: titles[name] ?? name,
    command: `npx tsx ${script}`,
    ok: (c.error ?? 0) === 0,
    seconds: r.seconds,
    summary: `${c.error ?? 0} errors, ${c.warning ?? 0} warnings, ${c.info ?? 0} info`,
    findings,
  };
}

/* ---------------- demo story guard ---------------- */
function storyCheck(): StepResult {
  const target = process.env.QA_STORY_TARGET ?? ".data/shared";
  if (!existsSync(path.join(ROOT, target, "db", "atelier.sqlite"))) {
    return { name: "Demo story", command: "npx tsx scripts/qa-story-check.ts", ok: true, seconds: 0, summary: `skipped: no database at ${target}`, findings: [] };
  }
  const r = run("npx", ["tsx", "scripts/qa-story-check.ts", "--target", target]);
  const lines = r.stdout.trim().split("\n");
  const drift = lines.filter((l) => l.startsWith("  "));
  return {
    name: "Demo story",
    command: `npx tsx scripts/qa-story-check.ts --target ${target}`,
    ok: r.status === 0,
    seconds: r.seconds,
    summary: r.status === 0 ? `${target} matches a fresh seed` : `${drift.length} difference(s) on ${target}`,
    findings: drift.map((d) => finding({ check: "story/drift", severity: "error", file: target, message: d.trim() })),
  };
}

const steps: StepResult[] = [];
const log = (s: StepResult) => console.log(`${s.ok ? "PASS" : "FAIL"}  ${s.name.padEnd(18)} ${s.summary}  (${s.seconds.toFixed(1)}s)`);
for (const step of [
  typescript,
  eslint,
  ...(quick ? [] : [vitest]),
  () => qaScript("i18n", "scripts/qa-i18n.ts"),
  () => qaScript("scan", "scripts/qa-scan.ts"),
  () => qaScript("contrast", "scripts/qa-contrast.ts"),
  storyCheck,
]) {
  const s = step();
  steps.push(s);
  log(s);
}

const head = run("git", ["rev-parse", "--short", "HEAD"]).stdout.trim();
const dirty = run("git", ["status", "--porcelain"]).stdout.split("\n").filter(Boolean).length;
const stamp = new Date().toISOString().replace(/\.\d+Z$/, "Z");
const all = steps.flatMap((s) => s.findings);

const md = [
  "# Static QA report",
  "",
  `Generated by \`npx tsx scripts/qa-static.ts${quick ? " --quick" : ""}\` at ${stamp} on \`${head}\` with ${dirty} uncommitted paths.`,
  "This file is overwritten on every run. Tracked issues live in `docs/qa/findings.md`.",
  "",
  "| Check | Result | Summary | Time |",
  "|---|---|---|---|",
  ...steps.map((s) => `| ${s.name} | ${s.ok ? "pass" : "**fail**"} | ${s.summary} | ${s.seconds.toFixed(1)}s |`),
  "",
  ...steps.filter((s) => s.findings.length > 0).map((s) => toMarkdown(`${s.name} — \`${s.command}\``, s.findings, { perGroup: 15 })),
].join("\n");

writeFileSync(path.join(ROOT, "docs/qa/static-report.md"), md);
writeFileSync(path.join(OUT, "static.json"), JSON.stringify({ stamp, head, dirty, steps }, null, 2));
const bySev = countBy(all, (f) => f.severity);
console.log(`\n${all.length} findings: ${bySev.error ?? 0} error, ${bySev.warning ?? 0} warning, ${bySev.info ?? 0} info → docs/qa/static-report.md`);
process.exitCode = steps.every((s) => s.ok) ? 0 : 1;
