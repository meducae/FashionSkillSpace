/**
 * Shared Playwright test object for ATELIER 3D. OWNER: atelier-qa.
 *
 * Every page is watched for uncaught exceptions, React hydration errors, console errors and same-origin
 * 5xx responses. Any of these fails the test unless the test explicitly allows it with `pageErrors.allow(/re/)`.
 */
import { test as base, expect, type Page, type TestInfo } from "@playwright/test";
import { BASE_URL } from "./env";

export interface PageErrors {
  /** Everything captured so far (for assertions in a test). */
  readonly entries: string[];
  /** Tolerate messages matching this pattern in the current test (say why in a comment). */
  allow(pattern: RegExp): void;
}

/** Dev-server noise that is not a product defect. Keep this list short and specific. */
const ALWAYS_ALLOWED: RegExp[] = [
  /Download the React DevTools/i,
  /\[HMR\] connected/i,
  /\[Fast Refresh\]/i,
];

function watchPage(page: Page, entries: string[]): void {
  const origin = new URL(BASE_URL).origin;
  page.on("pageerror", (err) => entries.push(`uncaught: ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    const loc = msg.location();
    entries.push(`console.error: ${msg.text()}${loc.url ? ` (${loc.url}:${loc.lineNumber})` : ""}`);
  });
  page.on("response", (res) => {
    if (res.status() >= 500 && res.url().startsWith(origin)) entries.push(`HTTP ${res.status()} ${res.url()}`);
  });
}

async function report(entries: string[], allowed: RegExp[], testInfo: TestInfo): Promise<void> {
  const unexpected = entries.filter((e) => ![...ALWAYS_ALLOWED, ...allowed].some((re) => re.test(e)));
  if (entries.length > 0) {
    await testInfo.attach("page-errors.txt", { body: entries.join("\n"), contentType: "text/plain" });
  }
  expect(unexpected, "uncaught exceptions, hydration/console errors or 5xx responses on the page").toEqual([]);
}

export const test = base.extend<{ pageErrors: PageErrors }>({
  pageErrors: [
    async ({ page }, use, testInfo) => {
      const entries: string[] = [];
      const allowed: RegExp[] = [];
      watchPage(page, entries);
      // Pages opened later in the same context (popups, new tabs) are watched too.
      page.context().on("page", (p) => watchPage(p, entries));
      await use({ entries, allow: (re) => allowed.push(re) });
      await report(entries, allowed, testInfo);
    },
    { auto: true },
  ],
});

export { expect };
