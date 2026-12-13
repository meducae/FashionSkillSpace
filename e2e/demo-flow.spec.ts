/**
 * The core demo flow (brief §12; release checklist C9), through the real UI with API cross-checks:
 *   A. a house writes a brief → the AI Project Architect drafts a plan → the house approves it → the brief is published
 *   B. a designer edits the garment in the atelier → saves a version → requests sign-off → the AI reviews it →
 *      the art director scores and approves → the evidence lands on the designer's Folio → the house finds the
 *      designer through talent search.
 * Writes data: QA server only. AI runs use the labelled test double.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import type { EvidenceDTO, ReviewDTO, VersionSummary } from "../src/contracts/domain";
import { test, expect } from "./support/test";
import { needs } from "./support/features";
import { requiresMutations } from "./support/env";
import { apiAs, findProject, json, listPersonas, newApi, signInContext, type Persona, type ProjectFixture } from "./support/api";

/** The AI Creative Director's run button, from the messages (renamed by product: follow it, don't hard-code it). */
const AI_RUN = (JSON.parse(readFileSync(path.join(__dirname, "../messages/en/ai.json"), "utf8")) as { cd: { run: string } }).cd.run;

test.describe.configure({ mode: "serial" });

const stamp = Date.now().toString(36);
let personas: Persona[];
let fx: ProjectFixture;
let designer: Persona;
let director: Persona;
let house: Persona;
let saved: VersionSummary;
let review: ReviewDTO;

test.beforeAll(async () => {
  needs("demoLogin", "projectsApi", "workspace", "review", "studio", "folio", "aiApi", "ai");
  requiresMutations();
  const api = await newApi();
  personas = await listPersonas(api);
  await api.dispose();
  fx = await findProject("brief");
  const byId = (id: string) => personas.find((p) => p.user.id === id);
  const memberWith = (role: string) => fx.project.members.find((m) => m.roles.includes(role as never) && byId(m.user.id));
  designer = byId(memberWith("designer")!.user.id)!;
  director = byId(memberWith("art_director")!.user.id)!;
  house = personas.find((p) => p.user.primaryRole === "brand_rep" && p.brand?.id === fx.project.brief?.brand.id)!;
  expect(house, "a demo persona representing the brief's house").toBeTruthy();
});

test("A · a house writes a brief, the AI drafts the project plan, the house approves and publishes", async ({ page, context }) => {
  test.setTimeout(240_000);
  await signInContext(context, house.user.handle);
  await page.goto("/studio/briefs/new");
  const title = `QA capsule ${stamp}`;
  await page.getByRole("textbox", { name: "Title" }).fill(title);
  await page.getByRole("textbox", { name: "Summary" }).fill("Three pieces for a spring capsule in Margilan ikat.");
  await page.getByRole("textbox", { name: "Creative direction" }).fill("Ikat as architecture: strong verticals, matte finishes.");
  await page.getByRole("textbox", { name: "Target audience" }).fill("Urban women 25–40 who buy local craft.");
  await page.getByRole("textbox", { name: "Requirements" }).fill("One dress, one coat, one accessory.");
  await page.getByRole("textbox", { name: "Deliverables" }).fill("Approved 3D versions of each piece.");
  await page.getByLabel("Submission deadline").fill("2027-02-28");
  await page.getByRole("radiogroup", { name: "Opportunity" }).getByRole("radio").last().check({ force: true });
  await page.getByRole("button", { name: "Save draft" }).click();
  await page.waitForURL(/[?&]draft=/);

  await page.getByRole("button", { name: "Draft a plan with AI" }).click({ timeout: 60_000 });
  await expect(page.getByText(/Test double — not a real AI answer/).first()).toBeVisible({ timeout: 120_000 });
  await page.getByRole("button", { name: "Approve plan" }).click();
  await page.waitForURL(/\/briefs\/[^/?#]+$/, { timeout: 60_000 });
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();

  // Published: visible to anyone on the briefs list.
  const anon = await newApi();
  const list = await anon.get("/briefs");
  expect(await list.text()).toContain(title);
  await anon.dispose();
});

test("B1 · the designer edits the garment in the atelier and saves a version", async ({ page, context }) => {
  test.setTimeout(180_000);
  await signInContext(context, designer.user.handle);
  await page.goto(`/projects/${fx.project.id}/atelier/${fx.design.id}`);
  const api = await apiAs(designer.user.handle);
  const before = await json<VersionSummary[]>(await api.get(`/api/designs/${fx.design.id}/versions`));
  const exposure = page.getByRole("slider", { name: "Exposure" });
  await exposure.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.getByRole("button", { name: "Save version", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Design note").fill(`QA ${stamp}: brighter lookbook light`);
  await dialog.getByRole("button", { name: /^Save V\d+$/ }).click();
  await expect(dialog).toBeHidden({ timeout: 60_000 });
  await expect.poll(async () => (await json<VersionSummary[]>(await api.get(`/api/designs/${fx.design.id}/versions`))).length).toBe(before.length + 1);
  const after = await json<VersionSummary[]>(await api.get(`/api/designs/${fx.design.id}/versions`));
  saved = after.find((v) => !before.some((b) => b.id === v.id))!;
  expect(saved.author.id).toBe(designer.user.id);
  await api.dispose();
});

test("B2 · the designer requests sign-off from the art director", async () => {
  // Through the API: the request dialog's UI is covered by the workspace suite; this step only needs the review.
  const api = await apiAs(designer.user.handle);
  review = await json<ReviewDTO>(
    await api.post(`/api/designs/${fx.design.id}/reviews`, {
      data: { versionId: saved.id, title: `QA ${stamp}: lookbook light`, message: "Brighter light for the lookbook.", reviewerIds: [director.user.id] },
    }),
    201,
  );
  expect(review.status).toBe("open");
  expect(review.criteria.length, "a brief project reviews against the brief's criteria").toBeGreaterThan(0);
  await api.dispose();
});

test("B3 · the AI Creative Director reviews the version against the brief", async ({ page, context }) => {
  test.setTimeout(180_000);
  await signInContext(context, designer.user.handle);
  await page.goto(`/projects/${fx.project.id}/atelier/${fx.design.id}`);
  // Retry until hydration has wired the tabs (first compile on the dev server).
  await expect(async () => {
    await page.getByRole("tab", { name: "AI" }).click();
    await expect(page.getByRole("tab", { name: "AI" })).toHaveAttribute("aria-selected", "true", { timeout: 1000 });
  }).toPass({ timeout: 30_000 });
  const panel = page.getByRole("tabpanel", { name: "AI" });
  await panel.getByRole("button", { name: AI_RUN.replace("{number}", String(saved.number)) }).click({ timeout: 60_000 });
  await expect(panel.getByText(/Test double — not a real AI answer/)).toBeVisible({ timeout: 120_000 });
  await expect(panel.getByText("Visual review — not a manufacturing or fit validation.")).toBeVisible();
});

test("B4 · the art director scores the brief's criteria and approves", async ({ page, context }) => {
  await signInContext(context, director.user.handle);
  await page.goto(`/projects/${fx.project.id}/reviews/${review.id}`);
  const scores = page.getByRole("radiogroup", { name: /^Score for / });
  await expect(scores).toHaveCount(review.criteria.length);
  for (let i = 0; i < review.criteria.length; i++) await scores.nth(i).getByRole("radio", { name: "4 of 5" }).check({ force: true });
  await page.getByRole("textbox", { name: "Summary" }).fill("Light now reads as matte daylight; ready for the lookbook.");
  await page.getByRole("button", { name: "Approve" }).click();

  const api = await apiAs(director.user.handle);
  // GET /api/reviews/:id → { review, evidence } (evidence recorded by the decision).
  type ReviewRead = { review: ReviewDTO; evidence: EvidenceDTO[] };
  await expect.poll(async () => (await json<ReviewRead>(await api.get(`/api/reviews/${review.id}`))).review.status, { timeout: 30_000 }).toBe("approved");
  const decided = await json<ReviewRead>(await api.get(`/api/reviews/${review.id}`));
  expect(decided.review.decisions.at(-1)?.reviewer.id).toBe(director.user.id);
  expect(decided.review.decisions.at(-1)?.criteriaScores.every((s) => s.score === 4)).toBe(true);
  // Evidence only from the verifiable event: the designer is credited on the approved version.
  const mine = decided.evidence.filter((e) => e.user.id === designer.user.id);
  expect(mine.length, "approval records evidence for the credited designer").toBeGreaterThan(0);
  expect(mine.every((e) => e.kind === "approved_version" && e.verifier?.id === director.user.id && e.version?.id === saved.id)).toBe(true);
  await api.dispose();
});

test("B5 · the approval becomes verified evidence on the designer's Folio, redacted for people outside the project", async ({ page }) => {
  // Signed out: the brief project is not visible, so the new item shows who verified it and the criteria scores,
  // but not the project's details or version (privacy before proof).
  await page.goto(`/u/${designer.user.handle}`);
  const ledger = page.getByRole("region", { name: /Evidence/ }).or(page.locator("#evidence")).first();
  await expect(ledger).toContainText("Approved version");
  await expect(ledger).toContainText(director.user.name);
  await expect(ledger).toContainText("4 of 5");
  await expect(ledger).not.toContainText(fx.project.title);
});

test("B5b · the designer sees the full evidence item, with the approved version", async ({ page, context }) => {
  await signInContext(context, designer.user.handle);
  await page.goto(`/u/${designer.user.handle}`);
  const ledger = page.getByRole("region", { name: /Evidence/ }).or(page.locator("#evidence")).first();
  await expect(ledger).toContainText(`V${saved.number}`);
  await expect(ledger).toContainText(director.user.name);
});

test("B6 · the house finds the designer through talent search", async ({ page, context }) => {
  await signInContext(context, house.user.handle);
  await page.goto("/studio/talent");
  await expect(page.getByRole("link", { name: designer.user.name })).toBeVisible();
});
