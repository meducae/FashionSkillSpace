/**
 * Accessibility scan with axe-core. OWNER: atelier-qa.
 * Gate: no `serious` or `critical` violations (WCAG 2.2 A/AA). Moderate and minor ones are attached to the
 * report and listed in docs/qa/findings.md, but they do not fail the run.
 */
import AxeBuilder from "@axe-core/playwright";
import type { Page, TestInfo } from "@playwright/test";
import { expect } from "./test";

export interface A11yOptions {
  /** CSS selectors to limit the scan to. */
  include?: string[];
  /** CSS selectors to leave out (for example a third-party embed), each with a reason in the calling test. */
  exclude?: string[];
  /** axe rule ids to disable, each with a reason in the calling test. */
  disableRules?: string[];
}

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

type AxeResults = Awaited<ReturnType<AxeBuilder["analyze"]>>;
type Violation = AxeResults["violations"][number];

function describe(v: Violation): string {
  const targets = v.nodes
    .slice(0, 5)
    .map((n) => `    ${n.target.join(" ")}${n.failureSummary ? ` — ${n.failureSummary.split("\n").slice(1).join("; ").trim()}` : ""}`)
    .join("\n");
  const more = v.nodes.length > 5 ? `\n    … and ${v.nodes.length - 5} more` : "";
  return `[${v.impact}] ${v.id}: ${v.help} (${v.helpUrl})\n${targets}${more}`;
}

/** Runs axe on the current page state and fails on serious/critical violations. Returns all violations. */
export async function expectAccessible(page: Page, testInfo: TestInfo, opts: A11yOptions = {}): Promise<Violation[]> {
  // The Next.js dev-tools badge exists only under `next dev`; it is not product UI.
  let builder = new AxeBuilder({ page }).withTags(TAGS).exclude("nextjs-portal");
  for (const sel of opts.include ?? []) builder = builder.include(sel);
  for (const sel of opts.exclude ?? []) builder = builder.exclude(sel);
  if (opts.disableRules?.length) builder = builder.disableRules(opts.disableRules);

  const results = await builder.analyze();
  const all = results.violations;
  if (all.length > 0) {
    await testInfo.attach(`axe-${page.url().replace(/[^a-z0-9]+/gi, "_").slice(-60)}.json`, {
      body: JSON.stringify(all, null, 2),
      contentType: "application/json",
    });
  }
  const blocking = all.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(blocking.map(describe), `serious/critical accessibility violations on ${page.url()}`).toEqual([]);
  return all;
}

/**
 * Keyboard reachability: Tab through the page and collect what receives focus. Every focused element must show
 * a visible focus indicator (outline or box-shadow differs from its unfocused style).
 */
export async function tabThrough(page: Page, maxStops = 80): Promise<{ label: string; visibleFocus: boolean }[]> {
  const stops: { label: string; visibleFocus: boolean }[] = [];
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  for (let i = 0; i < maxStops; i++) {
    await page.keyboard.press("Tab");
    const info = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return null;
      if (el.dataset.qaVisited === "1") return { wrapped: true as const };
      el.dataset.qaVisited = "1";
      const cs = getComputedStyle(el);
      const outline = cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0;
      const ring = cs.boxShadow !== "none";
      const label =
        el.getAttribute("aria-label") ||
        el.textContent?.trim().replace(/\s+/g, " ").slice(0, 40) ||
        el.getAttribute("title") ||
        `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}`;
      return { wrapped: false as const, label, visibleFocus: outline || ring };
    });
    if (!info || info.wrapped) break;
    stops.push({ label: info.label, visibleFocus: info.visibleFocus });
  }
  await page.evaluate(() => document.querySelectorAll<HTMLElement>("[data-qa-visited]").forEach((el) => delete el.dataset.qaVisited));
  return stops;
}
