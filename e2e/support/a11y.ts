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
    .map(
      (n) =>
        `    ${n.target.join(" ")} ${n.html.replace(/\s+/g, " ").slice(0, 140)}${n.failureSummary ? ` — ${n.failureSummary.split("\n").slice(1).join("; ").trim()}` : ""}`,
    )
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
  // WCAG 1.4.3 exempts text of inactive components. axe cannot see that a custom (React Aria) control is disabled
  // when the disabled state lives on a wrapper, so drop colour-contrast nodes inside a disabled subtree or labels of
  // a disabled control. Nothing else is filtered.
  for (const v of results.violations.filter((x) => x.id === "color-contrast")) {
    const keep: typeof v.nodes = [];
    for (const n of v.nodes) {
      const selector = n.target.length === 1 && typeof n.target[0] === "string" ? n.target[0] : null;
      const inactive = selector
        ? await page.evaluate((sel) => {
            const el = document.querySelector(sel);
            if (!el) return false;
            const DISABLED = '[disabled],[aria-disabled="true"],[data-disabled="true"],[data-disabled=""]';
            if (el.closest(DISABLED)) return true;
            const control = el instanceof HTMLLabelElement ? (el.control ?? (el.htmlFor ? document.getElementById(el.htmlFor) : null)) : null;
            return !!control && (!!control.closest(DISABLED) || (control as HTMLInputElement).disabled === true);
          }, selector)
        : false;
      if (!inactive) keep.push(n);
    }
    v.nodes = keep;
  }
  const all = results.violations.filter((v) => v.nodes.length > 0);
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
  // Compare end states only: a colour transition would make the unfocused sample equal the focused one.
  await page.addStyleTag({ content: "*,*::before,*::after{transition:none!important;animation:none!important}" });
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  for (let i = 0; i < maxStops; i++) {
    await page.keyboard.press("Tab");
    const info = await page.evaluate(async () => {
      // React Aria updates data-focus-visible through React state, which commits after the focus event.
      const settle = () => new Promise((r) => setTimeout(r, 60));
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return null;
      // The Next.js dev-tools badge exists only under `next dev`; it is not product UI.
      if (el.tagName === "NEXTJS-PORTAL") return { skip: true as const };
      if (el.dataset.qaVisited === "1") return { wrapped: true as const };
      el.dataset.qaVisited = "1";
      // A focus indicator is any visible style change between focused and unfocused: outline, ring, border,
      // background, colour or underline, on the element or on the nearest wrapper that styles :focus-within.
      const PROPS = [
        "outline-style",
        "outline-width",
        "outline-color",
        "box-shadow",
        "border-top-color",
        "border-bottom-color",
        "border-left-color",
        "border-right-color",
        "border-bottom-width",
        "background-color",
        "color",
        "text-decoration-line",
      ];
      const targets = [el, el.parentElement, el.parentElement?.parentElement].filter((x): x is HTMLElement => !!x);
      const snap = () => targets.map((t) => PROPS.map((p) => getComputedStyle(t).getPropertyValue(p)).join("|")).join("#");
      await settle();
      let focused = snap();
      el.blur();
      await settle();
      const unfocused = snap();
      el.focus({ preventScroll: true });
      await settle();
      if (focused === unfocused) {
        // Under load, React state behind data-focus-visible can commit late: sample once more before failing.
        await new Promise((r) => setTimeout(r, 300));
        focused = snap();
      }
      const outline = focused !== unfocused;
      const ring = false;
      const label =
        el.getAttribute("aria-label") ||
        el.textContent?.trim().replace(/\s+/g, " ").slice(0, 40) ||
        el.getAttribute("title") ||
        `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}`;
      return { wrapped: false as const, label, visibleFocus: outline || ring };
    });
    if (info && "skip" in info) continue;
    if (!info || info.wrapped) break;
    stops.push({ label: info.label, visibleFocus: info.visibleFocus });
  }
  await page.evaluate(() => document.querySelectorAll<HTMLElement>("[data-qa-visited]").forEach((el) => delete el.dataset.qaVisited));
  return stops;
}
