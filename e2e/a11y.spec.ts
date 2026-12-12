/**
 * Accessibility of every page: axe (no serious/critical WCAG 2.2 A/AA violations), on desktop and phone,
 * plus keyboard reachability with a visible focus indicator. Routes are gated by docs: e2e/support/features.ts.
 */
import { test, expect } from "./support/test";
import { expectAccessible, tabThrough } from "./support/a11y";
import { isLanded, needs, type Feature } from "./support/features";

interface Route {
  name: string;
  path: string;
  feature: Feature | null;
  /** Public pages must also be excellent on phones. */
  mobile: boolean;
  /** HTTP status the page is expected to answer with. */
  status?: number;
}

const PUBLIC_ROUTES: Route[] = [
  { name: "landing", path: "/", feature: null, mobile: true },
  { name: "not found", path: "/qa-missing-page", feature: "shell", mobile: true, status: 404 },
  { name: "sign in", path: "/signin", feature: "auth", mobile: true },
  { name: "sign up", path: "/signup", feature: "auth", mobile: true },
  { name: "discover", path: "/discover", feature: "discover", mobile: true },
  { name: "credits", path: "/credits", feature: "credits", mobile: true },
];

for (const route of PUBLIC_ROUTES) {
  test.describe(`a11y · ${route.name} (${route.path})`, () => {
    test.beforeEach(({ pageErrors }) => {
      if (route.feature) needs(route.feature);
      if (route.status === 404) pageErrors.allow(/status of 404/);
    });

    test("no serious or critical axe violations", async ({ page }, testInfo) => {
      const res = await page.goto(route.path);
      expect(res?.status()).toBe(route.status ?? 200);
      await page.waitForLoadState("networkidle");
      await expectAccessible(page, testInfo);
    });

    if (route.mobile) {
      test("no serious or critical axe violations on a phone @mobile", async ({ page }, testInfo) => {
        await page.goto(route.path);
        await page.waitForLoadState("networkidle");
        await expectAccessible(page, testInfo);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, "page is wider than the phone viewport").toBeLessThanOrEqual(0);
      });
    }

    test("every keyboard stop shows a visible focus indicator", async ({ page }) => {
      test.skip(!isLanded("shell") && route.path === "/", "the landing has no interactive controls until the shell lands");
      await page.goto(route.path);
      await page.waitForLoadState("networkidle");
      const stops = await tabThrough(page);
      expect(stops.length, "no element received keyboard focus").toBeGreaterThan(0);
      expect(stops.filter((s) => !s.visibleFocus).map((s) => s.label), "focus without a visible indicator").toEqual([]);
    });
  });
}

test.describe("skip link", () => {
  test.beforeEach(() => needs("shell"));
  test("the first Tab stop skips to the main content", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("Tab");
    const first = page.locator(":focus");
    await expect(first).toHaveAttribute("href", /^#/);
    const target = (await first.getAttribute("href"))!.slice(1);
    await page.keyboard.press("Enter");
    await expect(page.locator(`[id="${target}"]`)).toBeAttached();
  });
});
