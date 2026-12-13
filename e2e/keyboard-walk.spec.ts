/**
 * Keyboard-only walk of the demo's core path (release checklist B6): no mouse from the landing page to a saved, attributed
 * version. Every control is reached with Tab (or a documented shortcut) and activated with Enter/Space/arrows. A control
 * that cannot be reached within a bounded number of Tab presses fails the walk, with its name.
 * Writes a version: QA server only.
 */
import type { Page } from "@playwright/test";
import type { VersionSummary } from "../src/contracts/domain";
import { DEMO } from "../src/seed/content";
import { test, expect } from "./support/test";
import { needs } from "./support/features";
import { requiresMutations } from "./support/env";
import { apiAs, json } from "./support/api";

const designer = DEMO.designer.replace(/^u-/, "");

/** Press Tab until the focused element's accessible name matches; returns the number of presses. */
async function tabTo(page: Page, name: RegExp, max = 80): Promise<number> {
  for (let i = 1; i <= max; i++) {
    await page.keyboard.press("Tab");
    const focused = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return "";
      const labelled = el.getAttribute("aria-labelledby");
      const byIds = labelled ? labelled.split(" ").map((id) => document.getElementById(id)?.textContent ?? "").join(" ") : "";
      return `${el.getAttribute("aria-label") ?? ""} ${byIds} ${el.textContent ?? ""} ${(el as HTMLInputElement).value ?? ""}`.replace(/\s+/g, " ").trim();
    });
    if (name.test(focused)) return i;
  }
  throw new Error(`could not reach ${name} with ${max} Tab presses`);
}

test("the core demo path works with the keyboard alone", async ({ page }) => {
  needs("demoLogin", "workspace", "engine");
  requiresMutations();
  const presses: string[] = [];
  const step = async (label: string, name: RegExp, key: "Enter" | "Space" = "Enter") => {
    const n = await tabTo(page, name);
    presses.push(`${label}: ${n}`);
    await page.keyboard.press(key);
  };

  // landing → sign in
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await step("Sign in", /^Sign in$/);
  await expect(page).toHaveURL(/\/signin/);
  await page.waitForLoadState("networkidle");

  // demo persona card
  await step("Enter as designer", /Enter as Nilufar/);
  await expect(page).toHaveURL(/\/studio/, { timeout: 30_000 });
  await page.waitForLoadState("networkidle");

  // studio → the main piece
  await step("Continue the piece", /Continue the piece/);
  await expect(page).toHaveURL(/\/atelier\//, { timeout: 30_000 });
  const viewport = page.getByRole("region", { name: "3D viewport" });
  await expect(viewport.getByRole("status")).toHaveCount(0, { timeout: 60_000 });

  // an edit: the exposure slider, by keyboard
  const before = await (async () => {
    const api = await apiAs(designer);
    const list = await json<VersionSummary[] | { versions: VersionSummary[] }>(await api.get(`/api/designs/${DEMO.mainPiece}/versions`));
    await api.dispose();
    return (Array.isArray(list) ? list : list.versions).length;
  })();
  const n = await tabTo(page, /Exposure/, 120);
  presses.push(`Exposure: ${n}`);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");

  // save with the documented shortcut, fill the note, confirm with the keyboard
  // the app picks ⌘ or Ctrl from the platform the browser reports (the desktop project emulates Windows Chrome)
  const mac = await page.evaluate(() => {
    const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
    return /mac|iphone|ipad|ipod/i.test(nav.userAgentData?.platform ?? navigator.platform ?? "");
  });
  await page.keyboard.press(mac ? "Meta+s" : "Control+s");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel("Design note")).toBeFocused().catch(async () => {
    await tabTo(page, /Design note/, 20);
  });
  await page.keyboard.type("Keyboard only: brighter exposure.");
  const toSave = await tabTo(page, /^Save V\d+$/, 30);
  presses.push(`Save V…: ${toSave}`);
  await page.keyboard.press("Enter");
  await expect(dialog).toBeHidden({ timeout: 60_000 });

  const api = await apiAs(designer);
  const list = await json<VersionSummary[] | { versions: VersionSummary[] }>(await api.get(`/api/designs/${DEMO.mainPiece}/versions`));
  await api.dispose();
  const versions = Array.isArray(list) ? list : list.versions;
  expect(versions.length, "a version was saved without the mouse").toBe(before + 1);
  test.info().annotations.push({ type: "Tab presses to each control", description: presses.join(" · ") });
});
