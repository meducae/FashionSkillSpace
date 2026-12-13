/**
 * prefers-reduced-motion (AGENTS.md product rules; release checklist B17). With reduced motion the pages must be still once
 * loaded: no running CSS/Web Animations, no scroll-linked or entrance motion after a scroll, and the landing's 3D garment
 * does not turn on its own. A no-preference run of the same measurement is recorded as an annotation, so the check is not
 * vacuous, but it is not asserted because animation timing is the owners' call.
 */
import type { Page } from "@playwright/test";
import sharp from "sharp";
import { DEMO } from "../src/seed/content";
import { test, expect } from "./support/test";
import { needs } from "./support/features";
import { signInContext } from "./support/api";

/** Share of pixels that differ clearly between two screenshots, in percent. */
async function changed(a: Buffer, b: Buffer): Promise<number> {
  const [x, y] = await Promise.all([sharp(a).raw().toBuffer(), sharp(b).raw().toBuffer()]);
  let n = 0;
  for (let i = 0; i < x.length; i += 4) if (Math.abs(x[i] - y[i]) + Math.abs(x[i + 1] - y[i + 1]) + Math.abs(x[i + 2] - y[i + 2]) > 30) n++;
  return (n / (x.length / 4)) * 100;
}

async function settledMotion(page: Page) {
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1500);
  const running = await page.evaluate(() =>
    document
      .getAnimations()
      .filter((a) => a.playState === "running")
      .map((a) => (a as CSSAnimation).animationName || (a as CSSTransition).transitionProperty || "web-animation"),
  );
  const still = await changed(await page.screenshot(), await (page.waitForTimeout(700).then(() => page.screenshot())));
  await page.mouse.wheel(0, 900);
  await page.waitForTimeout(1200);
  const afterScroll = await changed(await page.screenshot(), await (page.waitForTimeout(700).then(() => page.screenshot())));
  return { running, still, afterScroll };
}

const PAGES = [
  { name: "landing", path: "/", as: null },
  { name: "discover", path: "/discover", as: null },
  { name: "folio", path: `/u/${DEMO.designer.replace(/^u-/, "")}`, as: null },
  { name: "studio", path: "/studio", as: DEMO.designer.replace(/^u-/, "") },
] as const;

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  for (const p of PAGES) {
    test(`${p.name} is still once loaded and after scrolling`, async ({ page, context, browser }) => {
      needs("landing");
      if (p.as) await signInContext(context, p.as);
      await page.goto(p.path);
      const reduced = await settledMotion(page);

      // the same measurement without the preference, for the record
      const free = await browser.newContext({ viewport: page.viewportSize()!, reducedMotion: "no-preference", baseURL: test.info().project.use.baseURL });
      if (p.as) await signInContext(free, p.as);
      const fp = await free.newPage();
      await fp.goto(p.path);
      const moving = await settledMotion(fp);
      await free.close();
      test.info().annotations.push({
        type: "motion",
        description: `reduce: running ${reduced.running.length}, change ${reduced.still.toFixed(2)}% / after scroll ${reduced.afterScroll.toFixed(2)}% · no-preference: after scroll ${moving.afterScroll.toFixed(2)}%`,
      });

      expect(reduced.running, "no running animations").toEqual([]);
      expect(reduced.still, "nothing moves once loaded").toBeLessThan(0.1);
      expect(reduced.afterScroll, "no entrance or scroll-linked motion").toBeLessThan(0.1);
    });
  }

  test("the landing's 3D garment does not turn on its own", async ({ page }) => {
    needs("engine");
    await page.goto("/");
    // The band mounts on the client once WebGL2 is confirmed and its version has loaded.
    const mounted = await page.locator("#garment-title").waitFor({ state: "attached", timeout: 30_000 }).then(() => true, () => false);
    test.skip(!mounted, "the 3D band is not on the landing");
    await page.locator("#garment-title").scrollIntoViewIfNeeded();
    const section = page.locator("section", { has: page.locator("#garment-title") });
    const canvas = section.locator("canvas").first();
    await expect(canvas).toBeVisible({ timeout: 60_000 });
    await expect(section.getByRole("status")).toHaveCount(0, { timeout: 60_000 });
    await page.waitForTimeout(1500);
    const a = await canvas.screenshot();
    await page.waitForTimeout(1500);
    const b = await canvas.screenshot();
    const delta = await changed(a, b);
    test.info().annotations.push({ type: "3D band change over 1.5 s", description: `${delta.toFixed(2)}%` });
    expect(delta, "the garment stays put").toBeLessThan(0.1);
  });
});
