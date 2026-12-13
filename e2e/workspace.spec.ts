/**
 * The atelier workspace (brief §04 Collaborative 3D Workspace, §10 Professional Workspace, §16 "Is the 3D experience
 * genuinely interactive?"). Fixtures come from live data: a brief project, a designer member and a member whose role
 * cannot change the design. The save test writes data and runs only on the QA server.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import type { AssetManifest } from "../src/contracts/asset";
import type { VersionDetail, VersionSummary } from "../src/contracts/domain";

/** GET /api/designs/:id (declared in src/server/read/designs.ts, not yet in src/contracts). */
type DesignDetail = { baseAsset: { manifest: AssetManifest } };
import { test, expect } from "./support/test";
import { needs } from "./support/features";
import { requiresMutations } from "./support/env";
import { expectAccessible } from "./support/a11y";
import { installRenderProbe, sampleIdle } from "./support/render-probe";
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

  test("a presentation change is saved as a new, attributed, verified version", async ({ page, context }) => {
    requiresMutations();
    await signInContext(context, designer.user.handle);
    await page.goto(url);
    const api = await apiAs(designer.user.handle);
    const before = await json<VersionSummary[]>(await api.get(`/api/designs/${fx.design.id}/versions`));

    const exposure = page.getByRole("slider", { name: "Exposure" });
    await exposure.focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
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
    expect(detail.changes).toContainEqual(expect.objectContaining({ scope: "presentation", field: "exposure" }));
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
  async function openWithEngine(page: import("@playwright/test").Page) {
    // `?engine` selects AtelierViewport while the dev stub is still the default (QA-036); ignored once the engine is.
    await page.goto(`${url}?engine`);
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
