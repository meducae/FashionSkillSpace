/**
 * The demo story on atelier-product's rehearsal seed (docs/product/workflow-verification.md): the demo-critical
 * checks that must hold before the live demo.
 *   QA_SEED=product-fixture npx playwright test e2e/rehearsal.spec.ts
 * Ids come from DEMO role names (src/seed/content), never literal keys; personas are resolved through the API.
 */
import type { APIRequestContext } from "@playwright/test";
import type { AssetManifest } from "../src/contracts/asset";
import type { EvidenceDTO, NoteDTO, ReviewDTO, VersionDetail, VersionSummary } from "../src/contracts/domain";
import { DEMO } from "../src/seed/content";
import { test, expect } from "./support/test";
import { BASE_URL, requiresMutations } from "./support/env";
import { apiAs, errorCode, json, listPersonas, newApi, signInContext, type Persona } from "./support/api";

test.describe.configure({ mode: "serial" });

let people: Record<"designer" | "artDirector" | "talentLead" | "model" | "activityOnly", Persona>;
let nilufar: APIRequestContext;
let saved: VersionSummary;
let review: ReviewDTO;
let evidence: EvidenceDTO[];

const BANDS = ["Emerging", "Proficient", "Advanced", "Distinguished"];
let bandBefore = { band: -1, items: -1 };
const parseBand = (text: string) => ({
  band: BANDS.findIndex((b) => text.includes(b)),
  items: Number(/based on (\d+) verified item/.exec(text)?.[1] ?? -1),
});
const colourBand = async (page: import("@playwright/test").Page) =>
  page.locator("li, article, div").filter({ hasText: /^Colour direction/ }).filter({ hasText: /Emerging|Proficient|Advanced|Distinguished/ }).last().innerText();

test.beforeAll(async () => {
  requiresMutations();
  const anon = await newApi();
  const personas = await listPersonas(anon);
  await anon.dispose();
  // Product's story is seeded by default on the real library, or with QA_SEED=product-fixture; the dev seed lacks it.
  test.skip(!personas.some((p) => p.user.id === DEMO.talentLead), "the seed is not atelier-product's story (dev content)");
  const byId = (id: string) => {
    const p = personas.find((x) => x.user.id === id);
    expect(p, `demo persona ${id}`).toBeTruthy();
    return p!;
  };
  people = {
    designer: byId(DEMO.designer),
    artDirector: byId(DEMO.artDirector),
    talentLead: byId(DEMO.talentLead),
    model: byId(DEMO.model),
    activityOnly: byId(DEMO.activityOnly),
  };
  nilufar = await apiAs(people.designer.user.handle);
});
test.afterAll(async () => nilufar?.dispose());

test("step 3 · the designer's studio leads to the main piece, with the art director's collar note open", async ({ page, context }) => {
  const notes = await json<NoteDTO[]>(await nilufar.get(`/api/designs/${DEMO.mainPiece}/notes`));
  const collar = notes.find((n) => n.id === DEMO.mainPieceOpenNote);
  expect(collar?.resolvedAt, "the collar note is open").toBeNull();
  expect(collar?.author?.id).toBe(DEMO.artDirector);

  await signInContext(context, people.designer.user.handle);
  await page.goto("/studio");
  const toAtelier = page.locator(`a[href*="/atelier/${DEMO.mainPiece}"]`).first();
  await expect(toAtelier, "Studio links straight to the piece that needs work").toBeVisible();
  await toAtelier.click();
  await page.waitForURL(new RegExp(`/atelier/${DEMO.mainPiece}`));
  await expect(page.getByRole("region", { name: "3D viewport" })).toBeVisible();
});

test("before · the designer's colour direction band (Folio)", async ({ page }) => {
  await page.goto(`/u/${people.designer.user.handle}`);
  const band = await colourBand(page);
  test.info().annotations.push({ type: "colour direction before", description: band.replace(/\s+/g, " ").slice(0, 160) });
  bandBefore = parseBand(band);
  // On a fresh rehearsal seed this is Emerging; other specs in the same run may already have added evidence.
  expect(bandBefore.band, "a skill band is shown").toBeGreaterThanOrEqual(0);
  expect(bandBefore.items).toBeGreaterThan(0);
});

test("step 7a · a new sign-off request reaches the art director's studio without a reload (poll ≤10 s; at once on focus)", async ({ page, context }) => {
  test.setTimeout(120_000);
  // Trustworthy only on a production build (QA_SERVER=prod): dev hot reload re-renders pages by itself (QA-027).
  test.skip(process.env.QA_SERVER !== "prod" && process.env.QA_STUDIO_LIVE !== "1", "run with QA_SERVER=prod (realtime behaviour)");
  await signInContext(context, people.artDirector.user.handle);
  await page.goto("/studio");
  await page.waitForLoadState("networkidle");

  const request = async (label: string) => {
    const lineVersions = (await json<VersionSummary[]>(await nilufar.get(`/api/designs/${DEMO.mainPiece}/versions`))).filter(
      (v) => v.alternativeId === DEMO.mainPieceLine,
    );
    const head = await json<VersionDetail>(await nilufar.get(`/api/versions/${lineVersions.at(-1)!.id}`));
    const state = structuredClone(head.state);
    state.presentation.exposure = Math.round((state.presentation.exposure + 0.05) * 100) / 100;
    const v = await json<VersionSummary>(
      await nilufar.post(`/api/designs/${DEMO.mainPiece}/versions`, {
        data: { alternativeId: head.alternativeId, parentVersionId: head.id, state, note: `Light for ${label}.`, credits: [] },
      }),
      201,
    );
    const title = `${label} ${Date.now().toString(36)}`;
    await json(await nilufar.post(`/api/designs/${DEMO.mainPiece}/reviews`, { data: { versionId: v.id, title, message: "", reviewerIds: [DEMO.artDirector] } }), 201);
    return title;
  };

  // Passive: the visible studio refreshes itself.
  const passive = await request("Live poll");
  const t0 = Date.now();
  await expect(page.getByText(passive).first()).toBeVisible({ timeout: 13_000 });
  test.info().annotations.push({ type: "poll latency", description: `${Date.now() - t0} ms` });

  // "Switching to Akmal's window": a focus event refreshes at once.
  await page.waitForTimeout(2000); // outside the 1.5 s de-duplication window
  const focused = await request("Live focus");
  const t1 = Date.now();
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(page.getByText(focused).first()).toBeVisible({ timeout: 4_000 });
  test.info().annotations.push({ type: "focus latency", description: `${Date.now() - t1} ms` });
});

test("steps 5–9a · a colour change is saved, signed off at 4/5 and recorded as evidence for the designer and the model", async () => {
  const lineVersions = (await json<VersionSummary[]>(await nilufar.get(`/api/designs/${DEMO.mainPiece}/versions`))).filter(
    (v) => v.alternativeId === DEMO.mainPieceLine,
  );
  const head = await json<VersionDetail>(await nilufar.get(`/api/versions/${lineVersions.at(-1)!.id}`));
  const design = await json<{ baseAsset: { manifest: AssetManifest } }>(await nilufar.get(`/api/designs/${DEMO.mainPiece}`));
  const parts = design.baseAsset.manifest.parts;
  const brief = await json<{ identity: { palette: string[]; paletteNames?: string[] } }>(await nilufar.get(`/api/briefs/${DEMO.brief}`));
  const named = (name: string, fallback: string) => {
    const i = (brief.identity.paletteNames ?? []).findIndex((n) => n.toLowerCase() === name.toLowerCase());
    return i >= 0 ? brief.identity.palette[i] : fallback;
  };
  const collar = parts.find((p) => /collar/i.test(p.name))?.id ?? parts[0].id;
  const buttons = parts.find((p) => /button/i.test(p.name))?.id;
  const state = structuredClone(head.state);
  state.parts[collar] = { ...(state.parts[collar] ?? {}), color: named("Brick terracotta", "#a5553a") };
  if (buttons) state.parts[buttons] = { ...(state.parts[buttons] ?? {}), color: named("Mosaic teal", "#2f6f6a") };
  test.info().annotations.push({ type: "stage action", description: `collar ${collar} → ${state.parts[collar].color}; buttons ${buttons ?? "—"} → ${buttons ? state.parts[buttons].color : "—"}` });
  saved = await json<VersionSummary>(
    await nilufar.post(`/api/designs/${DEMO.mainPiece}/versions`, {
      data: { alternativeId: head.alternativeId, parentVersionId: head.id, state, note: "Collar to brick terracotta, buttons to mosaic teal.", credits: [] },
    }),
    201,
  );
  review = await json<ReviewDTO>(
    await nilufar.post(`/api/designs/${DEMO.mainPiece}/reviews`, {
      data: { versionId: saved.id, title: "Look 01 — terracotta collar", message: "", reviewerIds: [DEMO.artDirector] },
    }),
    201,
  );
  const akmal = await apiAs(people.artDirector.user.handle);
  await json(
    await akmal.post(`/api/reviews/${review.id}/decisions`, {
      data: { decision: "approve", criteriaScores: review.criteria.map((c) => ({ criterionId: c.id, score: 4 })), summary: "The collar now carries the brief's palette." },
    }),
    201,
  );
  const read = await json<{ review: ReviewDTO; evidence: EvidenceDTO[] }>(await akmal.get(`/api/reviews/${review.id}`));
  await akmal.dispose();
  expect(read.review.status).toBe("approved");
  evidence = read.evidence;

  const forDesigner = evidence.filter((e) => e.user.id === DEMO.designer).flatMap((e) => e.skills);
  expect(forDesigner, "the designer's evidence").toContain("colour_direction");
  test.info().annotations.push({ type: "designer skills", description: [...new Set(forDesigner)].join(", ") });

  // The model's resolved fit note is credited once (D-014): by this approval, or by an earlier approval on the same piece
  // when other specs in the run signed it off first. Never twice.
  const forModel = evidence.filter((e) => e.user.id === DEMO.model).flatMap((e) => e.skills);
  if (!forModel.includes("fit_assessment")) {
    const model = await apiAs(DEMO.model.replace(/^u-/, ""));
    const folio = await json<{ evidence: EvidenceDTO[] }>(await model.get(`/api/users/${DEMO.model.replace(/^u-/, "")}/folio`));
    await model.dispose();
    const earlier = folio.evidence.filter(
      (e) => e.kind === "approved_version" && e.project?.id === DEMO.project && e.skills.includes("fit_assessment") && e.verifier?.id === DEMO.artDirector,
    );
    test.info().annotations.push({ type: "model evidence", description: `credited earlier in this run: ${earlier.length} item(s)` });
    expect(earlier.length, "the model's resolved fit note gives fit assessment (D-014)").toBeGreaterThanOrEqual(1);
  }
  test.info().annotations.push({
    type: "evidence recorded",
    description: evidence.map((e) => `${e.user.handle}:${e.kind}[${e.skills.join("+")}] by ${e.verifier?.handle ?? "—"}`).join(" | "),
  });
  // The credited designer's and the model's items are verified by the approving art director.
  const credited = evidence.filter((e) => e.user.id === DEMO.designer || e.user.id === DEMO.model);
  expect(credited.every((e) => e.verifier?.id === DEMO.artDirector && e.kind === "approved_version" && e.version?.id === saved.id)).toBe(true);
});

test("step 10 · the Folio shows the new evidence and colour direction moves up a band", async ({ page }) => {
  await page.goto(`/u/${people.designer.user.handle}`);
  const band = await colourBand(page);
  test.info().annotations.push({ type: "colour direction after", description: band.replace(/\s+/g, " ").slice(0, 160) });
  const after = parseBand(band);
  expect(after.items, "one more verified item counts toward colour direction").toBeGreaterThan(bandBefore.items);
  expect(after.band, "the band never goes down").toBeGreaterThanOrEqual(bandBefore.band);
  if (bandBefore.band === 0) expect(after.band, "on the rehearsal story: Emerging → Proficient").toBeGreaterThanOrEqual(1);
  await page.reload();
  expect(parseBand(await colourBand(page)).items, "after refresh").toBe(after.items);
});

test("step 10b · the talent lead of another house sees the new evidence redacted", async ({ page, context }) => {
  await signInContext(context, people.talentLead.user.handle);
  await page.goto(`/u/${people.designer.user.handle}`);
  const ledger = page.getByRole("region", { name: /Evidence/ }).or(page.locator("#evidence")).first();
  await expect(ledger).toContainText(people.artDirector.user.name);
  await expect(ledger).not.toContainText(`V${saved.number}`);
});

test("step 10b · the talent lead ranks with AI, shortlists and invites the designer; the invitation reaches her studio", async ({ page, context, browser }) => {
  test.setTimeout(240_000);
  await signInContext(context, people.talentLead.user.handle);
  await page.goto(`/studio/talent?brief=${DEMO.talentBrief}`);
  await expect(page.getByRole("link", { name: people.designer.user.name }).first()).toBeVisible();

  // AI ranking. On the QA server it is the labelled test double, never presented as a real answer.
  const rank = page.getByRole("button", { name: /^Rank \d+ candidates? with AI$/ });
  if (await rank.count()) {
    await rank.click();
    await expect(page.getByText(/Test double — not a real AI answer/).first()).toBeVisible({ timeout: 120_000 });
  }

  // The human decides: shortlist, then invite.
  const row = page
    .locator("li, article, div")
    .filter({ has: page.getByRole("link", { name: people.designer.user.name }) })
    .filter({ has: page.getByRole("button", { name: "Invite to the brief" }) })
    .last();
  const shortlist = row.getByRole("button", { name: "Shortlist" });
  if (await shortlist.count()) {
    await shortlist.click();
    await expect(row.getByRole("button", { name: "Shortlisted" })).toBeVisible();
  }
  await row.getByRole("button", { name: "Invite to the brief" }).click();
  const dialog = page.getByRole("dialog");
  const boxes = dialog.getByRole("checkbox");
  if ((await boxes.count()) > 0 && !(await boxes.first().isChecked())) await dialog.locator("label", { has: boxes.first() }).first().click();
  await dialog.getByRole("button", { name: "Send invitation" }).click();
  await expect(page.getByText(/Invitation sent/).first()).toBeVisible();

  // The designer sees the invitation in her studio.
  const hers = await browser.newContext({ baseURL: BASE_URL, locale: "en-GB" });
  await signInContext(hers, people.designer.user.handle);
  const studio = await hers.newPage();
  await studio.goto("/studio");
  await expect(studio.getByText(/invites you to take part in the brief/).first()).toBeVisible();
  await expect(studio.getByRole("button", { name: "Accept" }).first()).toBeVisible();
  await hers.close();
});

test("self-review is refused: nobody signs off their own work", async () => {
  const jasur = await apiAs(people.activityOnly.user.handle);
  const projects = await json<{ id: string; designsCount: number }[]>(await jasur.get("/api/projects"));
  const withDesign = projects.find((p) => p.designsCount > 0);
  test.skip(!withDesign, "the activity-only persona has no piece in the rehearsal seed");
  const designs = await json<{ id: string }[]>(await jasur.get(`/api/projects/${withDesign!.id}/designs`));
  const versions = await json<VersionSummary[]>(await jasur.get(`/api/designs/${designs[0].id}/versions`));
  const res = await jasur.post(`/api/designs/${designs[0].id}/reviews`, {
    data: { versionId: versions.at(-1)!.id, title: "Self review", message: "", reviewerIds: [DEMO.activityOnly] },
  });
  expect([403, 409, 422]).toContain(res.status());
  expect(await errorCode(res)).toMatch(/^(reviewer_invalid|review_self_approval|review_exists)$/);
  await jasur.dispose();
});
