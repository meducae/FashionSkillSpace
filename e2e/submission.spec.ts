/**
 * Workflow step 9b (redesign brief §16): a team submits its work to the brief; the house sees exactly the chosen
 * versions and can decide. The advisory brief check (D-017) never blocks submission. Writes data: QA server only.
 */
import { test, expect } from "./support/test";
import { needs } from "./support/features";
import { requiresMutations } from "./support/env";
import type { SubmissionDTO } from "../src/contracts/domain";
import { apiAs, findProject, json, listPersonas, newApi, signInContext, type Persona, type ProjectFixture } from "./support/api";

test.describe.configure({ mode: "serial" });

let fx: ProjectFixture;
let designer: Persona;
let house: Persona;
let briefId: string;
const statement = `QA submission ${Date.now().toString(36)}: the city dress in madder shell, answering brand identity and wearability.`;

test.beforeAll(async () => {
  needs("demoLogin", "brief", "projectsApi");
  requiresMutations();
  fx = await findProject("brief");
  briefId = fx.project.brief!.id;
  const anon = await newApi();
  const personas = await listPersonas(anon);
  await anon.dispose();
  const member = fx.project.members.find((m) => m.roles.includes("designer") && personas.some((p) => p.user.id === m.user.id))!;
  designer = personas.find((p) => p.user.id === member.user.id)!;
  house = personas.find((p) => p.user.primaryRole === "brand_rep" && p.brand?.id === fx.project.brief!.brand.id)!;
});

test("the team submits chosen versions with a statement; the advisory check never blocks", async ({ page, context }) => {
  test.setTimeout(180_000);
  await signInContext(context, designer.user.handle);
  await page.goto(`/briefs/${briefId}#submit`);
  const section = page.getByRole("region", { name: /Submit your team/ });
  await expect(section).toBeVisible();
  const submit = section.getByRole("button", { name: /^Submit to / });
  const version = section.getByRole("checkbox").first();
  // The form may preselect approved versions. With none chosen, Submit must be disabled.
  if (!(await version.isChecked())) {
    await expect(submit, "nothing chosen yet").toBeDisabled();
    // Keyboard, as a person using the keyboard would (and robust to how the checkbox is wrapped).
    await version.focus();
    await page.keyboard.press("Space");
  }
  await expect(version).toBeChecked();
  await section.getByRole("textbox", { name: "Statement" }).fill(statement);

  // The advisory brief check (D-017) runs (test double on the QA server), says it is advisory, and never blocks.
  await expect(page.getByText("Advisory — it never blocks your submission and creates no evidence.").first()).toBeVisible();
  const check = page.getByRole("button", { name: "Check against the brief" }).first();
  await expect(check, "the brief check is offered before submitting").toBeVisible();
  await check.click();
  await expect(page.getByText(/Test double — not a real AI answer/).first()).toBeVisible({ timeout: 120_000 });
  await expect(submit, "the check never blocks submission").toBeEnabled();
  await submit.click();

  // Persisted: the team reads its own submission through the API.
  const team = await apiAs(designer.user.handle);
  await expect
    .poll(async () => (await json<SubmissionDTO[]>(await team.get(`/api/briefs/${briefId}/submissions`))).some((x) => x.statement === statement), { timeout: 30_000 })
    .toBe(true);
  await team.dispose();
});

test("the house sees the submission and can shortlist or select it", async ({ page, context }) => {
  const hq = await apiAs(house.user.handle);
  const forHouse = await json<SubmissionDTO[]>(await hq.get(`/api/briefs/${briefId}/submissions`));
  await hq.dispose();
  expect(forHouse.some((x) => x.statement === statement), "the house's API lists the submission").toBe(true);
  await signInContext(context, house.user.handle);
  await page.goto(`/briefs/${briefId}`);
  const decide = page.getByRole("button", { name: /Shortlist|Select/ });
  const entry = page
    .locator("article, li, section, div")
    .filter({ hasText: statement.slice(0, 40) })
    .filter({ has: decide })
    .last();
  await expect(entry, "the submission with its decision actions").toBeVisible();
});

test("people outside the team and the house do not see the submission statement", async ({ page }) => {
  await page.goto(`/briefs/${briefId}`);
  await expect(page.locator("body")).not.toContainText(statement.slice(0, 40));
});
