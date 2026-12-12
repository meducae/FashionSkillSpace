/**
 * WCAG contrast of the ATELIER colour tokens (src/styles/tokens.css) on every surface, for both themes:
 * the default editorial surface and [data-surface="atelier"]. OWNER: atelier-qa.
 *
 *   npx tsx scripts/qa-contrast.ts [--json <file>] [--md <file>]
 *
 * Text tokens need 4.5:1 (WCAG 1.4.3, normal text); 3:1 is only enough for large text (≥24px, or ≥18.66px bold).
 * Focus ring, selection and presence colours need 3:1 against adjacent colours (WCAG 1.4.11 non-text contrast).
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { finding, printSummary, ROOT, writeOutputs, type Finding } from "./qa-lib";

const FILE = "src/styles/tokens.css";
const css = readFileSync(path.join(ROOT, FILE), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

function block(selector: string): Map<string, string> {
  const start = css.indexOf(selector);
  const out = new Map<string, string>();
  if (start < 0) return out;
  const open = css.indexOf("{", start);
  const close = css.indexOf("}", open);
  for (const m of css.slice(open + 1, close).matchAll(/--a-([\w-]+)\s*:\s*(#[0-9a-fA-F]{3,8})\s*;/g)) out.set(m[1], m[2]);
  return out;
}

function rgb(hex: string): [number, number, number] {
  let h = hex.slice(1);
  if (h.length === 3 || h.length === 4) h = [...h.slice(0, 3)].map((c) => c + c).join("");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number];
}

function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const root = block(":root");
const themes: [string, Map<string, string>][] = [
  ["editorial (:root)", root],
  ['atelier ([data-surface="atelier"])', new Map([...root, ...block('[data-surface="atelier"]')])],
];

const SURFACES = ["bg", "surface", "surface-2"];
const TEXT = ["ink", "ink-2", "ink-3", "accent", "danger", "success", "warning", "info", "ai"];
const NON_TEXT = ["focus", "selection", "line-strong", "presence-1", "presence-2", "presence-3", "presence-4", "presence-5", "presence-6"];
const PAIRS: [string, string][] = [
  ["accent-ink", "accent"],
  ["ink-inverse", "surface-inverse"],
];

const findings: Finding[] = [];
const table: string[] = [];

const hex = (c: [number, number, number]) => `#${c.map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join("")}`;

/** Closest colour on the same hue line (mixed towards black or white) that reaches `min` on every surface. */
function suggest(fg: string, surfaces: string[], min: number): string | null {
  const darkSurfaces = surfaces.every((s) => luminance(s) < 0.2);
  const base = rgb(fg);
  for (let t = 0.01; t <= 1; t += 0.01) {
    const c = base.map((v) => (darkSurfaces ? v + (1 - v) * t : v * (1 - t))) as [number, number, number];
    const candidate = hex(c);
    if (surfaces.every((s) => contrast(candidate, s) >= min)) return candidate;
  }
  return null;
}

for (const [theme, tokens] of themes) {
  table.push(`\n${theme}`);
  // Guard against a silent pass: if values stop being hex (oklch(), var()…), nothing would be compared.
  const missing = [...SURFACES, ...TEXT, "accent-ink"].filter((t) => !tokens.has(t));
  if (missing.length > 0) {
    findings.push(
      finding({
        check: "a11y/token-contrast-parse",
        severity: "error",
        file: FILE,
        owner: "atelier-qa",
        message: `${theme}: could not read hex values for ${missing.map((t) => `--a-${t}`).join(", ")}; extend scripts/qa-contrast.ts to the new value format before trusting this check`,
      }),
    );
  }
  const check = (fg: string, bg: string, min: number, kind: "text" | "non-text") => {
    const a = tokens.get(fg);
    const b = tokens.get(bg);
    if (!a || !b) return;
    const ratio = contrast(a, b);
    table.push(`  ${fg.padEnd(12)} on ${bg.padEnd(16)} ${ratio.toFixed(2).padStart(5)}:1 ${ratio >= min ? "ok" : "LOW"}`);
    if (ratio >= min) return;
    const large = kind === "text" && ratio >= 3;
    findings.push(
      finding({
        check: kind === "text" ? "a11y/token-contrast-text" : "a11y/token-contrast-ui",
        // Text under 3:1 fails at every size. Non-text pairs only fail when the colour is the sole indicator
        // (an input's only boundary, a presence dot without a name), so they are warnings to check in use.
        severity: kind === "text" && !large ? "error" : "warning",
        file: FILE,
        message:
          kind === "text"
            ? `${theme}: --a-${fg} ${a} on --a-${bg} ${b} = ${ratio.toFixed(2)}:1, needs 4.5:1 for body text${large ? " (passes only for large text: ≥24px, or ≥18.66px bold)" : ""}`
            : `${theme}: --a-${fg} ${a} on --a-${bg} ${b} = ${ratio.toFixed(2)}:1, needs 3:1 where it is the only indicator of a control or state`,
      }),
    );
  };
  for (const s of SURFACES) for (const t of TEXT) check(t, s, 4.5, "text");
  for (const s of SURFACES) for (const t of NON_TEXT) check(t, s, 3, "non-text");
  for (const [fg, bg] of PAIRS) check(fg, bg, 4.5, "text");

  const surfaceColours = SURFACES.map((s) => tokens.get(s)).filter((c): c is string => !!c);
  for (const t of TEXT) {
    const c = tokens.get(t);
    if (!c || surfaceColours.every((s) => contrast(c, s) >= 4.5)) continue;
    const s = suggest(c, surfaceColours, 4.5);
    if (s) {
      table.push(`  suggestion: --a-${t} ${c} → ${s} passes 4.5:1 on ${SURFACES.join(", ")}`);
      findings.push(
        finding({
          check: "a11y/token-contrast-suggestion",
          severity: "info",
          file: FILE,
          message: `${theme}: --a-${t} ${c} → ${s} is the nearest same-hue value with ≥4.5:1 on ${SURFACES.join(", ")}`,
        }),
      );
    }
  }
}

if (!process.argv.includes("--quiet")) console.log(table.join("\n"));
printSummary("qa-contrast", findings);
writeOutputs("Token contrast (scripts/qa-contrast.ts)", findings);
process.exitCode = findings.some((f) => f.severity === "error") ? 1 : 0;
