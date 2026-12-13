/**
 * Seeded records are labelled, quietly and exactly once (AGENTS.md product rules; release checklist B3): the word "Demo"
 * once per record in its metadata line (once per detail page in the header), accessible name "Demo data", with a popover
 * explaining it. Records people create carry no marker.
 */
import type { Page } from "@playwright/test";
import type { ProjectDetail } from "../src/contracts/domain";
import { DEMO } from "../src/seed/content";
import { test, expect } from "./support/test";
import { needs } from "./support/features";
import { requiresMutations } from "./support/env";
import { apiAs, json, signInContext } from "./support/api";

const MARKER = { name: "Demo data", exact: true } as const;
const EXPLAIN = "Fictional houses, people and work created to show how ATELIER 3D works.";

/** Distinct record links in main (e.g. /briefs/<id>) and the markers beside them. */
async function recordsAndMarkers(page: Page, hrefPrefix: string) {
  return page.evaluate((prefix) => {
    const main = document.querySelector("main") ?? document.body;
    const links = [...main.querySelectorAll<HTMLAnchorElement>(`a[href^="${prefix}"]`)];
    const records = new Map<string, number>();
    for (const a of links) {
      const href = a.getAttribute("href")!.split(/[?#]/)[0];
      if (href === prefix.replace(/\/$/, "")) continue;
      // the record's container: the nearest ancestor that holds no other record's link
      let box: HTMLElement = a;
      while (box.parentElement && box.parentElement !== main) {
        const others = [...box.parentElement.querySelectorAll<HTMLAnchorElement>(`a[href^="${prefix}"]`)].some((o) => o.getAttribute("href")!.split(/[?#]/)[0] !== href);
        if (others) break;
        box = box.parentElement;
      }
      const markers = box.querySelectorAll('button[aria-label="Demo data"]').length;
      records.set(href, Math.max(records.get(href) ?? 0, markers));
    }
    return [...records.entries()];
  }, hrefPrefix);
}

test.describe("seed labels", () => {
  test.beforeEach(() => needs("landing", "brief", "house", "folio"));

  for (const [path, prefix] of [
    ["/briefs", "/briefs/"],
    ["/houses", "/houses/"],
  ] as const) {
    test(`${path}: every seeded record shows exactly one Demo marker`, async ({ page }) => {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const rows = await recordsAndMarkers(page, prefix);
      expect(rows.length, "records listed").toBeGreaterThan(0);
      // seeded records have slug ids (b-…, tola); records people create have generated ids (brf_…): no marker
      const generated = (href: string) => /\/[a-z]{3}_[0-9a-z]{16,}$/.test(href);
      const wrong = rows.filter(([href, n]) => n !== (generated(href) ? 0 : 1)).map(([href, n]) => `${href}: ${n} markers`);
      test.info().annotations.push({ type: "records", description: `${rows.length} records checked (${rows.filter(([href]) => generated(href)).length} created by people)` });
      expect(wrong).toEqual([]);
    });
  }

  for (const [name, path] of [
    ["brief", `/briefs/${DEMO.brief}`],
    ["house", "/houses/tola"],
    ["folio", `/u/${DEMO.designer.replace(/^u-/, "")}`],
  ] as const) {
    test(`${name} page: exactly one Demo marker in the header, and it explains itself`, async ({ page }) => {
      await page.goto(path);
      await page.waitForLoadState("networkidle"); // hydrated: the marker is interactive
      // read-only DOM inspection (never mutate before/while React hydrates)
      const { inHeader, index } = await page.locator("h1").first().evaluate((h1) => {
        const header = h1.closest("header, section") ?? h1.parentElement!;
        const found = [...header.querySelectorAll('button[aria-label="Demo data"]')];
        const all = [...document.querySelectorAll('button[aria-label="Demo data"]')];
        return { inHeader: found.length, index: found.length ? all.indexOf(found[0]) : -1 };
      });
      expect(inHeader, "markers in the page header").toBe(1);
      const marker = page.getByRole("button", MARKER).nth(index);
      await expect(marker).toHaveText("Demo");
      await marker.click();
      const popover = page.getByRole("dialog", MARKER);
      await expect(popover).toContainText(EXPLAIN);
      await page.keyboard.press("Escape");
      await expect(popover).toHaveCount(0);
    });
  }

  test("a project someone creates carries no Demo marker", async ({ page, context }) => {
    requiresMutations();
    const handle = DEMO.designer.replace(/^u-/, "");
    const api = await apiAs(handle);
    const project = await json<ProjectDetail>(
      await api.post("/api/projects", { data: { title: `QA real project ${Date.now().toString(36)}`, description: "Made in a test.", visibility: "private", myRoles: ["designer"] } }),
      201,
    );
    await api.dispose();
    await signInContext(context, handle);
    await page.goto(`/projects/${project.id}`);
    await expect(page.getByRole("heading", { level: 1, name: project.title })).toBeVisible();
    await expect(page.getByRole("button", MARKER)).toHaveCount(0);
  });
});
