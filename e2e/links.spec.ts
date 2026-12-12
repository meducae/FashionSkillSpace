/**
 * No dead links (brief §13: "Every visible primary interaction must work"). Every internal link on the public pages
 * must answer below 400 after redirects (a protected page may redirect to /signin; that is not dead).
 */
import { test, expect } from "./support/test";
import { isLanded, type Feature } from "./support/features";

const START_PAGES: { path: string; feature: Feature | null }[] = [
  { path: "/", feature: "landing" },
  { path: "/discover", feature: "discover" },
  { path: "/signin", feature: "auth" },
  { path: "/signup", feature: "auth" },
  { path: "/qa-missing-page", feature: "shell" },
];

test("every internal link on the public pages leads somewhere", async ({ page, request, pageErrors }) => {
  pageErrors.allow(/status of 404/); // the 404 start page itself
  const starts = START_PAGES.filter((s) => s.feature === null || isLanded(s.feature));
  const links = new Map<string, string>(); // href → first page it was seen on
  for (const start of starts) {
    await page.goto(start.path);
    await page.waitForLoadState("networkidle");
    const hrefs = await page.$$eval("a[href]", (as) => as.map((a) => a.getAttribute("href") ?? ""));
    for (const href of hrefs) {
      if (!href.startsWith("/") || href.startsWith("//") || href.startsWith("/api/")) continue;
      const clean = href.split("#")[0] || "/";
      if (!links.has(clean)) links.set(clean, start.path);
    }
  }
  expect(links.size, "no internal links found").toBeGreaterThan(0);
  const dead: string[] = [];
  for (const [href, from] of links) {
    const res = await request.get(href, { maxRedirects: 5 });
    if (res.status() >= 400) dead.push(`${href} → ${res.status()} (linked from ${from})`);
  }
  expect(dead, "dead internal links").toEqual([]);
});
