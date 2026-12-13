/**
 * Redesign audit capture (redesign brief §19 Phase 1). OWNER: atelier-qa.
 * Screenshots every page at 1440×900, 768×1024 and 390×844 (signed out and as the relevant personas) and measures
 * each page: control corner radii, uppercase/mono microcopy, font families, bordered elements, text volume.
 *
 *   npx tsx scripts/qa-audit-capture.ts [baseUrl=http://127.0.0.1:3006] [outDir=.sessions/shots/audit-v1]
 *
 * Read-only apart from demo sign-ins. Writes <outDir>/<page>__<size>.png and <outDir>/metrics.json.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium, type Browser, type BrowserContext } from "@playwright/test";
import { DEMO } from "../src/seed/content";

// Ids from atelier-product's DEMO role names (the seeded story), never literal dev keys.
const H = (userId: string) => userId.replace(/^u-/, "");
const PROJECT = `/projects/${DEMO.project}`;
const ATELIER = `${PROJECT}/atelier/${DEMO.mainPiece}`;

const BASE = (process.argv[2] ?? "http://127.0.0.1:3006").replace(/\/$/, "");
const OUT = path.resolve(process.argv[3] ?? ".sessions/shots/audit-v1");
mkdirSync(OUT, { recursive: true });

const SIZES = [
  { name: "1440", width: 1440, height: 900 },
  { name: "768", width: 768, height: 1024 },
  { name: "390", width: 390, height: 844 },
] as const;

interface Shot {
  id: string;
  path: string;
  as: string | null; // persona handle
  /** Optional action after load (open a tab, etc.). */
  prepare?: (page: import("@playwright/test").Page) => Promise<void>;
}

const SHOTS: Shot[] = [
  // signed out
  { id: "landing", path: "/", as: null },
  { id: "discover", path: "/discover", as: null },
  { id: "briefs", path: "/briefs", as: null },
  { id: "brief-detail", path: `/briefs/${DEMO.brief}`, as: null },
  { id: "houses", path: "/houses", as: null },
  { id: "house-detail", path: "/houses/tola", as: null },
  { id: "folio", path: `/u/${H(DEMO.designer)}`, as: null },
  { id: "credits", path: "/credits", as: null },
  { id: "signin", path: "/signin", as: null },
  { id: "signup", path: "/signup", as: null },
  { id: "not-found", path: "/qa-audit-missing", as: null },
  { id: "studio-signed-out", path: "/studio", as: null },
  // designer
  { id: "designer-studio", path: "/studio", as: H(DEMO.designer) },
  { id: "designer-project", path: PROJECT, as: H(DEMO.designer) },
  { id: "designer-atelier", path: ATELIER, as: H(DEMO.designer) },
  {
    id: "designer-atelier-ai",
    path: ATELIER,
    as: H(DEMO.designer),
    prepare: async (page) => {
      await page.getByRole("tab", { name: "AI" }).click({ timeout: 10_000 }).catch(() => undefined);
      await page.waitForTimeout(800);
    },
  },
  {
    id: "designer-atelier-notes",
    path: ATELIER,
    as: H(DEMO.designer),
    prepare: async (page) => {
      await page.getByRole("tab", { name: /^Notes/ }).click({ timeout: 10_000 }).catch(() => undefined);
      await page.waitForTimeout(800);
    },
  },
  { id: "designer-brief-submit", path: `/briefs/${DEMO.brief}`, as: H(DEMO.designer) },
  { id: "designer-folio-own", path: `/u/${H(DEMO.designer)}`, as: H(DEMO.designer) },
  // art director
  { id: "ad-studio", path: "/studio", as: H(DEMO.artDirector) },
  { id: "ad-review-open", path: `${PROJECT}/reviews/${DEMO.mainPieceReview}`, as: H(DEMO.artDirector) },
  { id: "ad-review-approved", path: `${PROJECT}/reviews/${DEMO.mainPieceReview}`, as: H(DEMO.artDirector) },
  // brand representative
  { id: "brand-studio", path: "/studio", as: H(DEMO.talentLead) },
  { id: "brand-brief-writer", path: "/studio/briefs/new", as: H(DEMO.talentLead) },
  { id: "brand-talent", path: "/studio/talent", as: H(DEMO.talentLead) },
  { id: "brand-brief-submissions", path: `/briefs/${DEMO.brief}`, as: H(DEMO.talentLead) },
  // internal specimen boards (dev only)
  { id: "internal-design", path: "/internal/design", as: null },
  { id: "internal-ai", path: "/internal/ai", as: null },
];

async function contextFor(browser: Browser, handle: string | null, size: (typeof SIZES)[number]): Promise<BrowserContext> {
  const ctx = await browser.newContext({
    viewport: { width: size.width, height: size.height },
    deviceScaleFactor: 1,
    locale: "en-GB",
    reducedMotion: "reduce", // capture end states, not mid-animation frames
  });
  if (handle) {
    const res = await ctx.request.post(`${BASE}/api/auth/demo`, { data: { handle }, headers: { Origin: BASE } });
    if (!res.ok()) throw new Error(`demo sign-in as ${handle} failed: ${res.status()}`);
  }
  return ctx;
}

/** Runs in the page: deterministic design measurements. */
function measure() {
  const visible = (el: Element) => {
    const r = (el as HTMLElement).getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none" && cs.opacity !== "0";
  };
  const inPortal = (el: Element) => !!el.closest("nextjs-portal");
  const ownText = (el: Element) =>
    [...el.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent ?? "").join("").replace(/\s+/g, " ").trim();

  const controls = [...document.querySelectorAll("button, [role=button], a[class*='rounded'], input:not([type=hidden]), textarea, select, [role=combobox], [role=searchbox]")].filter(
    (e) => visible(e) && !inPortal(e),
  );
  const radii: Record<string, number> = {};
  for (const c of controls) {
    const r = getComputedStyle(c).borderTopLeftRadius;
    radii[r] = (radii[r] ?? 0) + 1;
  }

  const upper: string[] = [];
  const mono: string[] = [];
  const fonts: Record<string, number> = {};
  let bordered = 0;
  let words = 0;
  for (const el of document.querySelectorAll("body *")) {
    if (!visible(el) || inPortal(el)) continue;
    const cs = getComputedStyle(el);
    const text = ownText(el);
    if (text) {
      words += text.split(" ").length;
      const family = cs.fontFamily.split(",")[0].replace(/["']/g, "").trim();
      fonts[family] = (fonts[family] ?? 0) + 1;
      if (cs.textTransform === "uppercase" && /\p{L}{2,}/u.test(text)) upper.push(text.slice(0, 80));
      if (/mono/i.test(cs.fontFamily) && /\p{L}/u.test(text)) mono.push(text.slice(0, 80));
    }
    const sides = ["Top", "Right", "Bottom", "Left"] as const;
    const hasBorder = sides.some((s) => {
      const w = parseFloat(cs.getPropertyValue(`border-${s.toLowerCase()}-width`));
      const c = cs.getPropertyValue(`border-${s.toLowerCase()}-color`);
      return w > 0 && !/rgba\(0, 0, 0, 0\)|transparent/.test(c) && cs.getPropertyValue(`border-${s.toLowerCase()}-style`) !== "none";
    });
    if (hasBorder) bordered++;
  }
  const dedupe = (xs: string[]) => [...new Set(xs)];
  return {
    title: document.title,
    controls: controls.length,
    controlRadii: radii,
    uppercase: dedupe(upper),
    mono: dedupe(mono),
    fonts,
    bordered,
    words,
    height: document.documentElement.scrollHeight,
    overflowX: document.documentElement.scrollWidth - window.innerWidth,
  };
}

async function main() {
  const browser = await chromium.launch({ channel: "chrome" });
  const metrics: Record<string, Record<string, ReturnType<typeof measure> & { status: number | null }>> = {};
  for (const size of SIZES) {
    const contexts = new Map<string | null, BrowserContext>();
    for (const shot of SHOTS) {
      if (!contexts.has(shot.as)) contexts.set(shot.as, await contextFor(browser, shot.as, size));
      const page = await contexts.get(shot.as)!.newPage();
      try {
        const res = await page.goto(`${BASE}${shot.path}`, { waitUntil: "networkidle", timeout: 90_000 });
        await page.waitForTimeout(1200);
        if (shot.prepare) await shot.prepare(page);
        await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
        const file = path.join(OUT, `${shot.id}__${size.name}.png`);
        await page.screenshot({ path: file, fullPage: true });
        // tsx (esbuild keepNames) wraps functions with a __name() helper that does not exist in the page.
        await page.evaluate("window.__name = window.__name || ((f) => f)");
        const m = await page.evaluate(measure);
        (metrics[shot.id] ??= {})[size.name] = { ...m, status: res?.status() ?? null };
        console.log(`${size.name} ${shot.id.padEnd(26)} ${res?.status()} h=${m.height} words=${m.words} upper=${m.uppercase.length} overflowX=${m.overflowX}`);
      } catch (err) {
        console.log(`${size.name} ${shot.id} FAILED: ${(err as Error).message.split("\n")[0]}`);
      } finally {
        await page.close();
      }
    }
    for (const c of contexts.values()) await c.close();
  }
  await browser.close();
  writeFileSync(path.join(OUT, "metrics.json"), JSON.stringify(metrics, null, 2));
  console.log(`→ ${OUT}`);
}

void main();
