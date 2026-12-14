/**
 * Starting a piece from a project (UX v3 / D-022). The project's "Create a garment" leads to the garment builder with
 * the project chosen; "Upload your own 3D garment" is the second path (a GLB from CLO 3D, Marvelous Designer…), and a
 * file that is not a garment is refused with its specific reason and creates nothing. Writes data: QA server only.
 */
import type { DesignSummary, VersionSummary } from "../src/contracts/domain";
import { test, expect } from "./support/test";
import { needs } from "./support/features";
import { requiresMutations } from "./support/env";
import { apiAs, findProject, json, listPersonas, newApi, signInContext, type Persona, type ProjectFixture } from "./support/api";

let fx: ProjectFixture;
let designer: Persona;

test.beforeAll(async () => {
  needs("demoLogin", "projectPage", "uploads", "create");
  requiresMutations();
  fx = await findProject("brief");
  const anon = await newApi();
  const personas = await listPersonas(anon);
  await anon.dispose();
  const member = fx.project.members.find((m) => m.roles.includes("designer") && personas.some((p) => p.user.id === m.user.id))!;
  designer = personas.find((p) => p.user.id === member.user.id)!;
});

test("the project's Create a garment opens the builder for this project, and the piece lands there with one version", async ({ page, context }) => {
  await signInContext(context, designer.user.handle);
  const api = await apiAs(designer.user.handle);
  const before = await json<DesignSummary[]>(await api.get(`/api/projects/${fx.project.id}/designs`));

  await page.goto(`/projects/${fx.project.id}`);
  await page.locator(`main a[href^="/create?project=${fx.project.id}"]`).first().click();
  await page.waitForURL(/\/create\?/);
  await page.getByRole("button", { name: /Checked button-down shirt/ }).click();
  await page.getByRole("button", { name: "Next: Style" }).click();
  await page.getByRole("button", { name: "Next: Save" }).click();
  const name = `QA from project ${Date.now().toString(36)}`;
  await page.getByRole("textbox", { name: "Name" }).fill(name);
  // the project came with the link: it is already chosen
  await expect(page.getByRole("button", { name: /Project/ })).toContainText(fx.project.title.slice(0, 12));
  await page.getByRole("button", { name: "Create the 3D piece" }).click();
  await page.waitForURL(/\/atelier\//, { timeout: 60_000 });

  await expect.poll(async () => (await json<DesignSummary[]>(await api.get(`/api/projects/${fx.project.id}/designs`))).length).toBe(before.length + 1);
  const created = (await json<DesignSummary[]>(await api.get(`/api/projects/${fx.project.id}/designs`))).find((d) => d.title === name);
  expect(created, "the new piece is listed in the project").toBeTruthy();
  const versions = await json<VersionSummary[]>(await api.get(`/api/designs/${created!.id}/versions`));
  expect(versions).toHaveLength(1);
  expect(versions[0].author.id).toBe(designer.user.id);
  await api.dispose();
});

test("an uploaded file that is not a garment shows its specific help and creates nothing", async ({ page, context, pageErrors }) => {
  pageErrors.allow(/status of 4\d\d/); // the rejected upload is logged by the browser
  await signInContext(context, designer.user.handle);
  const api = await apiAs(designer.user.handle);
  const before = await json<DesignSummary[]>(await api.get(`/api/projects/${fx.project.id}/designs`));

  await page.goto(`/projects/${fx.project.id}`);
  await page.getByRole("button", { name: "Upload your own 3D garment" }).click();
  const dialog = page.getByRole("dialog", { name: "Upload your own 3D garment" });
  await expect(dialog).toBeVisible();
  await dialog.locator('input[type="file"]').setInputFiles({
    name: "not-a-garment.glb",
    mimeType: "model/gltf-binary",
    buffer: Buffer.from("this is not a 3D file\n".repeat(40)),
  });
  await dialog.getByRole("textbox", { name: "Name" }).fill("QA not a garment");
  await dialog.getByRole("button", { name: /Category/ }).click();
  await page.getByRole("option").first().click();
  await dialog.getByRole("button", { name: "Create piece" }).click();
  // The dialog explains this specific failure (not a generic "upload failed").
  await expect(dialog.getByRole("alert")).toContainText(/glTF/i, { timeout: 30_000 });
  await expect(dialog.getByRole("alert")).toContainText(/GLB/);
  const after = await json<DesignSummary[]>(await api.get(`/api/projects/${fx.project.id}/designs`));
  expect(after.length, "nothing was created").toBe(before.length);
  await api.dispose();
});
