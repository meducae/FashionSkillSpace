/**
 * Loading, empty and error states (release checklist B4). The app's own data views render on the server; the browser
 * calls the API for actions. Each action is failed on purpose (Playwright route interception, 500) and must say so in
 * words, keep the user's input and work again once the network recovers. Plus a slow network into the 3D atelier and
 * a brand-new account's empty Studio. Writes data: QA server only.
 */
import { DEMO } from "../src/seed/content";
import { test, expect } from "./support/test";
import { needs } from "./support/features";
import { ORIGIN_HEADERS, requiresMutations } from "./support/env";
import { newApi, signInContext } from "./support/api";

const h = (id: string) => id.replace(/^u-/, "");
const FAIL = { status: 500, contentType: "application/json", body: JSON.stringify({ error: { code: "internal", message: "injected" } }) };

test.describe("failure, slow and empty states", () => {
  test.beforeEach(({ pageErrors }) => {
    requiresMutations();
    pageErrors.allow(/status of 500|HTTP 500 /);
  });

  test("New project: a failed create says so, keeps the title and succeeds on retry", async ({ page, context }) => {
    needs("studio");
    await signInContext(context, h(DEMO.designer));
    await page.goto("/studio");
    await page.getByRole("button", { name: "New project" }).first().click();
    const dialog = page.getByRole("dialog");
    const title = `QA retry ${Date.now().toString(36)}`;
    await dialog.getByRole("textbox", { name: "Title" }).fill(title);
    let fail = true;
    await page.route("**/api/projects", (route) => (fail && route.request().method() === "POST" ? route.fulfill(FAIL) : route.continue()));
    await dialog.getByRole("button", { name: "Create project" }).click();
    await expect(dialog.getByText("Could not create the project. Please try again.")).toBeVisible();
    await expect(dialog.getByRole("textbox", { name: "Title" }), "the title is kept").toHaveValue(title);
    fail = false;
    await dialog.getByRole("button", { name: "Create project" }).click();
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible({ timeout: 30_000 });
  });

  test("Talent: a failed shortlist says so and leaves the candidate unshortlisted", async ({ page, context }) => {
    needs("studio");
    await signInContext(context, h(DEMO.talentLead));
    await page.goto(`/studio/talent?brief=${DEMO.talentBrief}`);
    const shortlist = page.getByRole("button", { name: "Shortlist", exact: true }).first();
    test.skip(!(await shortlist.isVisible().catch(() => false)), "no candidate can be shortlisted on this seed");
    await page.route("**/api/briefs/*/shortlist**", (route) => (route.request().method() === "GET" ? route.continue() : route.fulfill(FAIL)));
    await shortlist.click();
    await expect(page.getByText("Could not update the shortlist.").first()).toBeVisible();
    await expect(shortlist, "still offered, not shown as shortlisted").toBeVisible();
  });

  test("Brief: a failed submission says so and keeps the statement", async ({ page, context }) => {
    needs("brief");
    await signInContext(context, h(DEMO.designer));
    await page.goto(`/briefs/${DEMO.brief}#submit`);
    const section = page.getByRole("region", { name: /Submit your team/ });
    test.skip(!(await section.isVisible().catch(() => false)), "no submit section for this persona on this seed");
    const version = section.getByRole("checkbox").first();
    if (!(await version.isChecked())) {
      await version.focus();
      await page.keyboard.press("Space");
    }
    const statement = `QA failure check ${Date.now().toString(36)}`;
    await section.getByRole("textbox", { name: "Statement" }).fill(statement);
    await page.route("**/api/briefs/*/submissions", (route) => (route.request().method() === "POST" ? route.fulfill(FAIL) : route.continue()));
    await section.getByRole("button", { name: /^Submit to / }).click();
    await expect(page.getByText("Could not submit. Please try again.").first()).toBeVisible();
    await expect(section.getByRole("textbox", { name: "Statement" }), "the statement is kept").toHaveValue(statement);
  });

  test("slow network: the atelier shows progress and then the garment", async ({ page, context }) => {
    needs("engine");
    await signInContext(context, h(DEMO.designer));
    const cdp = await context.newCDPSession(page);
    await cdp.send("Network.enable");
    // ~ a weak 3G link: 400 ms latency, 1.5 Mbit/s down
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 400, downloadThroughput: (1.5 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
    const started = Date.now();
    await page.goto(`/projects/${DEMO.project}/atelier/${DEMO.mainPiece}`, { timeout: 120_000 });
    const viewport = page.getByRole("region", { name: "3D viewport" });
    const progress = page.getByRole("progressbar").or(viewport.getByRole("status")).first();
    const sawProgress = await progress.waitFor({ state: "visible", timeout: 20_000 }).then(() => true, () => false);
    await expect(viewport.getByRole("status"), "the garment arrives").toHaveCount(0, { timeout: 120_000 });
    await expect(viewport.locator("canvas")).toBeVisible();
    test.info().annotations.push({ type: "slow network", description: `progress shown: ${sawProgress}; ready after ${((Date.now() - started) / 1000).toFixed(1)} s` });
    expect(sawProgress, "a loading state is visible while the garment downloads").toBe(true);
  });

  test("a brand-new account sees empty states that point somewhere", async ({ page, context }) => {
    needs("auth", "studio");
    const handle = `qa${Date.now().toString(36)}`;
    const api = await newApi();
    const res = await api.post("/api/auth/signup", {
      data: { name: "QA Empty", handle, email: `${handle}@example.com`, password: "a-long-enough-password", primaryRole: "designer" },
      headers: ORIGIN_HEADERS,
    });
    expect([200, 201], `signup: ${await res.text()}`).toContain(res.status());
    const cookies = (await api.storageState()).cookies;
    await api.dispose();
    await context.addCookies(cookies);
    await page.goto("/studio");
    await expect(page.getByText("You are not part of a project yet.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Find a brief to work on" })).toBeVisible();
    await expect(page.getByText("Nothing is waiting for you.")).toBeVisible();
  });
});
