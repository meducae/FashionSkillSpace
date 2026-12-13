/**
 * Loading / empty / error states and recovery (brief §13; release checklist B4, B13). Failures are injected with
 * Playwright route interception and offline emulation; each test checks the honest error state and the way back.
 * Writes data (drafts, a project): QA server only.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import type { ProjectDetail } from "../src/contracts/domain";
import { test, expect } from "./support/test";
import { changePartColour } from "./support/studio";
import { needs } from "./support/features";
import { requiresMutations } from "./support/env";
import { apiAs, findProject, json, listPersonas, newApi, signInContext, type Persona, type ProjectFixture } from "./support/api";

const ROOT = path.resolve(__dirname, "..");
const ws = JSON.parse(readFileSync(path.join(ROOT, "messages/en/workspace.json"), "utf8")) as Record<string, Record<string, string>>;
const pr = JSON.parse(readFileSync(path.join(ROOT, "messages/en/project.json"), "utf8")) as Record<string, Record<string, string>>;

let fx: ProjectFixture;
let designer: Persona;
let url: string;

test.beforeAll(async () => {
  needs("demoLogin", "workspace", "projectPage");
  requiresMutations();
  fx = await findProject("brief");
  const anon = await newApi();
  const personas = await listPersonas(anon);
  await anon.dispose();
  const member = fx.project.members.find((m) => m.roles.includes("designer") && personas.some((p) => p.user.id === m.user.id))!;
  designer = personas.find((p) => p.user.id === member.user.id)!;
  url = `/projects/${fx.project.id}/atelier/${fx.design.id}`;
});

/** An unsaved edit through the basic path (a part's colour); exposure is advanced in UX v3. */
async function nudgeExposure(page: import("@playwright/test").Page) {
  await changePartColour(page, "Body");
}

test("a draft that fails to save says so and recovers with Retry", async ({ page, context, pageErrors }) => {
  pageErrors.allow(/status of 500|HTTP 500 .*\/drafts\//);
  await signInContext(context, designer.user.handle);
  await page.goto(url);
  let fail = true;
  await page.route("**/api/designs/*/drafts/**", (route) =>
    fail && route.request().method() === "PUT"
      ? route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: { code: "internal", message: "injected" } }) })
      : route.continue(),
  );
  await nudgeExposure(page);
  await expect(page.getByText(ws.saveState.error).first()).toBeVisible({ timeout: 20_000 });
  fail = false;
  await page.getByRole("button", { name: ws.saveState.retry }).first().click();
  await expect(page.getByText(/Draft saved/).first()).toBeVisible({ timeout: 20_000 });
});

test("offline: edits are kept and sync when the connection returns", async ({ page, context, pageErrors }) => {
  pageErrors.allow(/ERR_INTERNET_DISCONNECTED|Failed to fetch|status of 5\d\d/);
  await signInContext(context, designer.user.handle);
  await page.goto(url);
  await page.waitForLoadState("networkidle");
  await context.setOffline(true);
  await nudgeExposure(page);
  await expect(page.getByText(ws.saveState.offline).first()).toBeVisible({ timeout: 20_000 });
  await context.setOffline(false);
  await expect(page.getByText(/Draft saved/).first()).toBeVisible({ timeout: 30_000 });
});

test("recent history browses offline: versions are sent with the page, the workspace stays usable", async ({ page, context, pageErrors }) => {
  // The atelier preloads the 24 most recent version states (workspace/server/load.ts), so "errors.versionLoad" is
  // unreachable with seeded data; what matters to a user on a bad connection is that browsing still works.
  pageErrors.allow(/ERR_INTERNET_DISCONNECTED|Failed to fetch/);
  await signInContext(context, designer.user.handle);
  await page.goto(url);
  await page.waitForLoadState("networkidle");
  await context.setOffline(true);
  const timeline = page.getByRole("region", { name: "Version timeline" });
  const v1 = timeline.getByRole("button", { name: /^V1 by / }).first();
  await v1.click();
  await expect(v1).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(ws.errors.versionLoad)).toHaveCount(0);
  await expect(page.getByRole("region", { name: ws.viewport.label })).toBeVisible();
  await context.setOffline(false);
});

test("an empty project offers its first action instead of a blank page", async ({ page, context }) => {
  await signInContext(context, designer.user.handle);
  const api = await apiAs(designer.user.handle);
  const project = await json<ProjectDetail>(
    await api.post("/api/projects", { data: { title: `QA empty ${Date.now().toString(36)}`, description: "", visibility: "private", myRoles: ["designer"] } }),
    201,
  );
  await api.dispose();
  await page.goto(`/projects/${project.id}`);
  await expect(page.getByRole("heading", { level: 1, name: project.title })).toBeVisible();
  await expect(page.getByText(pr.line.emptyTitle)).toBeVisible();
  // UX v3: the first action leads to the garment builder for this project (or to uploading your own 3D garment)
  await expect(page.locator(`main a[href^="/create?project=${project.id}"]`).first(), "the empty line leads to the builder for this project").toBeVisible();
});
