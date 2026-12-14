/**
 * Accessibility of every page: axe (no serious/critical WCAG 2.2 A/AA violations), on desktop and phone,
 * plus keyboard reachability with a visible focus indicator. Routes are gated by docs: e2e/support/features.ts.
 */
import { test, expect } from "./support/test";

const IS_PROD = process.env.QA_SERVER === "prod";
import { expectAccessible, tabThrough } from "./support/a11y";
import { needs, type Feature } from "./support/features";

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
  { name: "landing", path: "/", feature: "landing", mobile: true },
  { name: "not found", path: "/qa-missing-page", feature: "shell", mobile: true, status: 404 },
  { name: "sign in", path: "/signin", feature: "auth", mobile: true },
  { name: "sign up", path: "/signup", feature: "auth", mobile: true },
  { name: "discover", path: "/discover", feature: "discover", mobile: true },
  { name: "credits", path: "/credits", feature: "credits", mobile: true },
  // UX v3 (D-022): the garment builder is a public entry point (styling works signed out; saving asks to sign in).
  { name: "garment builder", path: "/create", feature: "create", mobile: true },
  { name: "garment builder (hand-off)", path: "/create?garment=shirt-classic&fabric=linen&colour=a5533b", feature: "create", mobile: true },
  // Dev-only style guide: gates every src/ui primitive (states, overlays, inputs) in one page.
  { name: "design kit", path: "/internal/design", feature: "designKit", mobile: false },
];

for (const route of PUBLIC_ROUTES) {
  test.describe(`a11y · ${route.name} (${route.path})`, () => {
    test.beforeEach(({ pageErrors }) => {
      if (route.feature) needs(route.feature);
      test.skip(IS_PROD && route.path.startsWith("/internal/"), "internal boards are dev-only: 404 in production (checked in smoke)");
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
      await page.goto(route.path);
      await page.waitForLoadState("networkidle");
      const stops = await tabThrough(page);
      expect(stops.length, "no element received keyboard focus").toBeGreaterThan(0);
      expect(stops.filter((s) => !s.visibleFocus).map((s) => s.label), "focus without a visible indicator").toEqual([]);
    });
  });
}

test.describe("skip link", () => {
  test.beforeEach(() => needs("shell", "discover"));
  test("the first Tab stop skips to the main content", async ({ page }) => {
    await page.goto("/discover");
    await page.keyboard.press("Tab");
    const first = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      return { tag: el?.tagName ?? null, href: el?.getAttribute("href") ?? null };
    });
    expect(first.tag, "the first Tab stop must be the skip link (found the dev overlay or nothing)").toBe("A");
    expect(first.href).toMatch(/^#./);
    await page.keyboard.press("Enter");
    await expect(page.locator(`[id="${first.href!.slice(1)}"]`)).toBeAttached();
  });
});
