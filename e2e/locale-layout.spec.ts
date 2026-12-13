/**
 * Russian and Uzbek on phones (release checklist B16; QA-042). Longer words and labels must not push any page sideways
 * at 360 and 390 px, signed out or in, and no English UI chrome may remain once the locale is switched.
 */
import { DEMO } from "../src/seed/content";
import { test, expect } from "./support/test";
import { needs } from "./support/features";
import { BASE_URL } from "./support/env";
import { signInContext } from "./support/api";

const h = (id: string) => id.replace(/^u-/, "");
const PAGES = [
  { path: "/", as: null },
  { path: "/discover", as: null },
  { path: "/briefs", as: null },
  { path: `/briefs/${DEMO.brief}`, as: null },
  { path: "/houses", as: null },
  { path: `/u/${h(DEMO.designer)}`, as: null },
  { path: "/credits", as: null },
  { path: "/signin", as: null },
  { path: "/signup", as: null },
  { path: "/studio", as: h(DEMO.designer) },
  { path: `/projects/${DEMO.project}`, as: h(DEMO.designer) },
  { path: "/studio", as: h(DEMO.talentLead) },
  { path: "/studio/talent", as: h(DEMO.talentLead) },
  { path: "/studio/briefs/new", as: h(DEMO.talentLead) },
] as const;
// English UI words that must not survive in ru/uz chrome (user content may legitimately be English).
const EN_UI = /\b(Sign in|Sign out|Save version|Discover|Briefs|Houses|Submit|Cancel|Search|Loading|Shortlist|Invite|Publish)\b/;

for (const locale of ["ru", "uz"] as const) {
  for (const width of [360, 390]) {
    test(`${locale} at ${width}px: no page scrolls sideways, no English UI left`, async ({ browser }) => {
      needs("landing", "demoLogin");
      const problems: string[] = [];
      for (const p of PAGES) {
        const context = await browser.newContext({ viewport: { width, height: 800 }, baseURL: BASE_URL, reducedMotion: "reduce" });
        await context.addCookies([{ name: "ATELIER_LOCALE", value: locale, url: BASE_URL }]);
        if (p.as) await signInContext(context, p.as);
        const page = await context.newPage();
        await page.goto(p.path);
        await page.waitForLoadState("networkidle");
        const r = await page.evaluate((src) => {
          const re = new RegExp(src);
          const chrome = [...document.querySelectorAll<HTMLElement>("button, nav a, label, [role=tab], h1, h2")]
            .map((e) => `${e.getAttribute("aria-label") ?? ""} ${e.innerText ?? ""}`)
            .filter((t) => re.test(t))
            .map((t) => t.trim().slice(0, 40));
          return { overflow: document.documentElement.scrollWidth - innerWidth, english: [...new Set(chrome)].slice(0, 3) };
        }, EN_UI.source);
        if (r.overflow > 0) problems.push(`${p.path}${p.as ? ` (as ${p.as})` : ""} scrolls sideways by ${r.overflow}px`);
        if (r.english.length) problems.push(`${p.path}${p.as ? ` (as ${p.as})` : ""} English UI: ${r.english.join(" | ")}`);
        await context.close();
      }
      expect(problems).toEqual([]);
    });
  }
}
