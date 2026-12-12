/**
 * ATELIER 3D end-to-end tests. OWNER: atelier-qa.
 *
 * Default target: the QA dev server on http://127.0.0.1:3009 with its own build dir and data dir.
 * Playwright starts it for the run and stops it afterwards (RAM is shared by ~10 sessions), or reuses one
 * that is already listening on 3009.
 *
 *   npm run e2e                                   # own server, all specs
 *   BASE_URL=http://127.0.0.1:3006 npm run e2e    # shared server: mutating specs skip themselves (e2e/support/env.ts)
 *   npx playwright test e2e/smoke.spec.ts         # one spec
 *
 * Browser: the system Chrome (channel "chrome"), real GPU path for WebGL.
 */
import { defineConfig, devices } from "@playwright/test";

const QA_PORT = 3009;
const externalBaseUrl = process.env.BASE_URL?.replace(/\/$/, "");
const baseURL = externalBaseUrl ?? `http://127.0.0.1:${QA_PORT}`;
// One fresh data dir per run (migrated and seeded empty by e2e/support/global-setup.ts), so a run never depends on
// re-seeding an old database. Workers inherit the runner's environment, so every process sees the same value.
const qaDataDir = (process.env.QA_DATA_DIR ??= `.data/qa/run-${new Date().toISOString().replace(/[:.]/g, "-")}`);

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.spec.ts",
  outputDir: "test-results",
  // Dev servers compile routes on first hit; allow for that without hiding real hangs.
  timeout: 120_000,
  expect: { timeout: 15_000 },
  // Specs share one server and one seeded database, and several write to the same piece (save, AI accept, restore):
  // one worker keeps those writes from interleaving and keeps the load modest on a busy machine.
  fullyParallel: false,
  workers: Number(process.env.QA_WORKERS ?? 1),
  // One retry absorbs `next dev` first-compile reloads; a pass on retry is reported as "flaky", never hidden.
  retries: 1,
  forbidOnly: !!process.env.CI,
  reporter: [["list"], ["html", { outputFolder: "playwright-report", open: "never" }]],
  globalSetup: "./e2e/support/global-setup.ts",
  use: {
    baseURL,
    channel: "chrome",
    locale: "en-GB",
    timezoneId: "Asia/Tashkent",
    extraHTTPHeaders: { "Accept-Language": "en" },
    navigationTimeout: 90_000,
    actionTimeout: 15_000,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "off",
  },
  projects: [
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], channel: "chrome", viewport: { width: 1440, height: 900 } },
      grepInvert: /@mobile/,
    },
    {
      // Public pages must be excellent on phones too (uipub brief). Tag such tests with @mobile.
      name: "mobile",
      use: {
        channel: "chrome",
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 3,
        isMobile: true,
        hasTouch: true,
        userAgent: devices["Pixel 7"].userAgent,
      },
      grep: /@mobile/,
    },
  ],
  webServer: externalBaseUrl
    ? undefined
    : {
        command: "npm run dev",
        url: `${baseURL}/`,
        // Never reuse: a running server would be pointed at another run's data dir.
        reuseExistingServer: false,
        timeout: 240_000,
        stdout: "ignore",
        stderr: "pipe",
        env: {
          NEXT_DIST_DIR: ".next-qa",
          PORT: String(QA_PORT),
          ATELIER_DATA_DIR: qaDataDir,
          ATELIER_DEMO_LOGIN: "1",
          NEXT_TELEMETRY_DISABLED: "1",
          // AI runs use atelier-ai's labelled test double (model "test-double", banner in the panel): deterministic,
          // no Codex quota. QA_AI=real uses the real Codex bridge; QA_AI=missing simulates "AI unavailable".
          ...(process.env.QA_AI === "real"
            ? {}
            : {
                CODEX_BIN:
                  process.env.QA_AI === "missing"
                    ? "/nonexistent/codex"
                    : `${process.cwd()}/src/server/ai/codex/__fixtures__/fake-codex.mjs`,
                ATELIER_AI_TEST_DOUBLE: "1",
                FAKE_CODEX_SCENARIO: process.env.FAKE_CODEX_SCENARIO ?? "auto",
              }),
        },
      },
});
