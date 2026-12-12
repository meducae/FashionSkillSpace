/**
 * AI in the workflow (brief §05, §17; architecture §6). The QA server runs atelier-ai's labelled test double, so a
 * run is deterministic and can never pass as real output: every run must show the "Test double" banner and record
 * model "test-double". A proposal is previewed and accepted as a NEW version authored by the human, with the run
 * recorded as provenance. `QA_AI=missing npx playwright test e2e/ai.spec.ts` checks the explicit unavailable state.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import type { AiRunDTO, VersionDetail, VersionSummary } from "../src/contracts/domain";
import { AI_STEP_KEYS } from "../src/contracts/ai";
import { test, expect } from "./support/test";
import { needs } from "./support/features";
import { requiresMutations } from "./support/env";
import { apiAs, findProject, json, listPersonas, newApi, signInContext, type Persona, type ProjectFixture } from "./support/api";

const ROOT = path.resolve(__dirname, "..");
const ai = JSON.parse(readFileSync(path.join(ROOT, "messages/en/ai.json"), "utf8")) as {
  testDouble: string;
  cd: Record<string, string>;
  unavailable: { title: string; reasons: Record<string, string> };
};
const fill = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ""));

let fx: ProjectFixture;
let designer: Persona;
let url: string;

test.describe("AI Creative Director", () => {
  test.beforeAll(async () => {
    needs("demoLogin", "projectsApi", "workspace", "aiApi", "ai");
    fx = await findProject("brief");
    const api = await newApi();
    const personas = await listPersonas(api);
    await api.dispose();
    const member = fx.project.members.find((m) => m.roles.includes("designer") && personas.some((p) => p.user.id === m.user.id))!;
    designer = personas.find((p) => p.user.id === member.user.id)!;
    url = `/projects/${fx.project.id}/atelier/${fx.design.id}`;
  });

  test("a review runs on real steps, is labelled as a test double, and an accepted proposal becomes an attributed version", async ({ page, context }) => {
    test.skip(process.env.QA_AI === "real" || process.env.QA_AI === "missing", "needs the test double");
    requiresMutations();
    test.setTimeout(240_000);
    await signInContext(context, designer.user.handle);
    await page.goto(url);
    const api = await apiAs(designer.user.handle);
    const before = await json<VersionSummary[]>(await api.get(`/api/designs/${fx.design.id}/versions`));
    const head = before.filter((v) => v.alternativeId === fx.head.alternativeId).at(-1)!;

    // Retry until hydration has wired the tabs (first compile on the dev server).
    await expect(async () => {
      await page.getByRole("tab", { name: "AI" }).click();
      await expect(page.getByRole("tab", { name: "AI" })).toHaveAttribute("aria-selected", "true", { timeout: 1000 });
    }).toPass({ timeout: 30_000 });
    const panel = page.getByRole("tabpanel", { name: "AI" });
    // The AI panel compiles on first open under `next dev`; allow for it.
    await panel.getByRole("button", { name: fill(ai.cd.run, { number: head.number }) }).click({ timeout: 60_000 });

    // Honest labelling: the double is announced, never presented as real AI output.
    await expect(panel.getByText(ai.testDouble)).toBeVisible({ timeout: 120_000 });

    const runs = await json<{ runs: AiRunDTO[] }>(await api.get(`/api/ai/runs?designId=${fx.design.id}`));
    const run = runs.runs[0];
    expect(run.model).toBe("test-double");
    expect(run.status).toBe("succeeded");
    const keys = run.steps.map((s) => s.key);
    expect(keys.every((k) => (AI_STEP_KEYS as readonly string[]).includes(k)), `unknown step keys: ${keys}`).toBe(true);
    expect(keys.indexOf("output")).toBeGreaterThan(keys.indexOf("dispatch"));

    // Preview in the scene, then accept.
    const preview = panel.getByRole("button", { name: ai.cd.preview }).first();
    await preview.click();
    await expect(panel.getByRole("button", { name: ai.cd.stopPreview }).first()).toBeVisible();
    await panel.getByRole("button", { name: ai.cd.accept }).first().click();
    const confirm = page.getByRole("alertdialog").or(page.getByRole("dialog"));
    await confirm.getByRole("button", { name: ai.cd.acceptConfirm }).click();

    await expect.poll(async () => (await json<VersionSummary[]>(await api.get(`/api/designs/${fx.design.id}/versions`))).length, { timeout: 30_000 }).toBe(before.length + 1);
    const after = await json<VersionSummary[]>(await api.get(`/api/designs/${fx.design.id}/versions`));
    const created = after.find((v) => !before.some((b) => b.id === v.id))!;
    expect(created.origin).toBe("ai_proposal");
    expect(created.aiRunId).toBe(run.id);
    expect(created.author.handle, "the human who accepted is the author; AI is a tool").toBe(designer.user.handle);
    expect(created.parentId).toBe(head.id);
    const detail = await json<VersionDetail>(await api.get(`/api/versions/${created.id}`));
    expect(detail.integrity).toBe("verified");
    expect(detail.changes.length, "an accepted proposal changes the design").toBeGreaterThan(0);
    // The panel moves on to the new head; the timeline keeps the provenance marker on the accepted version.
    const card = page.getByRole("region", { name: "Version timeline" }).getByRole("button", { name: new RegExp(`^V${created.number} by `) });
    await expect(card).toBeVisible();
    await expect(page.getByRole("region", { name: "Version timeline" }).getByRole("img", { name: "AI proposal accepted" }).first()).toBeVisible();
    await api.dispose();
  });

  test("with the AI unavailable the panel says so and offers no fake answer", async ({ page, context }) => {
    test.skip(process.env.QA_AI !== "missing", "run with QA_AI=missing (server started with a missing Codex binary)");
    await signInContext(context, designer.user.handle);
    await page.goto(url);
    // Retry until hydration has wired the tabs (first compile on the dev server).
    await expect(async () => {
      await page.getByRole("tab", { name: "AI" }).click();
      await expect(page.getByRole("tab", { name: "AI" })).toHaveAttribute("aria-selected", "true", { timeout: 1000 });
    }).toPass({ timeout: 30_000 });
    const panel = page.getByRole("tabpanel", { name: "AI" });
    await expect(panel.getByText(ai.unavailable.title)).toBeVisible({ timeout: 30_000 });
    await expect(panel.getByText(ai.unavailable.reasons.codex_missing)).toBeVisible();
    await expect(panel.getByText(ai.testDouble)).toHaveCount(0);
  });
});
