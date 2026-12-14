/**
 * The atelier workspace (brief §04 Collaborative 3D Workspace, §10 Professional Workspace, §16 "Is the 3D experience
 * genuinely interactive?"). Fixtures come from live data: a brief project, a designer member and a member whose role
 * cannot change the design. The save test writes data and runs only on the QA server.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import type { AssetManifest } from "../src/contracts/asset";
import type { VersionDetail, VersionSummary } from "../src/contracts/domain";

/** GET /api/designs/:id (declared in src/server/read/designs.ts, not yet in src/contracts). */
type DesignDetail = { baseAsset: { manifest: AssetManifest } };
import { test, expect } from "./support/test";
import { needs } from "./support/features";
import { requiresMutations } from "./support/env";
import { expectAccessible } from "./support/a11y";
import { installRenderProbe, sampleIdle } from "./support/render-probe";
import { changePartColour } from "./support/studio";
import { apiAs, findProject, json, listPersonas, newApi, signInContext, type Persona, type ProjectFixture } from "./support/api";

const ROOT = path.resolve(__dirname, "..");
const ws = JSON.parse(readFileSync(path.join(ROOT, "messages/en/workspace.json"), "utf8")) as Record<string, Record<string, string>>;

let fx: ProjectFixture;
let designer: Persona;
let viewOnly: Persona | undefined;
let url: string;

test.describe("workspace", () => {
  test.beforeAll(async () => {
    needs("demoLogin", "projectsApi", "workspace");
    fx = await findProject("brief");
    const api = await newApi();
    const personas = await listPersonas(api);
    await api.dispose();
    const card = (id: string) => personas.find((p) => p.user.id === id);
    const members = fx.project.members.filter((m) => card(m.user.id));
    designer = card(members.find((m) => m.roles.includes("designer"))!.user.id)!;
    const limited = members.find((m) => m.roles.every((r) => r === "model" || r === "mentor"));
    viewOnly = limited ? card(limited.user.id) : undefined;
    url = `/projects/${fx.project.id}/atelier/${fx.design.id}`;
  });

  test("the designer's atelier shows the piece, its parts and every version", async ({ page, context }) => {
    await signInContext(context, designer.user.handle);
    const res = await page.goto(url);
    expect(res?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1, name: fx.design.title })).toBeVisible();
    await expect(page.getByRole("region", { name: "3D viewport" })).toBeVisible();

    const api = await apiAs(designer.user.handle);
    const design = await json<DesignDetail>(await api.get(`/api/designs/${fx.design.id}`));
    const versions = await json<VersionSummary[]>(await api.get(`/api/designs/${fx.design.id}/versions`));
    await api.dispose();

    const parts = page.getByRole("grid", { name: "Parts" }).getByRole("row");
    await expect(parts).toHaveCount(design.baseAsset.manifest.parts.length);
    const timeline = page.getByRole("region", { name: "Version timeline" });
    await expect(timeline.getByRole("button", { name: /^V\d+ by / })).toHaveCount(versions.length);
  });

  test("no serious or critical accessibility violations", async ({ page, context }, testInfo) => {
    await signInContext(context, designer.user.handle);
    await page.goto(url);
    await page.waitForLoadState("networkidle");
    await expectAccessible(page, testInfo);
  });

  test("keyboard: tool keys switch modes and ? opens the shortcuts overlay", async ({ page, context }) => {
    await signInContext(context, designer.user.handle);
    await page.goto(url);
    const modes = page.getByRole("radiogroup", { name: "Viewport mode" });
    await page.waitForLoadState("networkidle");
    // Retry until hydration has attached the shortcut listeners (first compile on the dev server).
    await expect(async () => {
      await page.keyboard.press("n");
      await expect(modes.getByRole("radio", { name: "Pin a note" })).toBeChecked({ timeout: 1000 });
    }).toPass({ timeout: 20_000 });
    await page.keyboard.press("v");
    await expect(modes.getByRole("radio", { name: "Navigate" })).toBeChecked();
    await page.keyboard.press("Shift+/");
    const dialog = page.getByRole("dialog", { name: ws.shortcuts.title });
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("a part's colour change is saved as a new, attributed, verified version", async ({ page, context }) => {
    requiresMutations();
    await signInContext(context, designer.user.handle);
    await page.goto(url);
    const api = await apiAs(designer.user.handle);
    const before = await json<VersionSummary[]>(await api.get(`/api/designs/${fx.design.id}/versions`));

    // the basic edit (UX v3): a part, then a colour
    await changePartColour(page, "Body");
    await page.getByRole("button", { name: ws.actions.saveVersion, exact: true }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await dialog.getByLabel(ws.save.note).fill("QA: brighter exposure for the lookbook");
    await dialog.getByRole("button", { name: /^Save V\d+$/ }).click();
    await expect(dialog).toBeHidden({ timeout: 60_000 });

    await expect.poll(async () => (await json<VersionSummary[]>(await api.get(`/api/designs/${fx.design.id}/versions`))).length).toBe(before.length + 1);
    const after = await json<VersionSummary[]>(await api.get(`/api/designs/${fx.design.id}/versions`));
    const created = after.find((v) => !before.some((b) => b.id === v.id))!;
    expect(created.author.handle).toBe(designer.user.handle);
    expect(created.note).toBe("QA: brighter exposure for the lookbook");
    expect(created.credits.some((c) => c.userId === designer.user.id)).toBe(true);
    const detail = await json<VersionDetail>(await api.get(`/api/versions/${created.id}`));
    expect(detail.integrity).toBe("verified");
    expect(detail.changes).toContainEqual(expect.objectContaining({ field: "color" }));
    await expect(page.getByRole("region", { name: "Version timeline" }).getByRole("button", { name: new RegExp(`^V${created.number} by `) })).toBeVisible();
    await api.dispose();
  });

  test("a role that cannot change the design gets a view-only workspace", async ({ page, context }) => {
    test.skip(!viewOnly, "the seed has no model/mentor member with a demo card in this project");
    await signInContext(context, viewOnly!.user.handle);
    await page.goto(url);
    await expect(page.getByRole("heading", { level: 1, name: fx.design.title })).toBeVisible();
    const save = page.getByRole("button", { name: ws.actions.saveVersion, exact: true });
    if (await save.count()) await expect(save).toBeDisabled();
    await expect(page.getByText(ws.inspector.readOnlyPresentation)).toBeVisible();
  });

  test("an outsider gets a 404", async ({ page, context, pageErrors }) => {
    pageErrors.allow(/status of 404/);
    await signInContext(context, fx.outsider.user.handle);
    const res = await page.goto(url);
    expect(res?.status()).toBe(404);
    await expect(page.locator("body")).not.toContainText(fx.design.title);
  });

  test("narrow screens get a read-only view with a clear message @mobile", async ({ page, context }) => {
    await signInContext(context, designer.user.handle);
    await page.goto(url);
    await expect(page.getByText(ws.narrow.message.slice(0, 40), { exact: false })).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  /** The real viewport shows a role=status ("Loading garment…") until the garment is on screen (src/three/stage.tsx). */
  async function openWithEngine(page: import("@playwright/test").Page, target = url) {
    await page.goto(target);
    const viewport = page.getByRole("region", { name: ws.viewport.label });
    await expect(viewport.locator("canvas")).toBeVisible({ timeout: 60_000 });
    await expect(viewport.getByRole("status"), "the garment finished loading").toHaveCount(0, { timeout: 60_000 });
    return viewport;
  }

  test("the atelier renders the garment with the real 3D engine", async ({ page, context }) => {
    needs("engine");
    await signInContext(context, designer.user.handle);
    const viewport = await openWithEngine(page);
    await expect(page.getByText("Dev viewport stub")).toHaveCount(0);
    await expect(viewport.getByRole("alert"), "no viewport error").toHaveCount(0);
    const gpu = await page.evaluate(() => {
      const gl = document.createElement("canvas").getContext("webgl2");
      const info = gl?.getExtension("WEBGL_debug_renderer_info");
      return gl ? String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) : "none";
    });
    test.info().annotations.push({ type: "renderer", description: gpu });
    const box = (await viewport.locator("canvas").boundingBox())!;
    expect(box.width * box.height, "the canvas fills the viewport").toBeGreaterThan(200_000);
  });

  test("note pins sit on the garment, not on the background", async ({ page, context }) => {
    needs("engine");
    await signInContext(context, designer.user.handle);
    const viewport = await openWithEngine(page);
    await page.waitForTimeout(1500);
    const pins = await page.locator("[data-pin^='note/']").evaluateAll((els) =>
      els
        .map((e) => ({ id: e.getAttribute("data-pin")!, r: e.getBoundingClientRect(), hidden: getComputedStyle(e).visibility === "hidden" }))
        .filter((p) => !p.hidden && p.r.width > 0)
        .map((p) => ({ id: p.id, x: p.r.x + p.r.width / 2, y: p.r.y + p.r.height / 2 })),
    );
    test.skip(pins.length === 0, "no note pins on this design's head");
    await page.addStyleTag({ content: "[data-pin]{visibility:hidden !important}" });
    const box = (await viewport.locator("canvas").boundingBox())!;
    const { data, info } = await sharp(await page.screenshot({ clip: box })).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const scale = info.width / box.width;
    const at = (x: number, y: number) => {
      const i = (Math.round((y - box.y) * scale) * info.width + Math.round((x - box.x) * scale)) * 3;
      return [data[i], data[i + 1], data[i + 2]];
    };
    const bg = at(box.x + 8, box.y + 8);
    const report = pins.map((p) => {
      let cloth = 0;
      for (let dx = -2; dx <= 2; dx++)
        for (let dy = -2; dy <= 2; dy++) {
          const c = at(p.x + dx, p.y + dy);
          if (Math.abs(c[0] - bg[0]) + Math.abs(c[1] - bg[1]) + Math.abs(c[2] - bg[2]) > 40) cloth++;
        }
      return { id: p.id, cloth };
    });
    test.info().annotations.push({ type: "pins on cloth (of 25 samples)", description: report.map((r) => `${r.id}: ${r.cloth}`).join(", ") });
    // A pin on the silhouette edge is still on the garment; one floating in the background is not.
    for (const r of report) expect(r.cloth, `${r.id} is on the garment`).toBeGreaterThanOrEqual(13);
  });

  /** RGB pixels of the viewport canvas with note pins hidden. */
  async function canvasPixels(page: import("@playwright/test").Page, viewport: import("@playwright/test").Locator) {
    await page.addStyleTag({ content: "[data-pin]{visibility:hidden !important}" });
    const box = (await viewport.locator("canvas").boundingBox())!;
    const { data, info } = await sharp(await page.screenshot({ clip: box })).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    return { data, width: info.width, height: info.height };
  }
  const dist = (a: Buffer, b: Buffer, i: number) => Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);

  test("the dress form is offered when it fits and never cuts through the garment (QA-040)", async ({ page, context }) => {
    needs("engine");
    await signInContext(context, designer.user.handle);
    const viewport = await openWithEngine(page);
    const form = page.getByRole("switch", { name: "Dress form" }).first();
    await page.waitForTimeout(1500); // the engine reports the fit after the garment is ready
    test.skip(!(await form.isVisible()), "the engine reports no fitted form for this garment");
    const toggle = async () => {
      await form.focus();
      await page.keyboard.press("Space");
    };
    if (await form.isChecked()) await toggle();
    await page.waitForTimeout(1500);
    const off = await canvasPixels(page, viewport);
    await toggle();
    await expect(form).toBeChecked();
    await expect(viewport.getByRole("status")).toHaveCount(0, { timeout: 60_000 });
    await page.waitForTimeout(2500);
    const on = await canvasPixels(page, viewport);
    await viewport.locator("canvas").screenshot({ path: test.info().outputPath("dress-form-on.png") });
    // garment silhouette = pixels that differ from the background corner with the form off
    let inside = 0, changedInside = 0, changedOutside = 0;
    for (let i = 0; i < off.data.length; i += 3) {
      const garment = dist(off.data, off.data.subarray(0, 3) as Buffer, i) > 40;
      const changed = dist(off.data, on.data, i) > 60;
      if (garment) { inside++; if (changed) changedInside++; } else if (changed) changedOutside++;
    }
    const through = changedInside / Math.max(1, inside);
    const shown = changedOutside / (off.width * off.height);
    test.info().annotations.push({ type: "dress form", description: `changed inside the garment: ${(through * 100).toFixed(1)}%; form pixels outside it: ${(shown * 100).toFixed(2)}% of the canvas` });
    expect(shown, "the form is actually drawn (its stand shows below the hem)").toBeGreaterThan(0.0005);
    expect(through, "the form does not show through the garment").toBeLessThan(0.05);
    await toggle(); // back off; the draft stays on the QA server only
  });

  test("no dress form switch where the form does not fit (a dress)", async ({ page, context }) => {
    needs("engine");
    const anon = await newApi();
    const owner = (await listPersonas(anon)).find((p) => p.user.handle === "jasur");
    await anon.dispose();
    test.skip(!owner, "the product seed's jasur persona is not present");
    const api = await apiAs(owner!.user.handle);
    const res = await api.get("/api/designs/d-js-sb-dress");
    const dress = res.ok() ? ((await res.json()) as { project?: { id: string }; projectId?: string }) : null;
    await api.dispose();
    const projectId = dress?.project?.id ?? dress?.projectId;
    test.skip(!projectId, "the seed has no d-js-sb-dress");
    await signInContext(context, owner!.user.handle);
    await openWithEngine(page, `/projects/${projectId}/atelier/d-js-sb-dress`);
    await page.waitForTimeout(1500);
    await expect(page.getByRole("switch", { name: "Dress form" })).toHaveCount(0);
  });

  test("a lost WebGL context shows a recoverable state and the work survives (B13)", async ({ page, context, pageErrors }) => {
    needs("engine");
    pageErrors.allow(/3D viewport error context_lost|WebGL context lost|CONTEXT_LOST/i);
    const LOST_TITLE = (ws.viewportError as unknown as { context_lost: { title: string } }).context_lost.title;
    await signInContext(context, designer.user.handle);
    const viewport = await openWithEngine(page);
    // an unsaved edit (the basic one: a part's colour) that must survive the interruption
    const edited = await changePartColour(page, "Body");
    const colours = page.getByRole("listbox", { name: "Colour", exact: true }).last();
    await page.evaluate(() => {
      const canvas = document.querySelector<HTMLCanvasElement>('[role=region][aria-label="3D viewport"] canvas, canvas');
      const gl = canvas?.getContext("webgl2");
      const ext = gl?.getExtension("WEBGL_lose_context");
      (window as unknown as { __qaLose?: WEBGL_lose_context | null }).__qaLose = ext ?? null;
      ext?.loseContext();
    });
    await expect(page.getByText(LOST_TITLE), "the interruption is explained").toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole("button", { name: ws.viewportError.reload }), "with a way back").toBeVisible();
    await page.evaluate(() => (window as unknown as { __qaLose?: WEBGL_lose_context | null }).__qaLose?.restoreContext());
    let path = "restored automatically";
    const cleared = await page
      .getByText(LOST_TITLE)
      .waitFor({ state: "hidden", timeout: 8_000 })
      .then(() => true, () => false);
    if (!cleared) {
      path = "restored with the reload button";
      await page.getByRole("button", { name: ws.viewportError.reload }).click();
    }
    await expect(page.getByText(LOST_TITLE)).toHaveCount(0, { timeout: 30_000 });
    await expect(viewport.locator("canvas")).toBeVisible({ timeout: 60_000 });
    await expect(viewport.getByRole("status"), "the garment is back").toHaveCount(0, { timeout: 60_000 });
    await expect(colours.getByRole("option", { name: edited, exact: true }), "the unsaved edit survived").toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("button", { name: ws.actions.saveVersion, exact: true }), "and it is still unsaved work").toBeEnabled();
    test.info().annotations.push({ type: "context loss", description: path });
  });

  test("clicking an older version in the timeline shows that version", async ({ page, context }) => {
    needs("engine");
    await signInContext(context, designer.user.handle);
    await openWithEngine(page);
    const timeline = page.getByRole("region", { name: "Version timeline" });
    const cards = timeline.getByRole("button", { name: /^V\d+ by / });
    const labels = await cards.evaluateAll((els) => els.map((e) => ({ name: e.getAttribute("aria-label") ?? "", pressed: e.getAttribute("aria-pressed") })));
    const older = labels.filter((l) => l.pressed !== "true").map((l) => l.name);
    test.skip(older.length === 0, "only one version on this design");
    // every older version, one by one: each click must select that card
    for (const name of older) {
      const card = timeline.getByRole("button", { name, exact: true });
      await card.click();
      await expect(card, `${name.split(",")[0]} is shown`).toHaveAttribute("aria-pressed", "true");
    }
  });

  test("the viewport stays responsive while an AI run is active (D2)", async ({ page, context }) => {
    needs("engine", "ai");
    test.skip(Number(process.env.FAKE_CODEX_DELAY_MS ?? 20) < 4000, "run with FAKE_CODEX_DELAY_MS=8000 so the run stays active");
    await installRenderProbe(page);
    await signInContext(context, designer.user.handle);
    const viewport = await openWithEngine(page);
    await expect(async () => {
      await page.getByRole("tab", { name: "AI" }).click();
      await expect(page.getByRole("tab", { name: "AI" })).toHaveAttribute("aria-selected", "true", { timeout: 1000 });
    }).toPass({ timeout: 30_000 });
    const panel = page.getByRole("tabpanel", { name: "AI" });
    const aiRun = (JSON.parse(readFileSync(path.join(ROOT, "messages/en/ai.json"), "utf8")) as { cd: { run: string } }).cd.run;
    await panel.getByRole("button", { name: new RegExp(`^${aiRun.replace("{number}", "\\d+")}$`) }).click({ timeout: 60_000 });
    // the run is now active (the double answers after FAKE_CODEX_DELAY_MS)
    await page.waitForTimeout(800);
    const box = (await viewport.locator("canvas").boundingBox())!;
    const drawsBefore = await page.evaluate(() => window.__qaDraws ?? 0);
    await page.evaluate(() => {
      const w = window as unknown as { __qaFrameTimes: number[] };
      w.__qaFrameTimes = [];
      let last = performance.now();
      // performance.now(), not the rAF argument: the render probe wraps requestAnimationFrame
      const tick = () => {
        const now = performance.now();
        w.__qaFrameTimes.push(now - last);
        last = now;
        if (w.__qaFrameTimes.length < 120) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    for (let i = 0; i < 30; i++) await page.mouse.move(box.x + box.width / 2 + i * 8, box.y + box.height / 2 + (i % 5), { steps: 2 });
    await page.mouse.up();
    const drawsAfter = await page.evaluate(() => window.__qaDraws ?? 0);
    const raw: unknown = await page.evaluate(() => Array.from((window as unknown as { __qaFrameTimes?: number[] }).__qaFrameTimes ?? []));
    const frames = (Array.isArray(raw) ? (raw as number[]) : []).slice(1).sort((a, b) => a - b);
    expect(frames.length, `frame samples (got ${typeof raw})`).toBeGreaterThan(20);
    const p95 = frames[Math.floor(frames.length * 0.95)] ?? 0;
    const stillRunning = await panel.getByText(/Test double — not a real AI answer/).count().then((n) => n === 0);
    test.info().annotations.push({ type: "during AI run", description: `draws ${drawsAfter - drawsBefore}; frame p95 ${p95.toFixed(1)} ms over ${frames.length} frames; run still active at the end: ${stillRunning}` });
    expect(stillRunning, "the AI run was still active while orbiting").toBe(true);
    expect(drawsAfter - drawsBefore, "the viewport renders while the AI works").toBeGreaterThan(0);
    expect(p95, "frames stay smooth (p95 < 50 ms)").toBeLessThan(50);
  });

  test("the version filmstrip is one Tab stop, navigated with arrows (QA-046)", async ({ page, context }) => {
    needs("engine");
    await signInContext(context, designer.user.handle);
    await openWithEngine(page);
    const timeline = page.getByRole("region", { name: "Version timeline" });
    const stops = await timeline.locator("[data-tl-key]").evaluateAll((els) => els.filter((e) => (e as HTMLElement).tabIndex >= 0).length);
    const cards = await timeline.locator("[data-tl-key]").count();
    test.info().annotations.push({ type: "filmstrip", description: `${cards} cards, ${stops} in the tab order` });
    expect(stops, "exactly one card is in the tab order").toBe(1);
    // focus that card, then arrow along the lane: focus moves between cards without leaving the filmstrip
    await timeline.locator("[data-tl-key][tabindex='0']").focus();
    const first = await page.evaluate(() => document.activeElement?.getAttribute("data-tl-key"));
    await page.keyboard.press("Home");
    const home = await page.evaluate(() => document.activeElement?.getAttribute("data-tl-key"));
    await page.keyboard.press("ArrowRight");
    const next = await page.evaluate(() => document.activeElement?.getAttribute("data-tl-key"));
    expect(home, "Home stays in the filmstrip").toBeTruthy();
    expect(next, "ArrowRight moves to another card").toBeTruthy();
    expect(next).not.toBe(home);
    test.info().annotations.push({ type: "arrows", description: `start ${first} · Home ${home} · → ${next}` });
  });

  test("the 3D viewport does not keep rendering when nothing changes", async ({ page, context }) => {
    needs("engine");
    await installRenderProbe(page);
    await signInContext(context, designer.user.handle);
    await openWithEngine(page);
    await page.waitForTimeout(1500); // let the first frames and any intro settle
    const idle = await sampleIdle(page, 3000);
    expect(idle.draws, `WebGL draw calls during 3 s of idle (rAF callbacks: ${idle.frames})`).toBe(0);

    // Interaction must render (the probe works and the viewport is live).
    const viewport = page.getByRole("region", { name: "3D viewport" });
    const box = (await viewport.boundingBox())!;
    const drawsBefore = await page.evaluate(() => window.__qaDraws ?? 0);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 120, box.y + box.height / 2, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(300);
    const drawsAfter = await page.evaluate(() => window.__qaDraws ?? 0);
    expect(drawsAfter - drawsBefore, "orbiting must draw (the probe works and the viewport is live)").toBeGreaterThan(0);
  });
});
