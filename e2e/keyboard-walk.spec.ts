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
  const seen: string[] = [];
  for (let i = 1; i <= max; i++) {
    await page.keyboard.press("Tab");
    const focused = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return "";
      const named = (el.getAttribute("aria-label") ?? "") + (el.textContent ?? "").trim() + ((el as HTMLInputElement).value ?? "");
      if (!named.trim() && !el.getAttribute("aria-labelledby"))
        return `~unnamed <${el.tagName.toLowerCase()}${el.getAttribute("role") ? ` role=${el.getAttribute("role")}` : ""}${el.getAttribute("tabindex") ? ` tabindex=${el.getAttribute("tabindex")}` : ""} class="${(el.className?.toString() ?? "").slice(0, 50)}"> in ${el.closest("[aria-label],[role=region]")?.getAttribute("aria-label") ?? "?"}`;
      const labelled = el.getAttribute("aria-labelledby");
      const byIds = labelled ? labelled.split(" ").map((id) => document.getElementById(id)?.textContent ?? "").join(" ") : "";
      return `${el.getAttribute("aria-label") ?? ""} ${byIds} ${el.textContent ?? ""} ${(el as HTMLInputElement).value ?? ""}`.replace(/\s+/g, " ").trim();
    });
    if (name.test(focused)) return i;
    seen.push(focused.startsWith("~unnamed") ? focused.slice(0, 160) : focused.slice(0, 30) || "(body)");
  }
  const counts = new Map<string, number>();
  for (const x of seen) counts.set(x, (counts.get(x) ?? 0) + 1);
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, n]) => `${n}× ${k}`);
  throw new Error(`could not reach ${name} with ${max} Tab presses; most visited: ${top.join(" | ")}; last: ${seen.slice(-6).join(" › ")}`);
}

test("the core demo path works with the keyboard alone", async ({ page }) => {
  needs("demoLogin", "workspace", "engine");
  requiresMutations();
  // next dev injects its dev-tools overlay into the tab order (~60 stops in a shadow root) and can hold focus: walk what
  // users get, a production build (the release gate runs QA_SERVER=prod).
  test.skip(process.env.QA_SERVER !== "prod", "keyboard walk runs on a production build (QA_SERVER=prod)");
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

  // studio → the main piece. The atelier streams in behind a loading skeleton with nothing to focus, so (like any user)
  // wait for the page itself: the piece heading, the 3D canvas, then the garment.
  const navStarted = Date.now();
  await step("Continue the piece", /Continue the piece/);
  await expect(page).toHaveURL(/\/atelier\//, { timeout: 30_000 });
  const viewport = page.getByRole("region", { name: "3D viewport" });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 60_000 });
  await expect(viewport.locator("canvas")).toBeVisible({ timeout: 60_000 });
  const interactiveAfter = Date.now() - navStarted;
  await expect(viewport.getByRole("status")).toHaveCount(0, { timeout: 60_000 });
  test.info().annotations.push({ type: "atelier after Continue", description: `interactive after ${(interactiveAfter / 1000).toFixed(1)} s, garment ready after ${((Date.now() - navStarted) / 1000).toFixed(1)} s` });

  // an edit, the basic path (UX v3): a part chip, then the Colour rail, by keyboard
  const before = await (async () => {
    const api = await apiAs(designer);
    const list = await json<VersionSummary[] | { versions: VersionSummary[] }>(await api.get(`/api/designs/${DEMO.mainPiece}/versions`));
    await api.dispose();
    return (Array.isArray(list) ? list : list.versions).length;
  })();
  // diagnose focus loss: an element that is focused and then removed from the DOM drops focus to <body>
  await page.evaluate(() => {
    const w = window as unknown as { __qaLost: string[] };
    w.__qaLost = [];
    document.addEventListener("focusout", (e) => {
      const el = e.target as HTMLElement;
      queueMicrotask(() =>
        setTimeout(() => {
          if (!el.isConnected) w.__qaLost.push(`${el.tagName.toLowerCase()} "${(el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 40)}"`);
        }, 0),
      );
    }, true);
  });
  const n = await tabTo(page, /^Body$/, 40).catch(async (err: Error) => {
    const lost = await page.evaluate(() => (window as unknown as { __qaLost: string[] }).__qaLost);
    const counts = new Map<string, number>();
    for (const x of lost) counts.set(x, (counts.get(x) ?? 0) + 1);
    throw new Error(`${err.message}\nfocused elements that were removed: ${[...counts.entries()].map(([k, c]) => `${c}× ${k}`).join(" | ") || "none"}`);
  });
  presses.push(`part chip "Body": ${n}`);
  await page.keyboard.press("Enter");
  // Tab into the Colour rail (one stop; arrows move the selection, which applies the colour)
  let toRail = 0;
  for (; toRail < 30; toRail++) {
    await page.keyboard.press("Tab");
    const inRail = await page.evaluate(() => {
      const list = document.activeElement?.closest('[role="listbox"]');
      if (!list) return false;
      const label = list.getAttribute("aria-label") ?? (list.getAttribute("aria-labelledby") ?? "").split(" ").map((id) => document.getElementById(id)?.textContent ?? "").join(" ");
      return label.trim() === "Colour";
    });
    if (inRail) break;
  }
  expect(toRail, "the Colour rail is reachable by Tab after choosing a part").toBeLessThan(30);
  presses.push(`Colour rail: ${toRail + 1}`);
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("button", { name: "Save version", exact: true }), "the arrow applied a colour (unsaved change)").toBeEnabled({ timeout: 5000 });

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
  await page.keyboard.type("Keyboard only: body colour.");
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
