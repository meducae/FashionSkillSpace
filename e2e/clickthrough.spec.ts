/**
 * Click-through audit of the demo path (release checklist B1: "every visible primary interaction works; no buttons that
 * do nothing"). For each page and persona, every visible enabled control is clicked on a fresh load and must produce an
 * effect: a navigation, a request to the app, a dialog, or a DOM/ARIA change beyond its own hover/press styling.
 * Controls named like destructive actions are listed but not clicked. Run on demand (QA server only):
 *   QA_AUDIT=1 QA_SERVER=prod npx playwright test e2e/clickthrough.spec.ts
 */
import type { Page } from "@playwright/test";
import { DEMO } from "../src/seed/content";
import { test, expect } from "./support/test";
import { requiresMutations } from "./support/env";
import { signInContext } from "./support/api";
import { installRenderProbe } from "./support/render-probe";

const h = (id: string) => id.replace(/^u-/, "");
const SELECTOR =
  "button, a[href], [role=button], [role=switch], [role=tab], [role=menuitem], [role=radio], [role=checkbox], [role=option], summary";
const DESTRUCTIVE = /sign out|log out|delete|remove|archive|discard|withdraw|reject|decline|leave|revoke|cancel run|request changes|approve|submit|send/i;

const PAGES: { name: string; path: string; as: string | null }[] = [
  { name: "landing", path: "/", as: null },
  { name: "discover", path: "/discover", as: null },
  { name: "brief", path: `/briefs/${DEMO.brief}`, as: null },
  { name: "folio", path: `/u/${h(DEMO.designer)}`, as: null },
  { name: "designer studio", path: "/studio", as: h(DEMO.designer) },
  { name: "project", path: `/projects/${DEMO.project}`, as: h(DEMO.designer) },
  { name: "atelier", path: `/projects/${DEMO.project}/atelier/${DEMO.mainPiece}`, as: h(DEMO.designer) },
  { name: "art director studio", path: "/studio", as: h(DEMO.artDirector) },
  { name: "review", path: `/projects/${DEMO.project}/reviews/${DEMO.mainPieceReview}`, as: h(DEMO.artDirector) },
  { name: "brand studio", path: "/studio", as: h(DEMO.talentLead) },
  { name: "talent", path: "/studio/talent", as: h(DEMO.talentLead) },
  { name: "brief writer", path: "/studio/briefs/new", as: h(DEMO.talentLead) },
];

type Control = { index: number; label: string; selected: boolean };

async function listControls(page: Page): Promise<Control[]> {
  return page.evaluate((sel) => {
    const all = [...document.querySelectorAll<HTMLElement>(sel)];
    return all
      .map((el, index) => ({ el, index }))
      .filter(({ el }) => {
        if (el.closest("nextjs-portal, [aria-hidden=true], [inert]")) return false;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        const disabled = (el as HTMLButtonElement).disabled || el.getAttribute("aria-disabled") === "true" || el.hasAttribute("data-disabled");
        return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && !disabled;
      })
      .map(({ el, index }) => ({
        index,
        selected: ["aria-selected", "aria-checked", "aria-pressed"].some((a) => el.getAttribute(a) === "true") || el.hasAttribute("data-selected") || (el.getAttribute("aria-current") ?? "false") !== "false" || (el.querySelector("input") as HTMLInputElement | null)?.checked === true,
        label: `${el.getAttribute("role") ?? el.tagName.toLowerCase()} "${(el.getAttribute("aria-label") || el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 50)}"`,
      }));
  }, SELECTOR);
}

/** Arms a mutation counter that ignores React Aria's own interaction-state attributes. */
async function arm(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __qaEffects: number; __qaObserver?: MutationObserver };
    w.__qaObserver?.disconnect();
    w.__qaEffects = 0;
    w.__qaObserver = new MutationObserver((ms) => {
      for (const m of ms) {
        if (m.type === "attributes" && /^(data-(hovered|pressed|focused|focus-visible|focus-within|rac)|style|class)$/.test(m.attributeName ?? "")) continue;
        w.__qaEffects++;
      }
    });
    w.__qaObserver.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
    (window as unknown as { __qaDrawsAtArm: number }).__qaDrawsAtArm = (window as unknown as { __qaDraws?: number }).__qaDraws ?? 0;
  });
}
/** DOM/ARIA mutations, plus WebGL draws (a 3D-only effect) since arming. */
const effects = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { __qaEffects: number; __qaDraws?: number; __qaDrawsAtArm: number };
    return w.__qaEffects + ((w.__qaDraws ?? 0) - w.__qaDrawsAtArm);
  });

test.describe("click-through audit (B1)", () => {
  test.skip(!process.env.QA_AUDIT, "on demand: QA_AUDIT=1");
  test.describe.configure({ timeout: 900_000 });

  for (const p of PAGES) {
    test(`${p.name}: every control does something`, async ({ page, context, pageErrors }) => {
      requiresMutations();
      // Clicking through can legitimately hit 4xx (e.g. a guarded action); 5xx and uncaught errors still fail the test.
      pageErrors.allow(/status of 4\d\d/);
      if (p.as) await signInContext(context, p.as);
      await installRenderProbe(page); // WebGL draw calls count as an effect (3D-only controls)
      await page.goto(p.path);
      await page.waitForLoadState("networkidle");
      const controls = await listControls(page);
      // background activity (polls, presence) on an untouched page
      await arm(page);
      await page.waitForTimeout(1200);
      const noise = await effects(page);

      // one handler for the whole page: "leave with unsaved changes?" prompts on reload are expected and accepted;
      // any other native dialog counts as the click's effect
      let dialog = false;
      let leavePrompts = 0;
      page.on("dialog", (d) => {
        if (d.type() === "beforeunload") {
          leavePrompts++;
          void d.accept();
        } else {
          dialog = true;
          void d.dismiss();
        }
      });
      const dead: string[] = [];
      const skipped: string[] = [];
      const selected: string[] = [];
      for (const c of controls) {
        if (!c.label.startsWith('a "') && DESTRUCTIVE.test(c.label)) {
          skipped.push(c.label);
          continue;
        }
        if (c.selected) {
          selected.push(c.label); // clicking the current tab/tool/preset is rightly a no-op
          continue;
        }
        await page.goto(p.path);
        await page.waitForLoadState("networkidle");
        const target = page.locator(SELECTOR).nth(c.index);
        if (!(await target.isVisible().catch(() => false))) continue; // layout differs after reload; not evidence either way
        let requests = 0;
        const onRequest = (r: import("@playwright/test").Request) => {
          if (!/\/_next\/|\.(js|css|woff2?|png|jpe?g|webp|svg|glb|ktx2|hdr)(\?|$)/.test(r.url())) requests++;
        };
        dialog = false;
        page.on("request", onRequest);
        const before = page.url();
        await arm(page);
        const samePage = await target.evaluate((el) => (el.getAttribute("href") ?? "").startsWith("#")).catch(() => false);
        if (samePage) {
          // skip links are visually hidden until focused: users reach them with Tab and Enter
          await target.focus();
          await page.keyboard.press("Enter");
        } else {
          await target.click({ timeout: 5_000 }).catch(() => target.click({ force: true, timeout: 5_000 }).catch(() => {}));
        }
        await page.waitForTimeout(1200);
        const navigated = page.url() !== before;
        // focus moved elsewhere (skip links, "jump to" controls)
        const focusMoved = navigated
          ? false
          : await target.evaluate((el) => document.activeElement !== null && document.activeElement !== document.body && document.activeElement !== el && !el.contains(document.activeElement)).catch(() => false);
        const changed = navigated || focusMoved ? 1 : await effects(page).catch(() => 1);
        page.off("request", onRequest);
        if (!navigated && !dialog && requests === 0 && changed === 0) dead.push(c.label);
      }
      test.info().annotations.push({
        type: "click-through",
        description: `${controls.length} controls; ${controls.length - skipped.length - selected.length} clicked; ${selected.length} already selected; ${skipped.length} destructive not clicked (${skipped.join(" · ") || "—"}); background mutations ${noise}; leave-with-unsaved-changes prompts ${leavePrompts}; dead: ${dead.length ? dead.join(" · ") : "none"}`,
      });
      expect(dead, `controls on ${p.name} that do nothing`).toEqual([]);
    });
  }
});
