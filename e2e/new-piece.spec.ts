/**
 * Workflow step 4 (redesign brief §16): "selects or imports a supported garment", through the project page's
 * "New piece" dialog. A library garment becomes a new piece with V1 (origin "import"); an invalid file shows its specific
 * help and creates nothing. Writes data: QA server only.
 */
import type { DesignSummary, VersionSummary } from "../src/contracts/domain";
import { test, expect } from "./support/test";
import { needs } from "./support/features";
import { requiresMutations } from "./support/env";
import { apiAs, findProject, json, listPersonas, newApi, signInContext, type Persona, type ProjectFixture } from "./support/api";


let fx: ProjectFixture;
let designer: Persona;

test.beforeAll(async () => {
  needs("demoLogin", "projectPage", "uploads");
  requiresMutations();
  fx = await findProject("brief");
  const anon = await newApi();
  const personas = await listPersonas(anon);
  await anon.dispose();
  const member = fx.project.members.find((m) => m.roles.includes("designer") && personas.some((p) => p.user.id === m.user.id))!;
  designer = personas.find((p) => p.user.id === member.user.id)!;
});

async function openDialog(page: import("@playwright/test").Page) {
  await page.goto(`/projects/${fx.project.id}`);
  await page.getByRole("button", { name: "New piece" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Start a new piece" });
  await expect(dialog).toBeVisible();
  return dialog;
}

test("a library garment becomes a new piece with its first version", async ({ page, context }) => {
  await signInContext(context, designer.user.handle);
  const api = await apiAs(designer.user.handle);
  const before = await json<DesignSummary[]>(await api.get(`/api/projects/${fx.project.id}/designs`));

  const dialog = await openDialog(page);
  const name = `QA wrap ${Date.now().toString(36)}`;
  await dialog.getByRole("textbox", { name: "Name" }).fill(name);
  await dialog.getByRole("grid", { name: "From the library" }).getByRole("row").first().click();
  await dialog.getByRole("button", { name: "Create piece" }).click();
  await expect(dialog).toBeHidden({ timeout: 60_000 });

  await expect.poll(async () => (await json<DesignSummary[]>(await api.get(`/api/projects/${fx.project.id}/designs`))).length).toBe(before.length + 1);
  const created = (await json<DesignSummary[]>(await api.get(`/api/projects/${fx.project.id}/designs`))).find((d) => d.title === name);
  expect(created, "the new piece is listed").toBeTruthy();
  const versions = await json<VersionSummary[]>(await api.get(`/api/designs/${created!.id}/versions`));
  expect(versions).toHaveLength(1);
  expect(versions[0].origin).toBe("import");
  expect(versions[0].author.id).toBe(designer.user.id);
  await api.dispose();
});

test("an invalid file shows its specific help and creates nothing", async ({ page, context, pageErrors }) => {
  pageErrors.allow(/status of 4\d\d/); // the rejected upload is logged by the browser
  await signInContext(context, designer.user.handle);
  const api = await apiAs(designer.user.handle);
  const before = await json<DesignSummary[]>(await api.get(`/api/projects/${fx.project.id}/designs`));

  const dialog = await openDialog(page);
  await dialog.getByRole("textbox", { name: "Name" }).fill("QA not a garment");
  await dialog.getByRole("tab", { name: "Import a file" }).click();
  await dialog.locator('input[type="file"]').setInputFiles({
    name: "not-a-garment.glb",
    mimeType: "model/gltf-binary",
    buffer: Buffer.from("this is not a 3D file\n".repeat(40)),
  });
  await dialog.getByRole("button", { name: "Create piece" }).click();
  // The dialog explains this specific failure (not a generic "upload failed").
  await expect(dialog.getByRole("alert")).toContainText(/glTF/i, { timeout: 30_000 });
  await expect(dialog.getByRole("alert")).toContainText(/GLB/);
  const after = await json<DesignSummary[]>(await api.get(`/api/projects/${fx.project.id}/designs`));
  expect(after.length, "nothing was created").toBe(before.length);
  await api.dispose();
});
