/**
 * UX v3 responsive audit (ux brief §13–§14; docs/sessions/ux-v3.md, QA row). Every primary route at 320 / 375 / 390 /
 * 430 (portrait + landscape, phone emulation), 768 and 1024 (tablet, both orientations), 1440 and 1920. Per page:
 * horizontal overflow, controls covered by another element at their centre (top and bottom of the page), targets below
 * 24 px (WCAG 2.2 AA 2.5.8) and below 44 px (the brief's touch guideline, touch viewports), text below 12 px, clipped
 * text, load time. One screenshot per page and viewport.
 *
 * On demand (it is a measurement, not a gate):
 *   QA_AUDIT=1 QA_SERVER=prod QA_SHOTS_DIR=.sessions/shots/ux-v3-after npx playwright test e2e/responsive.spec.ts
 * Results: <QA_SHOTS_DIR>/responsive.jsonl (one line per page × viewport) and summary.md.
 */
import { appendFileSync, mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { devices, type Page } from "@playwright/test";
import { DEMO } from "../src/seed/content";
import { test } from "./support/test";
import { BASE_URL, ORIGIN_HEADERS } from "./support/env";

const OUT = path.resolve(process.env.QA_SHOTS_DIR ?? ".sessions/shots/ux-v3");
const h = (id: string) => id.replace(/^u-/, "");

type Kind = "phone" | "tablet" | "desktop";
export const VIEWPORTS: { name: string; width: number; height: number; kind: Kind }[] = [
  { name: "320-portrait", width: 320, height: 568, kind: "phone" },
  { name: "320-landscape", width: 568, height: 320, kind: "phone" },
  { name: "375-portrait", width: 375, height: 667, kind: "phone" },
  { name: "375-landscape", width: 667, height: 375, kind: "phone" },
  { name: "390-portrait", width: 390, height: 844, kind: "phone" },
  { name: "390-landscape", width: 844, height: 390, kind: "phone" },
  { name: "430-portrait", width: 430, height: 932, kind: "phone" },
  { name: "430-landscape", width: 932, height: 430, kind: "phone" },
  { name: "768-portrait", width: 768, height: 1024, kind: "tablet" },
  { name: "768-landscape", width: 1024, height: 768, kind: "tablet" },
  { name: "1024-portrait", width: 1024, height: 1366, kind: "tablet" },
  { name: "1024-landscape", width: 1366, height: 1024, kind: "tablet" },
  { name: "1440", width: 1440, height: 900, kind: "desktop" },
  { name: "1920", width: 1920, height: 1080, kind: "desktop" },
];

export const ROUTES: { id: string; path: string; as: string | null }[] = [
  { id: "landing", path: "/", as: null },
  { id: "discover", path: "/discover", as: null },
  { id: "briefs", path: "/briefs", as: null },
  { id: "brief", path: `/briefs/${DEMO.brief}`, as: null },
  { id: "house", path: "/houses/tola", as: null },
  { id: "folio", path: `/u/${h(DEMO.designer)}`, as: null },
  { id: "signin", path: "/signin", as: null },
  { id: "create", path: "/create", as: null },
  { id: "studio", path: "/studio", as: h(DEMO.designer) },
  { id: "project", path: `/projects/${DEMO.project}`, as: h(DEMO.designer) },
  { id: "atelier", path: `/projects/${DEMO.project}/atelier/${DEMO.mainPiece}`, as: h(DEMO.designer) },
  { id: "create-signed-in", path: "/create", as: h(DEMO.designer) },
  { id: "review", path: `/projects/${DEMO.project}/reviews/${DEMO.mainPieceReview}`, as: h(DEMO.artDirector) },
  { id: "talent", path: "/studio/talent", as: h(DEMO.talentLead) },
  { id: "brief-writer", path: "/studio/briefs/new", as: h(DEMO.talentLead) },
];

type Measure = {
  overflowX: number;
  covered: string[];
  under24: string[];
  under44: number;
  tinyText: string[];
  clipped: string[];
  controls: number;
  docHeight: number;
};

/** Runs in the page. Plain JS only (no helpers from the outer scope). */
function measure(touch: boolean): Measure {
  const W = innerWidth;
  const H = innerHeight;
  const label = (el: Element) => `${el.tagName.toLowerCase()} "${((el.getAttribute("aria-label") || el.textContent || "") as string).trim().replace(/\s+/g, " ").slice(0, 32)}"`;
  const visible = (el: Element) => {
    // the browser's own test also covers closed <details>, content-visibility and visibility:hidden ancestors
    const cv = (el as Element & { checkVisibility?: (o: object) => boolean }).checkVisibility;
    if (cv && !cv.call(el, { checkOpacity: true, checkVisibilityCSS: true, contentVisibilityAuto: true })) return false;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none" && Number(cs.opacity) > 0.05 && !el.closest("nextjs-portal, [aria-hidden=true], [inert]");
  };
  // visually hidden: tiny, or clipped away by itself or a near ancestor (React Aria's hidden inputs and selects)
  const srOnly = (el: Element) => {
    let n: Element | null = el;
    for (let depth = 0; n && depth < 4; depth++, n = n.parentElement) {
      const r = n.getBoundingClientRect();
      const cs = getComputedStyle(n);
      if ((r.width <= 2 && r.height <= 2) || cs.clip === "rect(0px, 0px, 0px, 0px)" || cs.clipPath === "inset(50%)" || cs.opacity === "0") return true;
    }
    return false;
  };
  const fixedAncestor = (el: Element | null): Element | null => {
    for (let n = el; n && n !== document.body; n = n.parentElement) {
      const pos = getComputedStyle(n).position;
      if (pos === "fixed" || pos === "sticky") return n;
    }
    return null;
  };
  const SEL = "a[href], button, input:not([type=hidden]), select, textarea, [role=button], [role=tab], [role=radio], [role=checkbox], [role=switch], [role=menuitem], [role=slider], [role=option]";
  const controls = [...document.querySelectorAll(SEL)].filter((el) => visible(el) && !srOnly(el) && !(el as HTMLButtonElement).disabled);

  // covered: a control inside the viewport whose centre point belongs to another element
  const covered: string[] = [];
  const checkCovered = () => {
    for (const el of controls) {
      const r = el.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const hit = document.elementFromPoint(x, y);
      if (!hit || hit === el || el.contains(hit) || hit.contains(el)) continue;
      // labels wrapping the control, and the control's own visual parts, are fine
      if (hit.closest("label")?.contains(el) || el.closest("label")?.contains(hit)) continue;
      // A fixed or sticky bar over content is only a defect when scrolling cannot reveal the control: a top bar at the
      // very top of the page, a bottom bar at the very bottom. Mid-page, content passes under bars by design.
      const bar = fixedAncestor(hit);
      if (bar && !fixedAncestor(el)) {
        const br = bar.getBoundingClientRect();
        const atTop = scrollY <= 1;
        const atBottom = scrollY + H >= document.documentElement.scrollHeight - 2;
        if (br.top < H / 3 && !atTop) continue;
        if (br.bottom > (2 * H) / 3 && !atBottom) continue;
      }
      // clipped away by a parent (a collapsed panel, a scroller's hidden part): not on screen, not "covered"
      let clippedByParent = false;
      for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) {
        const cs = getComputedStyle(n);
        if (cs.overflowX === "visible" && cs.overflowY === "visible") continue;
        const pr = n.getBoundingClientRect();
        if (x < pr.left || x > pr.right || y < pr.top || y > pr.bottom) clippedByParent = true;
        // a sticky element inside the same scroller (e.g. a timeline's label column) that the control slid under
        if (bar && n.contains(bar) && (cs.overflowX === "auto" || cs.overflowX === "scroll")) clippedByParent = true;
        if (clippedByParent) break;
      }
      if (clippedByParent) continue;
      const tag = label(el);
      if (!covered.includes(tag)) covered.push(`${tag} under ${label(hit)}`);
    }
  };
  checkCovered();

  // WCAG 2.2 2.5.8: a target under 24×24 still passes if a 24 px circle on its centre reaches no other target
  // (approximated: no other target centre within 24 px). Inline links in running text are exempt.
  const under24: string[] = [];
  let under44 = 0;
  const centres = controls.map((el) => {
    const r = el.getBoundingClientRect();
    return { el, x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height };
  });
  for (const c of centres) {
    const cs = getComputedStyle(c.el);
    if (c.el.tagName === "A" && cs.display === "inline") continue;
    if (c.w < 24 || c.h < 24) {
      const crowded = centres.some((o) => o !== c && !o.el.contains(c.el) && !c.el.contains(o.el) && Math.hypot(o.x - c.x, o.y - c.y) < 24);
      if (crowded) under24.push(`${label(c.el)} ${Math.round(c.w)}×${Math.round(c.h)}`);
    }
    if (touch && (c.w < 44 || c.h < 44)) under44++;
  }

  const tinyText: string[] = [];
  const clipped: string[] = [];
  for (const el of document.querySelectorAll("body *")) {
    if (!visible(el) || srOnly(el)) continue;
    const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? "").trim().length > 1);
    if (!hasText) continue;
    const cs = getComputedStyle(el);
    if (parseFloat(cs.fontSize) < 12) tinyText.push(`${label(el)} ${cs.fontSize}`);
    const he = el as HTMLElement;
    const hides = cs.overflowX === "hidden" || cs.overflowX === "clip" || cs.overflow === "hidden";
    if (hides && he.scrollWidth > he.clientWidth + 1 && cs.textOverflow !== "ellipsis" && !/line-clamp/.test(cs.cssText) && cs.webkitLineClamp === "none") clipped.push(label(el));
  }
  return { overflowX: document.documentElement.scrollWidth - W, covered, under24, under44, tinyText, clipped, controls: controls.length, docHeight: document.documentElement.scrollHeight };
}

test.describe("UX v3 responsive audit", () => {
  test.skip(!process.env.QA_AUDIT, "on demand: QA_AUDIT=1");
  test.describe.configure({ timeout: 1_800_000 });

  test.beforeAll(() => {
    mkdirSync(OUT, { recursive: true });
    writeFileSync(path.join(OUT, "responsive.jsonl"), "");
  });

  for (const vp of VIEWPORTS) {
    test(`${vp.name} (${vp.width}×${vp.height}, ${vp.kind})`, async ({ browser, pageErrors }) => {
      pageErrors.allow(/.*/); // a measurement: console noise is recorded by other specs, not here
      const touch = vp.kind !== "desktop";
      const ua = vp.kind === "phone" ? devices["iPhone 13"].userAgent : vp.kind === "tablet" ? devices["iPad Pro 11"].userAgent : undefined;
      for (const r of ROUTES) {
        const context = await browser.newContext({
          baseURL: BASE_URL,
          viewport: { width: vp.width, height: vp.height },
          isMobile: touch,
          hasTouch: touch,
          deviceScaleFactor: vp.kind === "phone" ? 2 : 1,
          ...(ua ? { userAgent: ua } : {}),
          locale: "en-GB",
          reducedMotion: "reduce",
        });
        if (r.as) {
          const res = await context.request.post(`${BASE_URL}/api/auth/demo`, { data: { handle: r.as }, headers: ORIGIN_HEADERS });
          if (!res.ok()) throw new Error(`demo sign-in ${r.as}: ${res.status()}`);
        }
        const page: Page = await context.newPage();
        const started = Date.now();
        const resp = await page.goto(r.path, { waitUntil: "load" }).catch(() => null);
        await page.waitForLoadState("networkidle").catch(() => {});
        const loadMs = Date.now() - started;
        await page.waitForTimeout(400);
        const top = await page.evaluate(measure, touch);
        await page.screenshot({ path: path.join(OUT, `${r.id}__${vp.name}.png`), scale: "css" });
        // bottom of the page: covered controls there (bars, sheets, sticky footers)
        await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
        await page.waitForTimeout(300);
        const bottom = await page.evaluate(measure, touch);
        const row = {
          route: r.id,
          viewport: vp.name,
          kind: vp.kind,
          status: resp?.status() ?? 0,
          finalPath: new URL(page.url()).pathname,
          loadMs,
          overflowX: Math.max(top.overflowX, bottom.overflowX),
          covered: [...new Set([...top.covered, ...bottom.covered])],
          under24: top.under24,
          under44: top.under44,
          tinyText: top.tinyText.slice(0, 8),
          tinyTextCount: top.tinyText.length,
          clipped: top.clipped.slice(0, 8),
          clippedCount: top.clipped.length,
          controls: top.controls,
          docHeight: top.docHeight,
        };
        appendFileSync(path.join(OUT, "responsive.jsonl"), JSON.stringify(row) + "\n");
        await context.close();
      }
    });
  }

  test.afterAll(() => {
    const file = path.join(OUT, "responsive.jsonl");
    if (!existsSync(file)) return;
    const rows = readFileSync(file, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l) as Record<string, unknown> & { route: string; viewport: string; kind: string; status: number; overflowX: number; covered: string[]; under24: string[]; under44: number; tinyTextCount: number; clippedCount: number; loadMs: number; finalPath: string });
    const sum = (f: (r: (typeof rows)[number]) => number) => rows.reduce((n, r) => n + f(r), 0);
    const lines = [
      `# UX v3 responsive audit: ${BASE_URL}`,
      "",
      `${rows.length} page × viewport measurements (${new Set(rows.map((r) => r.route)).size} routes × ${new Set(rows.map((r) => r.viewport)).size} viewports).`,
      "",
      "| Metric | Total |",
      "|---|---|",
      `| pages with horizontal overflow | ${rows.filter((r) => r.overflowX > 0).length} |`,
      `| covered controls (centre under a bottom bar, panel or other element; not a top bar) | ${sum((r) => r.covered.length)} |`,
      `| targets under 24 px that fail the spacing test (WCAG 2.5.8) | ${sum((r) => r.under24.length)} |`,
      `| touch targets under 44 px (phones + tablets) | ${sum((r) => r.under44)} |`,
      `| text elements under 12 px | ${sum((r) => r.tinyTextCount)} |`,
      `| clipped text elements | ${sum((r) => r.clippedCount)} |`,
      `| routes that 404 or redirect elsewhere | ${[...new Set(rows.filter((r) => r.status >= 400).map((r) => `${r.route} (${r.status})`))].join(", ") || "none"} |`,
      "",
      "| Route | Viewport | Overflow | Covered | <24 px | <44 px | <12 px text | Clipped | Load ms |",
      "|---|---|---|---|---|---|---|---|---|",
      ...rows.map((r) => `| ${r.route} | ${r.viewport} | ${r.overflowX} | ${r.covered.length} | ${r.under24.length} | ${r.under44} | ${r.tinyTextCount} | ${r.clippedCount} | ${r.loadMs} |`),
    ];
    writeFileSync(path.join(OUT, "summary.md"), lines.join("\n") + "\n");
  });
});
