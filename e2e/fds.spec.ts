/**
 * Fashion Design System (FDS, D-023; brief §22 "Test the Actual Product"; docs/sessions/fds.md). Written against the
 * contracts (src/contracts/garment.ts, garment-api.ts) before the parts land; each part is gated by a LANDED_FLAGS entry
 * and switched on when its owner reports it.
 *
 *  fdsApi        POST /api/projects/:id/garments, POST /api/projects/:id/garment-assets (platform + atelier-garment)
 *  fdsCreate     /create → "Create a design": type → design choices on the flat/3D → region materials → Create (lead + uiws)
 *  fdsEdit       the studio's "Edit design": a changed spec → V2 with a new base; compare shows the spec difference (uiws)
 *  fdsMenu       the Create menu: Create a design · Use a template · Import 3D (uipub)
 *  fdsPerf       generation time per spec in the browser, FPS while orbiting on a phone, JS heap
 *
 * Writes pieces: QA server only. The API is used to make or CHECK state; UI parts drive the interface.
 */
import type { APIRequestContext, Page } from "@playwright/test";
import sharp from "sharp";
import { garmentIssues, normalizeGarmentSpec, presetFor, regionsFor, type GarmentSpec } from "../src/contracts/garment";
import type { CreatedGarmentDesign, GarmentAssetDTO } from "../src/contracts/garment-api";
import type { VersionDetail, VersionSummary } from "../src/contracts/domain";
import { DEMO } from "../src/seed/content";
import { test, expect } from "./support/test";
import { needs } from "./support/features";
import { ORIGIN_HEADERS, requiresMutations, IS_QA_SERVER } from "./support/env";
import { apiAs, json, signInContext } from "./support/api";
import { installRenderProbe } from "./support/render-probe";
import { FRESH, apiFor, inviteAndAccept, signUp, type FreshUser } from "./support/fresh";

const DESIGNER = DEMO.designer.replace(/^u-/, "");
const AD = DEMO.artDirector.replace(/^u-/, "");
const PROJECT = DEMO.project;

/** Who and where (QA_FRESH=1: a new designer + art director and their own project; never story data). */
const ctx = {
  handle: DESIGNER,
  project: PROJECT as string,
  projectTitle: /Concrete & Clay/,
  directorId: DEMO.artDirector as string,
  designer: null as FreshUser | null,
  director: null as FreshUser | null,
};
const asDesigner = () => (ctx.designer ? apiFor(ctx.designer) : apiAs(DESIGNER));
const asDirector = () => (ctx.director ? apiFor(ctx.director) : apiAs(AD));
async function signInUi(context: import("@playwright/test").BrowserContext) {
  if (!ctx.designer) return signInContext(context, DESIGNER);
  const res = await context.request.post("/api/auth/signin", { data: { email: ctx.designer.email, password: ctx.designer.password }, headers: ORIGIN_HEADERS });
  expect(res.ok(), `sign in ${ctx.designer.handle}`).toBe(true);
}
/** Only QA's server (:3009) runs the labelled AI test double; anywhere else the AI is real and its quota is shared. */
const LIVE_AI_SKIP = !IS_QA_SERVER && !process.env.QA_LIVE_AI;

test.beforeAll(async () => {
  if (!FRESH || ctx.designer) return;
  ctx.designer = await signUp("designer", "fds designer");
  ctx.director = await signUp("art_director", "fds director");
  const api = await apiFor(ctx.designer);
  const title = `QA FDS project ${Date.now().toString(36)}`;
  const res = await api.post("/api/projects", { data: { title, description: "", visibility: "private", myRoles: ["designer"] } });
  expect(res.status(), await res.text()).toBe(201);
  const project = (await res.json()) as { id: string };
  await api.dispose();
  await inviteAndAccept(ctx.designer, ctx.director, project.id);
  Object.assign(ctx, { handle: ctx.designer.handle, project: project.id, projectTitle: new RegExp(title), directorId: ctx.director.id });
});

/** A look by region name (fabric ids from public/library/catalog.json). */
const LOOK = { parts: { body: { material: "linen", color: "#a5533b" }, collar: { material: "cotton-poplin", color: "#ece6da" } }, accessories: [] };

async function createFromSpec(api: APIRequestContext, title: string, spec: GarmentSpec, look: object = LOOK) {
  const res = await api.post(`/api/projects/${ctx.project}/garments`, { data: { title, spec, look }, headers: ORIGIN_HEADERS });
  return { res, body: res.ok() ? ((await res.json()) as CreatedGarmentDesign) : null };
}

async function versionDetail(api: APIRequestContext, versionId: string) {
  return json<VersionDetail & { state: VersionDetail["state"] & { garment?: GarmentSpec } }>(await api.get(`/api/versions/${versionId}`));
}

test.describe("FDS · API (fdsApi)", () => {
  test.beforeEach(() => {
    needs("fdsApi");
    requiresMutations();
  });

  test("(a) a spec becomes a piece whose V1 holds exactly that spec, a generated base and the look per region", async () => {
    const api = await asDesigner();
    const spec = presetFor("shirt");
    expect(garmentIssues(spec), "the preset is compatible").toEqual([]);
    const { res, body } = await createFromSpec(api, `QA FDS shirt ${Date.now().toString(36)}`, spec);
    expect(res.status(), await res.text()).toBe(201);
    const created = body!;
    // the base has exactly the regions the spec implies, named so overrides can follow it
    expect(Object.keys(created.asset.regions).sort()).toEqual([...regionsFor(spec)].sort());
    const v1 = await versionDetail(api, created.versionId);
    expect(v1.state.garment, "V1 stores the normalised spec").toEqual(normalizeGarmentSpec(spec));
    expect(v1.state.base.assetId).toBe(created.asset.asset.id);
    for (const [region, look] of Object.entries(LOOK.parts)) {
      const partId = created.asset.regions[region as keyof GarmentAssetDTO["regions"]];
      expect(partId, `${region} exists on the generated base`).toBeTruthy();
      expect(v1.state.parts[partId!]).toMatchObject({ material: look.material, color: look.color });
    }
    const versions = await json<VersionSummary[]>(await api.get(`/api/designs/${created.designId}/versions`));
    expect(versions, "exactly V1").toHaveLength(1);
    expect(versions[0].author.handle).toBe(ctx.handle);
    await api.dispose();
  });

  test("(e) incompatible choices are refused with the reason, and nothing is created", async () => {
    const api = await asDesigner();
    const before = (await json<unknown[]>(await api.get(`/api/projects/${ctx.project}/designs`))).length;
    // a cuff on a sleeveless garment
    const spec: GarmentSpec = { ...presetFor("shirt"), sleeve: { ...presetFor("shirt").sleeve, length: 0, cuff: "band" } };
    const expected = garmentIssues(spec).map((i) => i.code);
    expect(expected, "the contract itself flags it").toContain("cuff_without_sleeve");
    const { res } = await createFromSpec(api, "QA FDS incompatible", spec);
    expect(res.status()).toBe(422);
    const err = (await res.json()) as { error: { code: string; details?: { issues?: { code: string }[] } } };
    expect(err.error.code).toBe("garment_incompatible");
    expect((err.error.details?.issues ?? []).map((i) => i.code)).toEqual(expect.arrayContaining(expected));
    expect((await json<unknown[]>(await api.get(`/api/projects/${ctx.project}/designs`))).length, "nothing was created").toBe(before);
    await api.dispose();
  });

  test("(b) a changed spec builds a new base (reused for the same spec); V2 carries the look by region; V1 restores", async () => {
    const api = await asDesigner();
    const spec = presetFor("shirt");
    const { body } = await createFromSpec(api, `QA FDS edit ${Date.now().toString(36)}`, spec);
    const created = body!;
    const shorter: GarmentSpec = { ...spec, sleeve: { ...spec.sleeve, length: Math.max(20, spec.sleeve.length - 25) } };
    expect(garmentIssues(shorter)).toEqual([]);
    const build = async () => json<GarmentAssetDTO>(await api.post(`/api/projects/${ctx.project}/garment-assets`, { data: { spec: shorter }, headers: ORIGIN_HEADERS }));
    const a1 = await build();
    const a2 = await build();
    expect(a2.asset.id, "the same spec in the same project reuses its base").toBe(a1.asset.id);
    expect(a1.asset.id).not.toBe(created.asset.asset.id);

    // V2: new base + spec, overrides carried by region name (as the studio's Edit design does)
    const v1 = await versionDetail(api, created.versionId);
    const parts: Record<string, unknown> = {};
    for (const [region, partId] of Object.entries(created.asset.regions)) {
      const next = a1.regions[region as keyof GarmentAssetDTO["regions"]];
      if (next && v1.state.parts[partId!]) parts[next] = v1.state.parts[partId!];
    }
    const state = { ...v1.state, base: { ...v1.state.base, assetId: a1.asset.id, blobHash: a1.asset.blobHash }, garment: normalizeGarmentSpec(shorter), parts };
    const saved = await json<VersionSummary>(
      await api.post(`/api/designs/${created.designId}/versions`, { data: { alternativeId: v1.alternativeId, parentVersionId: v1.id, state, note: "QA: shorter sleeves", credits: [] }, headers: ORIGIN_HEADERS }),
      201,
    );
    const v2 = await versionDetail(api, saved.id);
    expect(v2.integrity).toBe("verified");
    expect(v2.state.garment?.sleeve.length).toBe(shorter.sleeve.length);
    expect(v2.changes.length, "what changed is recorded").toBeGreaterThan(0);
    // restore V1: its shape comes back
    const restored = await json<VersionSummary>(await api.post(`/api/versions/${created.versionId}/restore`, { data: { alternativeId: v1.alternativeId, parentVersionId: saved.id }, headers: ORIGIN_HEADERS }), 201);
    const v3 = await versionDetail(api, restored.id);
    expect(v3.state.garment, "restoring V1 brings back its spec").toEqual(v1.state.garment);
    expect(v3.state.base.assetId).toBe(created.asset.asset.id);
    await api.dispose();
  });
});

test.describe("FDS · review and evidence on a created garment (fdsApi)", () => {
  test.beforeEach(() => {
    needs("fdsApi", "review", "folio");
    requiresMutations();
  });

  test("(f) a created garment is reviewed, approved and becomes the designer's evidence", async () => {
    const designer = await asDesigner();
    const title = `QA FDS reviewed ${Date.now().toString(36)}`;
    const { body } = await createFromSpec(designer, title, presetFor("jacket"));
    const created = body!;
    const review = await json<{ id: string; criteria: { id: string }[] }>(
      await designer.post(`/api/designs/${created.designId}/reviews`, { data: { versionId: created.versionId, title, message: "", reviewerIds: [ctx.directorId] }, headers: ORIGIN_HEADERS }),
      201,
    );
    const director = await asDirector();
    const summary = `Approved (run ${Math.random().toString(36).slice(2, 8)}): the jacket's proportions work.`;
    await json(
      await director.post(`/api/reviews/${review.id}/decisions`, {
        data: { decision: "approve", criteriaScores: review.criteria.map((c) => ({ criterionId: c.id, score: 4 })), summary },
        headers: ORIGIN_HEADERS,
      }),
      201,
    );
    const read = await json<{ review: { status: string }; evidence: { user: { handle: string }; kind: string; version?: { id: string } }[] }>(await director.get(`/api/reviews/${review.id}`));
    expect(read.review.status).toBe("approved");
    expect(read.evidence.some((e) => e.user.handle === ctx.handle && e.kind === "approved_version" && e.version?.id === created.versionId), "credited designer gets evidence for V1").toBe(true);
    const folio = await json<{ evidence: { statement?: string }[] }>(await designer.get(`/api/users/${ctx.handle}/folio`));
    expect(folio.evidence.some((e) => (e.statement ?? "").includes(summary.slice(0, 24))), "the approval is on the Folio").toBe(true);
    await designer.dispose();
    await director.dispose();
  });
});

/* ------------------------------------------------------------------ */
/* UI parts: selectors follow docs/sessions/fds.md; confirm as they land */
/* ------------------------------------------------------------------ */

async function viewportReady(page: Page) {
  const viewport = page.getByRole("region", { name: "3D viewport" });
  await expect(viewport.locator("canvas")).toBeVisible({ timeout: 60_000 });
  await expect(viewport.getByRole("status")).toHaveCount(0, { timeout: 60_000 });
  return viewport;
}

/** Phones: the builder's sticky canvas covers the top of the page; tap a control in the band below it (lead's harness). */
async function tap(page: Page, target: import("@playwright/test").Locator) {
  const phone = (page.viewportSize()?.width ?? 1440) < 600;
  if (!phone) return target.click();
  await target.evaluate((el) => {
    el.scrollIntoView({ block: "nearest", inline: "center", behavior: "instant" });
    const canvas = document.querySelector("main section.sticky");
    const below = canvas ? canvas.getBoundingClientRect().bottom : 0;
    window.scrollBy({ top: el.getBoundingClientRect().top - below - 24, behavior: "instant" });
  });
  await page.waitForTimeout(400);
  const box = (await target.boundingBox())!;
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
}

/** /create → a garment type → the Design stage (retry: a click before hydration does nothing). */
async function toDesignStage(page: Page, type: RegExp) {
  await page.waitForLoadState("networkidle");
  await tap(page, page.getByRole("button", { name: type }).first());
  const tools = page.getByRole("radiogroup", { name: "Design tools" });
  for (let i = 0; i < 20 && !(await tools.isVisible().catch(() => false)); i++) {
    await tap(page, page.getByRole("button", { name: "Next: Design", exact: true })).catch(() => {});
    await page.waitForTimeout(700);
  }
  await expect(tools).toBeVisible();
}

const part = (page: Page, name: string) => page.getByRole("radiogroup", { name: "Parts" }).getByRole("radio", { name, exact: true });

test.describe("FDS · Create a design (fdsCreate)", () => {
  test.beforeEach(() => {
    needs("fdsCreate");
    requiresMutations();
  });

  for (const device of ["desktop", "phone"] as const) {
    test(`(a) /create → a shirt designed by region opens in the studio as exactly that garment (${device})${device === "phone" ? " @mobile" : ""}`, async ({ page, context }) => {
      await signInUi(context);
      const t0 = Date.now();
      await page.goto(`/create?project=${ctx.project}`);
      await toDesignStage(page, /^Shirt\b/);
      // Shape: short sleeves
      await tap(page, part(page, "Sleeves"));
      await tap(page, page.getByRole("group", { name: "Sleeve length: quick picks" }).getByRole("button", { name: /^Short\b/ }));
      // Fabric: the whole garment in light indigo denim, indigo
      await tap(page, page.getByRole("radiogroup", { name: "Design tools" }).getByRole("radio", { name: "Fabric" }));
      await tap(page, page.getByRole("group", { name: "Region" }).getByRole("button", { name: "Whole garment" }));
      await tap(page, page.getByRole("listbox", { name: "Fabric" }).getByRole("option", { name: "Light indigo denim" }));
      await tap(page, page.getByRole("listbox", { name: "Colour" }).getByRole("option", { name: "Indigo", exact: true }));
      await tap(page, page.getByRole("button", { name: "Next: Save", exact: true }));
      const name = `QA FDS ${device} ${Date.now().toString(36)}`;
      await page.getByRole("textbox", { name: "Name" }).fill(name);
      await expect(page.getByRole("button", { name: /Project$/ }), "the project from the link is chosen").toContainText(ctx.projectTitle);
      await tap(page, page.getByRole("button", { name: "Create 3D garment", exact: true }));
      await page.waitForURL(/\/atelier\//, { timeout: 90_000 });
      await viewportReady(page);
      const ms = Date.now() - t0;
      const designId = /\/atelier\/([^/?#]+)/.exec(page.url())![1];
      const api = await asDesigner();
      const versions = await json<VersionSummary[]>(await api.get(`/api/designs/${designId}/versions`));
      expect(versions, "exactly V1").toHaveLength(1);
      const v1 = await versionDetail(api, versions[0].id);
      await api.dispose();
      expect(v1.state.garment?.type).toBe("shirt");
      expect(v1.state.garment?.sleeve.length, "the short sleeve was built").toBe(22);
      const dressed = Object.entries(v1.state.parts).filter(([id, o]) => /-(body|sleeves)$/.test(id) && o.material === "denim" && o.color === "#253455");
      expect(dressed.length, "body and sleeves carry the chosen fabric and colour").toBeGreaterThanOrEqual(2);
      test.info().annotations.push({ type: "fds create", description: `${device}: /create → studio ready in ${(ms / 1000).toFixed(1)} s; V1 sleeve ${v1.state.garment?.sleeve.length} cm; ${dressed.length} regions in denim · indigo` });
    });
  }

  test("(e) an incompatible choice is disabled with its reason", async ({ page, context }) => {
    await signInUi(context);
    await page.goto("/create");
    await toDesignStage(page, /^Shirt\b/);
    await tap(page, part(page, "Sleeves"));
    const sleeveless = page.getByRole("group", { name: "Sleeve length: quick picks" }).getByRole("button", { name: /^Sleeveless\b/ });
    const cuffs = page.getByRole("radiogroup", { name: "Cuffs" });
    // The shirt starts with a band cuff: going sleeveless would break it, so (either way round) the conflicting choice is
    // disabled and the reason is in words.
    if (await sleeveless.isDisabled()) {
      await expect(page.getByText("Cuffs need sleeves.").first(), "why Sleeveless is unavailable").toBeVisible();
      test.info().annotations.push({ type: "rule", description: "with a band cuff, Sleeveless is disabled with its reason" });
      await tap(page, cuffs.getByRole("radio", { name: "No cuff" }));
      await expect(sleeveless, "without a cuff, Sleeveless is available").toBeEnabled();
    }
    await tap(page, sleeveless);
    await expect(cuffs.getByRole("radio", { name: "Band cuff" }), "a cuff needs a sleeve").toBeDisabled();
    await expect(page.getByText("Cuffs need sleeves.").first(), "the disabled option says why").toBeVisible();
  });
});

test.describe("FDS · AI garment proposal (fdsAiProposal)", () => {
  test.beforeEach(() => needs("fdsCreate", "fdsAiProposal", "ai"));

  test("a described garment comes back as a labelled proposal; Preview changes nothing saved; Keep applies it", async ({ page, context }) => {
    test.skip(LIVE_AI_SKIP, "AI quota: this server uses the real AI (shared with the product); QA_LIVE_AI=1 to run");
    await signInUi(context);
    await page.goto("/create");
    await page.waitForLoadState("networkidle");
    const describe = page.getByRole("region", { name: "Describe your garment" });
    await describe.getByRole("textbox", { name: "Describe your garment" }).fill("A boxy cotton jacket with contrast side panels for a Tashkent spring evening.");
    await describe.getByRole("button", { name: "Propose a design" }).click();
    const card = describe.getByRole("article").first();
    await expect(card).toBeVisible({ timeout: 60_000 });
    await expect(card.getByText(/\[Test double\]/), "the double is labelled, never passed off as a real answer").toBeVisible();
    await expect(card.getByRole("list", { name: "Garment proposal" })).toBeVisible();
    await card.getByRole("button", { name: "Preview" }).click();
    await expect(card.getByRole("button", { name: "Previewing" })).toBeDisabled();
    await card.getByRole("button", { name: "Keep" }).click();
    await expect(page.getByText("Design applied. Nothing is saved until you create the piece.")).toBeVisible();
    // Keep applies the proposal and takes the builder on to its Design stage with that garment
    await expect(page.getByRole("radiogroup", { name: "Design tools" })).toBeVisible({ timeout: 15_000 });
  });

  test("a sketch or photo can be attached (and removed); a fake picture is refused with its reason", async ({ page, context, pageErrors }) => {
    test.skip(LIVE_AI_SKIP, "AI quota: this server uses the real AI (shared with the product); QA_LIVE_AI=1 to run");
    pageErrors.allow(/status of 4\d\d/); // the refused picture is a 4xx by design
    await signInUi(context);
    await page.goto("/create");
    await page.waitForLoadState("networkidle");
    const describe = page.getByRole("region", { name: "Describe your garment" });
    const png = await sharp({ create: { width: 64, height: 64, channels: 3, background: "#a5533b" } }).png().toBuffer();
    // React Aria's FileTrigger renders a hidden file input next to its button
    await describe.locator('input[type="file"]').setInputFiles({ name: "sketch.png", mimeType: "image/png", buffer: png });
    await expect(describe.getByText("Sketch or photo attached")).toBeVisible({ timeout: 20_000 });
    await expect(describe.getByRole("button", { name: "Remove the sketch or photo" })).toBeVisible();
    await describe.getByRole("textbox", { name: "Describe your garment" }).fill("A jacket like this sketch.");
    await describe.getByRole("button", { name: "Propose a design" }).click();
    await expect(describe.getByRole("article").first()).toBeVisible({ timeout: 60_000 });
    await describe.getByRole("button", { name: "Remove the sketch or photo" }).click();
    await describe.locator('input[type="file"]').setInputFiles({ name: "not-a-picture.png", mimeType: "image/png", buffer: Buffer.from("not an image") });
    await expect(describe.getByText("This file is not a usable picture. Use a PNG, JPEG or WebP image.")).toBeVisible({ timeout: 20_000 });
  });

  test("POST /api/ai/references stores the viewer's picture and refuses anything else", async () => {
    requiresMutations();
    const api = await asDesigner();
    const png = await sharp({ create: { width: 32, height: 48, channels: 3, background: "#253455" } }).png().toBuffer();
    const ok = await api.post("/api/ai/references", { data: png, headers: { ...ORIGIN_HEADERS, "content-type": "image/png" } });
    expect(ok.status(), await ok.text()).toBe(201);
    const ref = (await ok.json()) as { hash: string; width: number; height: number };
    expect(ref).toMatchObject({ width: 32, height: 48 });
    expect(ref.hash).toMatch(/^[0-9a-f]{16,}$/);
    const bad = await api.post("/api/ai/references", { data: Buffer.from("not an image"), headers: { ...ORIGIN_HEADERS, "content-type": "image/png" } });
    expect(bad.status()).toBeGreaterThanOrEqual(400);
    expect(bad.status()).toBeLessThan(500);
    const foreign = await api.post("/api/ai/references", { data: png, headers: { Origin: "https://evil.example", "content-type": "image/png" } });
    expect(foreign.status(), "a foreign origin cannot upload").toBe(403);
    await api.dispose();
  });

  test("signed out: only the sign-in line, and no AI request", async ({ page }) => {
    const aiCalls: string[] = [];
    page.on("request", (r) => {
      if (r.url().includes("/api/ai/")) aiCalls.push(r.url());
    });
    await page.goto("/create");
    await page.waitForLoadState("networkidle");
    await expect(page.getByRole("link", { name: "Sign in to get AI suggestions" }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Propose a design" })).toHaveCount(0);
    expect(aiCalls).toEqual([]);
  });
});

test.describe("FDS · Edit design in the studio (fdsEdit)", () => {
  test.beforeEach(() => {
    needs("fdsApi", "fdsEdit");
    requiresMutations();
  });

  test("(b) the Design tab → Apply → V2 with the changed spec; reload keeps it; compare names it; restore V1", async ({ page, context }) => {
    const api = await asDesigner();
    const { body } = await createFromSpec(api, `QA FDS studio ${Date.now().toString(36)}`, presetFor("shirt"));
    const created = body!;
    const v1 = await versionDetail(api, created.versionId);
    await signInUi(context);
    await page.goto(`/projects/${ctx.project}/atelier/${created.designId}`);
    await viewportReady(page);
    // the studio's design editor: the "Design" tab (desktop left panel) or the "Design" sheet (phone bottom bar)
    const designTab = page.getByRole("tab", { name: "Design", exact: true });
    if (await designTab.isVisible().catch(() => false)) await designTab.click();
    else await page.getByRole("navigation", { name: "Studio tools" }).getByRole("button", { name: "Design", exact: true }).click();
    await part(page, "Sleeves").click();
    await page.getByRole("group", { name: "Sleeve length: quick picks" }).getByRole("button", { name: /^Short\b/ }).click();
    await page.getByRole("button", { name: "Apply to the 3D garment" }).click();
    await expect(page.getByText("Updating the 3D garment…")).toHaveCount(0, { timeout: 60_000 });
    await page.getByRole("button", { name: "Save version", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: /^Save V\d+/ });
    await dialog.getByRole("button", { name: /^Save V\d+$/ }).click();
    await expect(dialog).toBeHidden({ timeout: 60_000 });
    await page.reload();
    await viewportReady(page);
    await expect(page.getByText(/Saved as V2/).first(), "V2 persists after reload").toBeVisible();
    const versions = await json<VersionSummary[]>(await api.get(`/api/designs/${created.designId}/versions`));
    const v2 = await versionDetail(api, versions.find((v) => v.number === 2)!.id);
    expect(v2.state.garment?.sleeve.length).toBe(22);
    expect(v2.state.base.assetId, "a new base for the new shape").not.toBe(v1.state.base.assetId);
    // compare V1 ↔ V2 names the shape change
    const timeline = page.getByRole("region", { name: "Version timeline" });
    await timeline.getByRole("button", { name: /^V1 by / }).click({ modifiers: ["Shift"] });
    await timeline.getByRole("button", { name: /^V2 by / }).click({ modifiers: ["Shift"] });
    await page.getByRole("button", { name: "Compare", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Comparing" })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/Sleeve length: 62 cm · Long → 22 cm · Short/).first(), "compare names the spec difference").toBeVisible();
    // restore V1 through its card's actions
    await page.keyboard.press("Escape");
    await timeline.getByRole("button", { name: "Actions for V1" }).click();
    await page.getByRole("menuitem", { name: /^Restore as a new version/ }).click();
    // the confirmation is an alertdialog ("Restore V1?"): restoring adds a version, history is never rewritten
    const confirm = page.getByRole("alertdialog", { name: /^Restore V1/ });
    await expect(confirm).toContainText("Nothing in the history is changed or removed.");
    await confirm.getByRole("button", { name: "Restore", exact: true }).click();
    await expect.poll(async () => (await json<VersionSummary[]>(await api.get(`/api/designs/${created.designId}/versions`))).length, { timeout: 30_000 }).toBe(3);
    const after = await json<VersionSummary[]>(await api.get(`/api/designs/${created.designId}/versions`));
    const v3 = await versionDetail(api, after.find((v) => v.number === 3)!.id);
    expect(v3.state.garment, "restoring V1 brings back its shape").toEqual(v1.state.garment);
    await api.dispose();
  });
});

test.describe("FDS · the Create menu (fdsMenu)", () => {
  test.beforeEach(() => needs("fdsMenu"));

  test("(c)(d) Create offers Create a design, Use a template and Import 3D, and each leads somewhere real", async ({ page, context }) => {
    await signInUi(context);
    await page.goto("/studio");
    const open = async () => {
      await page.getByRole("button", { name: /^Create$/ }).first().click();
      await expect(page.getByRole("menuitem", { name: /^Create a design/ })).toBeVisible();
    };
    await open();
    await page.getByRole("menuitem", { name: /^Create a design/ }).click();
    await expect(page).toHaveURL(/\/create(\?|$)/);
    await page.goto("/studio");
    await open();
    await page.getByRole("menuitem", { name: /^Use a template/ }).click();
    await expect(page).toHaveURL(/\/create\?(.*&)?template=1/);
    await page.goto("/studio");
    await open();
    await page.getByRole("menuitem", { name: /^Import 3D/ }).click();
    const picker = page.getByRole("dialog", { name: "Import 3D" });
    await expect(picker).toBeVisible();
    await picker.getByRole("button", { name: ctx.projectTitle }).or(picker.getByRole("link", { name: ctx.projectTitle })).or(picker.getByRole("radio", { name: ctx.projectTitle })).first().click();
    await expect(page).toHaveURL(/\/projects\/[^/?]+\?(.*&)?upload=1/, { timeout: 30_000 });
    await expect(page.getByRole("dialog", { name: "Upload your own 3D garment" })).toBeVisible();
  });
});

test.describe("FDS · performance (fdsPerf)", () => {
  test.beforeEach(() => {
    needs("fdsApi", "fdsPerf", "engine");
    requiresMutations();
  });

  test("(g) a generated garment: load time, orbit FPS on a phone and JS heap @mobile", async ({ page, context }) => {
    const api = await asDesigner();
    const started = Date.now();
    const { body } = await createFromSpec(api, `QA FDS perf ${Date.now().toString(36)}`, presetFor("coat"), { parts: { body: LOOK.parts.body }, accessories: [] });
    const createMs = Date.now() - started;
    await api.dispose();
    await installRenderProbe(page);
    await signInUi(context);
    const t0 = Date.now();
    await page.goto(`/projects/${ctx.project}/atelier/${body!.designId}`);
    const viewport = await viewportReady(page);
    const readyMs = Date.now() - t0;
    const box = (await viewport.locator("canvas").boundingBox())!;
    await page.evaluate(() => {
      const w = window as unknown as { __qaFrameTimes: number[] };
      w.__qaFrameTimes = [];
      let last = performance.now();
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
    for (let i = 0; i < 40; i++) await page.mouse.move(box.x + box.width / 2 + i * 4, box.y + box.height / 2, { steps: 2 });
    await page.mouse.up();
    const frames = ((await page.evaluate(() => (window as unknown as { __qaFrameTimes: number[] }).__qaFrameTimes)) ?? []).slice(1).sort((a, b) => a - b);
    const p95 = frames[Math.floor(frames.length * 0.95)] ?? 0;
    const cdp = await context.newCDPSession(page);
    await cdp.send("Performance.enable").catch(() => {});
    const metrics = (await cdp.send("Performance.getMetrics").catch(() => ({ metrics: [] as { name: string; value: number }[] }))) as { metrics: { name: string; value: number }[] };
    const heap = metrics.metrics.find((m) => m.name === "JSHeapUsedSize")?.value ?? 0;
    test.info().annotations.push({
      type: "fds performance",
      description: `server create (spec → GLB → V1) ${createMs} ms · studio ready ${readyMs} ms · orbit frame p95 ${p95.toFixed(1)} ms (${frames.length} frames) · JS heap ${(heap / 1048576).toFixed(0)} MB`,
    });
    expect(p95, "orbiting stays smooth on a phone (p95 < 50 ms)").toBeLessThan(50);
  });
});
