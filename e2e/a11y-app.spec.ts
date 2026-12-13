/**
 * Accessibility of the signed-in and dynamic pages: studio, brief writer, talent, brief, house, Folio, project,
 * review, and the AI specimen board. URLs are resolved from live links and the API (no hard-coded seed ids).
 * Gate: no serious/critical axe violations (desktop; public detail pages also on a phone) and a visible focus
 * indicator on every keyboard stop.
 */
import type { Page } from "@playwright/test";
import type { ReviewDTO } from "../src/contracts/domain";
import { test, expect } from "./support/test";
import { expectAccessible, tabThrough } from "./support/a11y";
import { needs, type Feature } from "./support/features";
import { apiAs, findProject, json, listPersonas, newApi, signInContext, type Persona } from "./support/api";

interface AppRoute {
  name: string;
  feature: Feature;
  /** Persona chooser; null = anonymous. */
  as: ((p: Persona[]) => Persona | undefined) | null;
  /** Resolves the URL (may read links on a listing page or the API). */
  url: (page: Page) => Promise<string | null>;
  mobile?: boolean;
}

const designer = (ps: Persona[]) => ps.find((p) => p.user.primaryRole === "designer" && p.brand === null);
const brandRep = (ps: Persona[]) => ps.find((p) => p.user.primaryRole === "brand_rep" && p.brand !== null);

async function firstLink(page: Page, listing: string, prefix: string): Promise<string | null> {
  await page.goto(listing);
  const href = await page.locator(`a[href^="${prefix}"]`).first().getAttribute("href").catch(() => null);
  return href && href !== prefix ? href : null;
}

const ROUTES: AppRoute[] = [
  { name: "brief", feature: "brief", as: null, mobile: true, url: (p) => firstLink(p, "/briefs", "/briefs/") },
  { name: "house", feature: "house", as: null, mobile: true, url: (p) => firstLink(p, "/houses", "/houses/") },
  {
    name: "folio",
    feature: "folio",
    as: null,
    mobile: true,
    url: async () => {
      const api = await newApi();
      const d = designer(await listPersonas(api));
      await api.dispose();
      return d ? `/u/${d.user.handle}` : null;
    },
  },
  { name: "studio (designer)", feature: "studio", as: designer, url: async () => "/studio" },
  { name: "studio (house)", feature: "studio", as: brandRep, url: async () => "/studio" },
  { name: "brief writer", feature: "studio", as: brandRep, url: async () => "/studio/briefs/new" },
  { name: "talent", feature: "studio", as: brandRep, url: async () => "/studio/talent" },
  {
    name: "project page",
    feature: "projectPage",
    as: designer,
    url: async () => `/projects/${(await findProject("brief")).project.id}`,
  },
  {
    name: "review page",
    feature: "review",
    as: designer,
    url: async () => {
      const fx = await findProject("brief");
      const api = await apiAs(fx.member.user.handle);
      const reviews = await json<ReviewDTO[]>(await api.get(`/api/designs/${fx.design.id}/reviews`));
      await api.dispose();
      return reviews[0] ? `/projects/${fx.project.id}/reviews/${reviews[0].id}` : null;
    },
  },
  { name: "AI specimen board", feature: "ai", as: null, url: async () => "/internal/ai" },
];

for (const route of ROUTES) {
  test.describe(`a11y · ${route.name}`, () => {
    test.beforeEach(() => needs("demoLogin", route.feature));

    const open = async (page: Page, context: import("@playwright/test").BrowserContext) => {
      if (route.as) {
        const api = await newApi();
        const persona = route.as(await listPersonas(api));
        await api.dispose();
        test.skip(!persona, `no demo persona for ${route.name}`);
        await signInContext(context, persona!.user.handle);
      }
      const url = await route.url(page);
      test.skip(!url, `nothing in the seed to open for ${route.name}`);
      test.skip(process.env.QA_SERVER === "prod" && url!.startsWith("/internal/"), "internal boards are dev-only: 404 in production (checked in smoke)");
      const res = await page.goto(url!);
      expect(res?.status(), `${route.name} ${url}`).toBe(200);
      await page.waitForLoadState("networkidle");
    };

    test("no serious or critical axe violations", async ({ page, context }, testInfo) => {
      await open(page, context);
      await expectAccessible(page, testInfo);
    });

    test("every keyboard stop shows a visible focus indicator", async ({ page, context }) => {
      await open(page, context);
      const stops = await tabThrough(page);
      expect(stops.length, "no element received keyboard focus").toBeGreaterThan(0);
      expect(stops.filter((s) => !s.visibleFocus).map((s) => s.label), "focus without a visible indicator").toEqual([]);
    });

    if (route.mobile) {
      test("no serious or critical axe violations on a phone @mobile", async ({ page, context }, testInfo) => {
        await open(page, context);
        await expectAccessible(page, testInfo);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, "page is wider than the phone viewport").toBeLessThanOrEqual(0);
      });
    }
  });
}
