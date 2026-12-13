/**
 * Authentication flows through the real UI (brief §13: authentication, validation, error states; architecture §5:
 * labelled demo personas). Strings come from messages/<locale>/*.json, so the spec follows copy changes.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { test, expect } from "./support/test";
import { needs } from "./support/features";
import { BASE_URL } from "./support/env";
import { listPersonas, newApi } from "./support/api";

const ROOT = path.resolve(__dirname, "..");
function msg(locale: string, ns: string, key: string, vars: Record<string, string | number> = {}): string {
  const data = JSON.parse(readFileSync(path.join(ROOT, `messages/${locale}/${ns}.json`), "utf8")) as Record<string, unknown>;
  const raw = key.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], data);
  if (typeof raw !== "string") throw new Error(`missing message ${locale}/${ns}.${key}`);
  return raw.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`));
}

test.describe("auth", () => {
  test.beforeEach(() => needs("auth", "demoLogin"));

  test("a wrong password shows a translated error and does not sign in", async ({ page, context, pageErrors }) => {
    pageErrors.allow(/status of 401/); // Chrome logs the rejected sign-in request itself
    await page.goto("/signin");
    await page.getByLabel(msg("en", "auth", "signin.email"), { exact: true }).fill("nobody-qa@example.com");
    await page.getByLabel(msg("en", "auth", "signin.password"), { exact: true }).fill("definitely-not-the-password");
    await page.getByRole("button", { name: msg("en", "auth", "signin.submit"), exact: true }).click();
    await expect(page.getByText(msg("en", "auth", "signin.errors.invalid"))).toBeVisible();
    expect((await context.cookies()).find((c) => c.name === "atelier_session"), "no session after a failed sign-in").toBeUndefined();
  });

  test("demo personas are labelled as demo access and one click signs in; sign-out ends the session", async ({ page, context }) => {
    const api = await newApi();
    const persona = (await listPersonas(api))[0];
    await api.dispose();

    await page.goto("/signin");
    await expect(page.getByRole("heading", { name: msg("en", "auth", "demo.title") })).toBeVisible();
    await page.getByRole("button", { name: msg("en", "auth", "demo.enterAs", { name: persona.user.name }) }).click();
    await expect
      .poll(async () => (await context.cookies()).some((c) => c.name === "atelier_session" && c.httpOnly), { timeout: 15_000 })
      .toBe(true);
    await page.waitForURL((u) => !u.pathname.startsWith("/signin"));

    const viewerOf = async () =>
      ((await (await context.request.get(`${BASE_URL}/api/me`)).json()) as { viewer: { handle: string } | null }).viewer;
    expect((await viewerOf())?.handle).toBe(persona.user.handle);

    const out = await context.request.post(`${BASE_URL}/api/auth/signout`, { headers: { Origin: BASE_URL } });
    expect(out.ok(), `sign-out → ${out.status()}`).toBe(true);
    expect(await viewerOf(), "signed out").toBeNull();
  });

  for (const locale of ["en", "ru", "uz"] as const) {
    test(`sign-up: a taken handle is reported on the handle field, translated (${locale})`, async ({ page, context, pageErrors }) => {
      pageErrors.allow(/status of 409/); // Chrome logs the rejected sign-up request itself
      const api = await newApi();
      const taken = (await listPersonas(api))[0].user.handle;
      await api.dispose();
      await context.addCookies([{ name: "ATELIER_LOCALE", value: locale, url: BASE_URL }]);

      await page.goto("/signup");
      await page.getByLabel(msg(locale, "auth", "signup.name"), { exact: true }).fill("QA Probe");
      const handle = page.getByLabel(msg(locale, "auth", "signup.handle"), { exact: true });
      await handle.fill(taken);
      await page.getByLabel(msg(locale, "auth", "signup.email"), { exact: true }).fill(`qa-${locale}-${Date.now()}@example.com`);
      await page.getByLabel(msg(locale, "auth", "signup.password"), { exact: true }).fill("a-long-enough-password");
      const radios = page.getByRole("radio");
      // React Aria renders the radio input visually hidden inside its label: click the label, as a person would.
      if ((await radios.count()) > 0 && !(await radios.first().isChecked())) {
        await page.locator("label", { has: radios.first() }).first().click();
        await expect(radios.first()).toBeChecked();
      }
      await page.getByRole("button", { name: msg(locale, "auth", "signup.submit"), exact: true }).click();

      const message = msg(locale, "auth", "signup.errors.handleTaken");
      // On the field itself (announced with the input), not only in the form-level alert.
      await expect(handle).toHaveAttribute("aria-invalid", "true");
      await expect(handle).toHaveAccessibleDescription(new RegExp(message.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
      expect((await context.cookies()).find((c) => c.name === "atelier_session")).toBeUndefined();
    });
  }

  test("sign-up: a too-short password is reported on the password field before any request", async ({ page }) => {
    await page.goto("/signup");
    const password = page.getByLabel(msg("en", "auth", "signup.password"), { exact: true });
    await password.fill("short");
    await page.getByRole("button", { name: msg("en", "auth", "signup.submit"), exact: true }).click();
    await expect(password).toHaveAttribute("aria-invalid", "true");
  });
});
