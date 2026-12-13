/**
 * Studio home (redesign §16 step 2: "discovers or creates a project"). A designer creates a project without a brief
 * from the studio; it lands on the project page, is theirs, stays private by default and survives a refresh.
 * Writes data: QA server only.
 */
import type { ProjectSummary } from "../src/contracts/domain";
import { test, expect } from "./support/test";
import { needs } from "./support/features";
import { requiresMutations } from "./support/env";
import { apiAs, json, listPersonas, newApi, signInContext } from "./support/api";

test("a designer creates a project without a brief from the studio", async ({ page, context }) => {
  needs("demoLogin", "studio", "projectPage");
  requiresMutations();
  const anon = await newApi();
  const designer = (await listPersonas(anon)).find((p) => p.user.primaryRole === "designer" && p.brand === null)!;
  await anon.dispose();

  await signInContext(context, designer.user.handle);
  await page.goto("/studio");
  await page.getByRole("button", { name: "New project" }).first().click();
  const dialog = page.getByRole("dialog", { name: "New project" });
  await expect(dialog).toBeVisible();
  const title = `QA studio project ${Date.now().toString(36)}`;
  await dialog.getByRole("textbox", { name: "Title" }).fill(title);
  await dialog.getByRole("textbox", { name: "Description" }).fill("Colour studies for a spring capsule.");
  await dialog.getByRole("button", { name: "Create project" }).click();

  await page.waitForURL(/\/projects\/[^/?#]+$/, { timeout: 30_000 });
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  const projectId = new URL(page.url()).pathname.split("/").pop()!;

  const api = await apiAs(designer.user.handle);
  const mine = await json<ProjectSummary[]>(await api.get("/api/projects"));
  const created = mine.find((p) => p.id === projectId);
  expect(created, "the new project is in the designer's projects").toBeTruthy();
  expect(created!.brief).toBeNull();
  expect(created!.members.find((m) => m.user.id === designer.user.id)?.isOwner).toBe(true);
  expect(created!.visibility, "private by default (architecture §5)").toBe("private");
  await api.dispose();

  await page.goto("/studio");
  await expect(page.getByRole("link", { name: new RegExp(title) }).first()).toBeVisible();
  await page.reload();
  await expect(page.getByRole("link", { name: new RegExp(title) }).first(), "still there after refresh").toBeVisible();
});
