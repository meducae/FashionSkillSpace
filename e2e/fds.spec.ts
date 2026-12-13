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
import { ORIGIN_HEADERS, requiresMutations } from "./support/env";
import { apiAs, json, signInContext } from "./support/api";
import { installRenderProbe } from "./support/render-probe";

const DESIGNER = DEMO.designer.replace(/^u-/, "");
const AD = DEMO.artDirector.replace(/^u-/, "");
const PROJECT = DEMO.project;

/** A look by region name (fabric ids from public/library/catalog.json). */
const LOOK = { parts: { body: { material: "linen", color: "#a5533b" }, collar: { material: "cotton-poplin", color: "#ece6da" } }, accessories: [] };

async function createFromSpec(api: APIRequestContext, title: string, spec: GarmentSpec, look: object = LOOK) {
  const res = await api.post(`/api/projects/${PROJECT}/garments`, { data: { title, spec, look }, headers: ORIGIN_HEADERS });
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
    const api = await apiAs(DESIGNER);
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
    expect(versions[0].author.handle).toBe(DESIGNER);
    await api.dispose();
  });

  test("(e) incompatible choices are refused with the reason, and nothing is created", async () => {
    const api = await apiAs(DESIGNER);
    const before = (await json<unknown[]>(await api.get(`/api/projects/${PROJECT}/designs`))).length;
    // a cuff on a sleeveless garment
    const spec: GarmentSpec = { ...presetFor("shirt"), sleeve: { ...presetFor("shirt").sleeve, length: 0, cuff: "band" } };
    const expected = garmentIssues(spec).map((i) => i.code);
    expect(expected, "the contract itself flags it").toContain("cuff_without_sleeve");
    const { res } = await createFromSpec(api, "QA FDS incompatible", spec);
    expect(res.status()).toBe(422);
    const err = (await res.json()) as { error: { code: string; details?: { issues?: { code: string }[] } } };
    expect(err.error.code).toBe("garment_incompatible");
    expect((err.error.details?.issues ?? []).map((i) => i.code)).toEqual(expect.arrayContaining(expected));
    expect((await json<unknown[]>(await api.get(`/api/projects/${PROJECT}/designs`))).length, "nothing was created").toBe(before);
    await api.dispose();
  });

  test("(b) a changed spec builds a new base (reused for the same spec); V2 carries the look by region; V1 restores", async () => {
    const api = await apiAs(DESIGNER);
    const spec = presetFor("shirt");
    const { body } = await createFromSpec(api, `QA FDS edit ${Date.now().toString(36)}`, spec);
    const created = body!;
    const shorter: GarmentSpec = { ...spec, sleeve: { ...spec.sleeve, length: Math.max(20, spec.sleeve.length - 25) } };
    expect(garmentIssues(shorter)).toEqual([]);
    const build = async () => json<GarmentAssetDTO>(await api.post(`/api/projects/${PROJECT}/garment-assets`, { data: { spec: shorter }, headers: ORIGIN_HEADERS }));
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
    const restored = await json<VersionSummary>(await api.post(`/api/versions/${created.versionId}/restore`, { data: {}, headers: ORIGIN_HEADERS }), 201);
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
    const designer = await apiAs(DESIGNER);
    const title = `QA FDS reviewed ${Date.now().toString(36)}`;
    const { body } = await createFromSpec(designer, title, presetFor("jacket"));
    const created = body!;
    const review = await json<{ id: string; criteria: { id: string }[] }>(
      await designer.post(`/api/designs/${created.designId}/reviews`, { data: { versionId: created.versionId, title, message: "", reviewerIds: [DEMO.artDirector] }, headers: ORIGIN_HEADERS }),
      201,
    );
    const director = await apiAs(AD);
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
    expect(read.evidence.some((e) => e.user.handle === DESIGNER && e.kind === "approved_version" && e.version?.id === created.versionId), "credited designer gets evidence for V1").toBe(true);
    const folio = await json<{ evidence: { statement?: string }[] }>(await designer.get(`/api/users/${DESIGNER}/folio`));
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

test.describe("FDS · Create a design (fdsCreate)", () => {
  test.beforeEach(() => {
    needs("fdsCreate");
    requiresMutations();
  });

  for (const device of ["desktop", "phone"] as const) {
    test(`(a) /create → a shirt designed region by region opens in the studio as that garment (${device})${device === "phone" ? " @mobile" : ""}`, async ({ page, context }) => {
      await signInContext(context, DESIGNER);
      await page.goto(`/create?project=${PROJECT}`);
      await page.getByRole("button", { name: /^Create a design/ }).first().click();
      await page.getByRole("radio", { name: /^Shirt\b/ }).or(page.getByRole("button", { name: /^Shirt\b/ })).first().click();
      // design choices: a short sleeve, then a patch pocket
      await page.getByRole("radio", { name: /^Short\b/ }).or(page.getByRole("button", { name: /^Short sleeve/ })).first().click();
      await page.getByRole("radio", { name: /^Patch\b/ }).first().click();
      // materials per region
      await page.getByRole("button", { name: /^Body$/ }).first().click();
      await page.getByRole("listbox", { name: "Fabric" }).getByRole("option").nth(1).click();
      const name = `QA FDS ui ${device} ${Date.now().toString(36)}`;
      await page.getByRole("textbox", { name: "Name" }).fill(name);
      await page.getByRole("button", { name: /^Create the 3D (garment|piece)$/ }).click();
      await page.waitForURL(/\/atelier\//, { timeout: 90_000 });
      await viewportReady(page);
      const designId = /\/atelier\/([^/?#]+)/.exec(page.url())![1];
      const api = await apiAs(DESIGNER);
      const versions = await json<VersionSummary[]>(await api.get(`/api/designs/${designId}/versions`));
      const v1 = await versionDetail(api, versions[0].id);
      await api.dispose();
      expect(v1.state.garment, "V1 carries the configured spec").toBeTruthy();
      expect(v1.state.garment!.sleeve.length, "the short sleeve was built").toBeLessThan(presetFor("shirt").sleeve.length);
      expect(v1.state.garment!.pockets.chest).toBe("patch");
    });
  }

  test("(e) an incompatible choice is disabled with its reason", async ({ page, context }) => {
    await signInContext(context, DESIGNER);
    await page.goto("/create");
    await page.getByRole("button", { name: /^Create a design/ }).first().click();
    await page.getByRole("radio", { name: /^Shirt\b/ }).or(page.getByRole("button", { name: /^Shirt\b/ })).first().click();
    await page.getByRole("radio", { name: /^Sleeveless\b/ }).first().click();
    const cuff = page.getByRole("radio", { name: /^Band\b/ }).first();
    await expect(cuff, "a cuff needs a sleeve").toBeDisabled();
    const reason = await cuff.getAttribute("aria-describedby");
    expect(reason, "the disabled option says why").toBeTruthy();
  });
});

test.describe("FDS · AI garment proposal (fdsAiProposal)", () => {
  test.beforeEach(() => needs("fdsCreate", "fdsAiProposal", "ai"));

  test("a described garment comes back as a labelled proposal; Preview changes nothing saved; Keep applies it", async ({ page, context }) => {
    await signInContext(context, DESIGNER);
    await page.goto("/create");
    await page.getByRole("button", { name: /^Create a design/ }).first().click();
    const describe = page.getByRole("region", { name: "Describe your garment" });
    await describe.getByRole("textbox", { name: "Describe your garment" }).fill("A boxy cotton jacket with contrast side panels for a Tashkent spring evening.");
    await describe.getByRole("button", { name: "Propose a design" }).click();
    await expect(describe.getByText(/Drafting your design/)).toBeVisible();
    const card = describe.getByRole("article").first();
    await expect(card).toBeVisible({ timeout: 60_000 });
    await expect(card.getByText(/\[Test double\]/), "the double is labelled, never passed off as a real answer").toBeVisible();
    await expect(card.getByRole("list", { name: "Garment proposal" })).toBeVisible();
    await card.getByRole("button", { name: "Preview" }).click();
    await expect(card.getByRole("button", { name: "Previewing" })).toBeDisabled();
    await card.getByRole("button", { name: "Keep" }).click();
    await expect(card.getByText("Applied")).toBeVisible();
    await expect(page.getByText("Design applied. Nothing is saved until you create the piece.")).toBeVisible();
  });

  test("a sketch or photo can be attached (and removed); a fake picture is refused with its reason", async ({ page, context }) => {
    await signInContext(context, DESIGNER);
    await page.goto("/create");
    await page.getByRole("button", { name: /^Create a design/ }).first().click();
    const describe = page.getByRole("region", { name: "Describe your garment" });
    const png = await sharp({ create: { width: 64, height: 64, channels: 3, background: "#a5533b" } }).png().toBuffer();
    // React Aria's FileTrigger renders a hidden file input next to its button
    await describe.locator('input[type="file"]').setInputFiles({ name: "sketch.png", mimeType: "image/png", buffer: png });
    await expect(describe.getByText("Sketch or photo attached")).toBeVisible({ timeout: 20_000 });
    await expect(describe.getByRole("button", { name: "Remove the sketch or photo" })).toBeVisible();
    await describe.getByRole("textbox", { name: "Describe your garment" }).fill("A jacket like this sketch.");
    await describe.getByRole("button", { name: "Propose a design" }).click();
    await expect(describe.getByRole("article").first()).toBeVisible({ timeout: 60_000 });
    // a text file named .png
    await describe.getByRole("button", { name: "Remove the sketch or photo" }).click();
    await describe.locator('input[type="file"]').setInputFiles({ name: "not-a-picture.png", mimeType: "image/png", buffer: Buffer.from("not an image") });
    await expect(describe.getByText("This file is not a usable picture. Use a PNG, JPEG or WebP image.")).toBeVisible({ timeout: 20_000 });
  });

  test("POST /api/ai/references stores the viewer's picture and refuses anything else", async () => {
    requiresMutations();
    const api = await apiAs(DESIGNER);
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
    await page.getByRole("button", { name: /^Create a design/ }).first().click();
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

  test("(b) Edit design → V2 with a changed spec; reload keeps it; compare shows the spec difference; restore V1", async ({ page, context }) => {
    const api = await apiAs(DESIGNER);
    const { body } = await createFromSpec(api, `QA FDS studio ${Date.now().toString(36)}`, presetFor("shirt"));
    await api.dispose();
    await signInContext(context, DESIGNER);
    await page.goto(`/projects/${PROJECT}/atelier/${body!.designId}`);
    await viewportReady(page);
    await page.getByRole("button", { name: /^Edit design$/ }).click();
    await page.getByRole("radio", { name: /^Short\b/ }).first().click();
    await page.getByRole("button", { name: /^(Apply|Done|Use this design)$/ }).first().click();
    await page.getByRole("button", { name: "Save version", exact: true }).click();
    await page.getByRole("dialog", { name: /^Save V\d+/ }).getByRole("button", { name: /^Save V\d+$/ }).click();
    await page.reload();
    await viewportReady(page);
    await expect(page.getByText(/Saved as V2/).first()).toBeVisible();
    // compare V1 ↔ V2 names the spec change
    const timeline = page.getByRole("region", { name: "Version timeline" });
    await timeline.getByRole("button", { name: /^V1 by / }).click({ modifiers: ["Shift"] });
    await expect(page.getByText(/sleeve/i).first()).toBeVisible();
  });
});

test.describe("FDS · the Create menu (fdsMenu)", () => {
  test.beforeEach(() => needs("fdsMenu"));

  test("(c)(d) Use a template and Import 3D are reachable from Create", async ({ page, context }) => {
    await signInContext(context, DESIGNER);
    await page.goto("/studio");
    await page.getByRole("button", { name: /^Create$/ }).first().click();
    await expect(page.getByRole("menuitem", { name: /Create a design/ })).toBeVisible();
    await page.getByRole("menuitem", { name: /Use a template/ }).click();
    await expect(page).toHaveURL(/\/create\?(.*&)?template=1/);
    await page.goBack();
    await page.getByRole("button", { name: /^Create$/ }).first().click();
    await page.getByRole("menuitem", { name: /Import 3D/ }).click();
    await expect(page.getByRole("dialog").or(page.getByRole("heading", { name: /Import|Upload/ })).first()).toBeVisible();
  });
});

test.describe("FDS · performance (fdsPerf)", () => {
  test.beforeEach(() => {
    needs("fdsApi", "fdsPerf", "engine");
    requiresMutations();
  });

  test("(g) a generated garment: load time, orbit FPS on a phone and JS heap @mobile", async ({ page, context }) => {
    const api = await apiAs(DESIGNER);
    const started = Date.now();
    const { body } = await createFromSpec(api, `QA FDS perf ${Date.now().toString(36)}`, presetFor("coat"));
    const createMs = Date.now() - started;
    await api.dispose();
    await installRenderProbe(page);
    await signInContext(context, DESIGNER);
    const t0 = Date.now();
    await page.goto(`/projects/${PROJECT}/atelier/${body!.designId}`);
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
    const metrics = (await cdp.send("Performance.getMetrics").catch(() => ({ metrics: [] as { name: string; value: number }[] }))) as { metrics: { name: string; value: number }[] };
    const heap = metrics.metrics.find((m) => m.name === "JSHeapUsedSize")?.value ?? 0;
    test.info().annotations.push({
      type: "fds performance",
      description: `server create (spec → GLB → V1) ${createMs} ms · studio ready ${readyMs} ms · orbit frame p95 ${p95.toFixed(1)} ms (${frames.length} frames) · JS heap ${(heap / 1048576).toFixed(0)} MB`,
    });
    expect(p95, "orbiting stays smooth on a phone (p95 < 50 ms)").toBeLessThan(50);
  });
});
