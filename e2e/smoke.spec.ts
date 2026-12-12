/**
 * Foundation smoke: the app answers, declares its language, sends security headers and has a real 404.
 */
import { test, expect } from "./support/test";

test.describe("foundation", () => {
  test("home page renders with a document language and title", async ({ page }) => {
    const res = await page.goto("/");
    expect(res?.status()).toBe(200);
    await expect(page.locator("html")).toHaveAttribute("lang", /^(uz|ru|en)$/);
    await expect(page).toHaveTitle(/ATELIER 3D/);
  });

  test("security headers are set and the framework is not advertised", async ({ request }) => {
    const res = await request.get("/");
    const h = res.headers();
    expect.soft(h["x-content-type-options"]).toBe("nosniff");
    expect.soft(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect.soft(h["x-frame-options"]).toBe("SAMEORIGIN");
    expect.soft(h["permissions-policy"]).toContain("camera=()");
    expect.soft(h["x-powered-by"]).toBeUndefined();
  });

  test("unknown routes return a translated 404 page, not the framework default", async ({ page, pageErrors }) => {
    pageErrors.allow(/status of 404/); // Chrome logs the 404 document response itself
    const res = await page.goto("/qa-route-that-does-not-exist");
    expect(res?.status()).toBe(404);
    await expect(page.locator("html")).toHaveAttribute("lang", /^(uz|ru|en)$/);
    await expect(page.getByText("This page could not be found")).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("home has no horizontal overflow on a phone @mobile", async ({ page }) => {
    await page.goto("/");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, "page is wider than the viewport").toBeLessThanOrEqual(0);
  });
});
