/**
 * Locale negotiation and switching (architecture §8): cookie ATELIER_LOCALE → Accept-Language → English.
 * Strings are compared with messages/<locale>/*.json, so the test follows copy changes.
 */
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { test, expect } from "./support/test";
import { needs } from "./support/features";
import { BASE_URL } from "./support/env";

const ROOT = path.resolve(__dirname, "..");
function message(locale: string, ns: string, key: string): string {
  const data = JSON.parse(readFileSync(path.join(ROOT, `messages/${locale}/${ns}.json`), "utf8")) as Record<string, unknown>;
  const value = key.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], data);
  if (typeof value !== "string") throw new Error(`missing message ${locale}/${ns}.${key}`);
  return value;
}

/** Every string value in messages/<locale>/*.json. */
function allMessages(locale: string): Set<string> {
  const out = new Set<string>();
  const walk = (v: unknown) => {
    if (typeof v === "string") out.add(v);
    else if (v && typeof v === "object") Object.values(v).forEach(walk);
  };
  const dir = path.join(ROOT, "messages", locale);
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".json"))) walk(JSON.parse(readFileSync(path.join(dir, f), "utf8")));
  return out;
}

const decode = (s: string) =>
  s.replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

// Server-side negotiation, checked over plain HTTP so the exact header is sent (a browser rewrites it).
const NEGOTIATION = [
  { header: "ru-RU,ru;q=0.9,en;q=0.5", expected: "ru" },
  { header: "uz-UZ,uz;q=0.9", expected: "uz" },
  { header: "de-DE,de;q=0.9", expected: "en" },
  { header: "fr;q=0.8, ru;q=0.9", expected: "ru" },
  { header: "", expected: "en" },
];

for (const c of NEGOTIATION) {
  test(`Accept-Language "${c.header}" → ${c.expected}`, async ({ request }) => {
    const res = await request.get("/", { headers: { "Accept-Language": c.header } });
    expect(res.status()).toBe(200);
    const html = await res.text();
    expect(/<html[^>]*\slang="([^"]+)"/.exec(html)?.[1]).toBe(c.expected);
    // The page may use any namespace's description (landing, common…): it must be one of the expected locale's strings.
    const description = /<meta name="description" content="([^"]*)"/.exec(html)?.[1];
    expect(description, "the page has a meta description").toBeTruthy();
    expect(allMessages(c.expected), `description is not a ${c.expected} message`).toContain(decode(description!));
  });
}

// The real browser path: Chrome's language setting decides the header.
for (const [browserLocale, expected] of [
  ["ru-RU", "ru"],
  ["uz-UZ", "uz"],
] as const) {
  test.describe(`browser language ${browserLocale}`, () => {
    test.use({ locale: browserLocale, extraHTTPHeaders: {} });
    test(`renders ${expected}`, async ({ page }) => {
      await page.goto("/");
      await expect(page.locator("html")).toHaveAttribute("lang", expected);
    });
  });
}

test.describe("locale cookie", () => {
  // Browser language Russian; the cookie must win over it, and an invalid cookie must not.
  test.use({ locale: "ru-RU", extraHTTPHeaders: {} });

  test("a valid cookie wins over Accept-Language", async ({ page, context }) => {
    await context.addCookies([{ name: "ATELIER_LOCALE", value: "uz", url: BASE_URL }]);
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "uz");
  });

  test("an invalid cookie is ignored", async ({ page, context }) => {
    await context.addCookies([{ name: "ATELIER_LOCALE", value: "xx", url: BASE_URL }]);
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  });
});

/** A public page that always renders the shell (header with the switcher), independent of the landing. */
const SHELL_PAGE = "/discover";

test.describe("locale switcher (UZ · RU · EN)", () => {
  test.beforeEach(() => needs("shell", "discover"));

  test("switching to Russian updates the page in place and persists across reloads", async ({ page, context }) => {
    await page.goto(SHELL_PAGE);
    // The header and the footer both carry a switcher; the header's comes first.
    const group = page.getByRole("group", { name: message("en", "common", "locale.label") }).first();
    await group.getByRole("button", { name: new RegExp(message("en", "common", "locale.ru")) }).click();

    await expect(page.locator("html")).toHaveAttribute("lang", "ru");
    const ruGroup = page.getByRole("group", { name: message("ru", "common", "locale.label") }).first();
    await expect(ruGroup.getByRole("button", { name: new RegExp(message("ru", "common", "locale.ru")) })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    const cookie = (await context.cookies()).find((c) => c.name === "ATELIER_LOCALE");
    expect(cookie?.value).toBe("ru");

    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  });

  test("the switcher is keyboard operable", async ({ page }) => {
    await page.goto(SHELL_PAGE);
    const group = page.getByRole("group", { name: message("en", "common", "locale.label") }).first();
    const uz = group.getByRole("button", { name: new RegExp(message("en", "common", "locale.uz")) });
    await uz.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("html")).toHaveAttribute("lang", "uz");
  });
});
