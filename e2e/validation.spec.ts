/**
 * Validation (release checklist B5): every mutating endpoint validates its input (zod → 400 `invalid_input` with issues,
 * never a 500), even when the caller is authorised, and forms show translated field errors.
 * Writes nothing valid; QA server only.
 */
import type { APIRequestContext } from "@playwright/test";
import { DEMO } from "../src/seed/content";
import { test, expect } from "./support/test";
import { needs } from "./support/features";
import { requiresMutations } from "./support/env";
import { apiAs } from "./support/api";

const h = (id: string) => id.replace(/^u-/, "");

/** Each endpoint is called by a persona allowed to use it, so the request reaches validation rather than authz. */
const ENDPOINTS: { as: string; method: "post"; path: string }[] = [
  { as: h(DEMO.designer), method: "post", path: "/api/projects" },
  { as: h(DEMO.designer), method: "post", path: `/api/projects/${DEMO.project}/designs` },
  { as: h(DEMO.designer), method: "post", path: `/api/designs/${DEMO.mainPiece}/versions` },
  { as: h(DEMO.designer), method: "post", path: `/api/designs/${DEMO.mainPiece}/notes` },
  { as: h(DEMO.designer), method: "post", path: `/api/designs/${DEMO.mainPiece}/reviews` },
  { as: h(DEMO.artDirector), method: "post", path: `/api/reviews/${DEMO.mainPieceReview}/decisions` },
  { as: h(DEMO.founder), method: "post", path: "/api/briefs" },
  { as: h(DEMO.designer), method: "post", path: `/api/briefs/${DEMO.brief}/submissions` },
  { as: h(DEMO.founder), method: "post", path: `/api/briefs/${DEMO.brief}/invitations` },
  { as: h(DEMO.designer), method: "post", path: "/api/ai/runs" },
];

const BAD_BODIES: [string, unknown][] = [
  ["empty object", {}],
  ["unknown fields only", { qa: true, __proto__: { polluted: 1 } }],
  ["wrong types", { title: 42, state: "not-a-state", decision: 7, criteriaScores: "x", roles: "designer", kind: [] }],
  ["oversized text", { title: "x".repeat(20_000), body: "x".repeat(200_000) }],
];

async function call(api: APIRequestContext, path: string, data: unknown) {
  const res = await api.post(path, { data });
  let code = "";
  let issues = 0;
  try {
    const body = (await res.json()) as { error?: { code?: string; details?: unknown[] } };
    code = body.error?.code ?? "";
    issues = Array.isArray(body.error?.details) ? body.error!.details!.length : 0;
  } catch {
    code = "(no JSON)";
  }
  return { status: res.status(), code, issues };
}

test.describe("validation", () => {
  test.beforeEach(() => needs("projectsApi", "versionsApi", "review", "brief"));

  test("mutating endpoints reject malformed input with 400 invalid_input, never 5xx", async () => {
    requiresMutations();
    const problems: string[] = [];
    const seen: string[] = [];
    for (const e of ENDPOINTS) {
      const api = await apiAs(e.as);
      for (const [label, body] of BAD_BODIES) {
        const r = await call(api, e.path, body);
        seen.push(`${e.path} ${label}: ${r.status} ${r.code}`);
        if (r.status >= 500) problems.push(`${e.path} (${label}) → ${r.status} ${r.code}`);
        else if (r.status === 400 && r.code !== "invalid_input" && r.code !== "invalid_json") problems.push(`${e.path} (${label}) → 400 with code "${r.code}"`);
        else if (r.status < 400) problems.push(`${e.path} (${label}) was ACCEPTED (${r.status})`);
      }
      // malformed JSON
      const raw = await api.post(e.path, { data: "{not json", headers: { "content-type": "application/json" } });
      if (raw.status() >= 500 || raw.status() < 400) problems.push(`${e.path} (malformed JSON) → ${raw.status()}`);
      await api.dispose();
    }
    test.info().annotations.push({ type: "responses", description: [...new Set(seen.map((x) => x.replace(/^[^ ]+ /, "")))].slice(0, 12).join(" · ") });
    expect(problems).toEqual([]);
  });

  test("form errors are translated (ru sign-in; sign-up field errors in en/ru/uz are in auth.spec)", async ({ page, context, pageErrors }) => {
    pageErrors.allow(/status of 401/);
    await context.addCookies([{ name: "ATELIER_LOCALE", value: "ru", url: test.info().project.use.baseURL! }]);
    await page.goto("/signin");
    await page.getByLabel("Эл. почта", { exact: true }).fill("nilufar@demo.atelier");
    await page.getByLabel("Пароль", { exact: true }).fill("definitely-not-the-password");
    await page.getByRole("button", { name: "Войти", exact: true }).click();
    await expect(page.getByText("Эта почта и пароль не подходят ни к одному аккаунту.")).toBeVisible();
    await expect(page.getByText(/invalid|incorrect|wrong password/i)).toHaveCount(0);
  });
});
