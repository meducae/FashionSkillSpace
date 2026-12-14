#!/usr/bin/env node
// Shared typecheck (machine load): one incremental `tsc --watch` run by the lead replaces a full `npx tsc --noEmit` per
// session. This waits until the watcher has checked every change under src/ (its log is newer than the newest source
// file and it is idle), then prints the result of that run.
//
// Usage: node scripts/tsc-status.mjs [path-prefix ...]
//   no prefixes → every error;  prefixes (e.g. src/features/create src/app/create) → only errors in your paths.
// Exit: 0 no errors (in your paths) · 1 errors · 2 no watcher running · 3 the watcher did not catch up within 10 min.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const LOG = ".sessions/logs/tsc-watch.log";
const prefixes = process.argv.slice(2);

function newestMtime(dir) {
  let newest = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) newest = Math.max(newest, newestMtime(path));
    else if (/\.(ts|tsx|mts|cts)$/.test(entry.name)) newest = Math.max(newest, statSync(path).mtimeMs);
  }
  return newest;
}

const deadline = Date.now() + 10 * 60_000;
for (;;) {
  const source = Math.max(newestMtime("src"), statSync("tsconfig.json").mtimeMs);
  let log;
  let logTime;
  try {
    log = readFileSync(LOG, "utf8");
    logTime = statSync(LOG).mtimeMs;
  } catch {
    console.error("No shared tsc watcher log (.sessions/logs/tsc-watch.log). Ask the lead to start it.");
    process.exit(2);
  }
  const lines = log.trimEnd().split("\n");
  const last = lines.at(-1) ?? "";
  const idle = /Found \d+ errors?\. Watching for file changes\./.test(last);
  if (idle && logTime >= source) {
    let start = lines.length - 2;
    while (start >= 0 && !/(Starting compilation|File change detected|Starting incremental compilation)/.test(lines[start])) start--;
    const errors = lines.slice(start + 1, -1).filter((line) => /error TS\d+/.test(line));
    const shown = prefixes.length ? errors.filter((line) => prefixes.some((p) => line.startsWith(p))) : errors;
    const scope = prefixes.length ? ` · ${shown.length} in ${prefixes.join(", ")}` : "";
    console.log(`${last.replace(/^\[[^\]]+\]\s*/, "").replace(" Watching for file changes.", "")}${scope}`);
    for (const line of shown.slice(0, 80)) console.log(line);
    process.exit(shown.length ? 1 : 0);
  }
  if (Date.now() > deadline) {
    console.error("The tsc watcher has not caught up within 10 minutes. Last line:", last);
    process.exit(3);
  }
  await new Promise((resolve) => setTimeout(resolve, 2000));
}
