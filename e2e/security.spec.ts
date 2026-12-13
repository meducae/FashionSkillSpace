/**
 * Security headers and secrets (release checklist B18). Headers on pages and API responses, session cookie flags,
 * no public caching of personal API responses, no stack traces in error bodies, and nothing secret or server-only in
 * the JavaScript the browser downloads. Bundle and cookie checks need a production build (QA_SERVER=prod).
 */
import { DEMO } from "../src/seed/content";
import { test, expect } from "./support/test";
import { needs } from "./support/features";
import { BASE_URL, ORIGIN_HEADERS } from "./support/env";
import { apiAs, newApi } from "./support/api";

const IS_PROD = process.env.QA_SERVER === "prod";
const designer = DEMO.designer.replace(/^u-/, "");

const REQUIRED = {
  "x-content-type-options": /^nosniff$/i,
  "referrer-policy": /strict-origin-when-cross-origin|no-referrer|same-origin/i,
  "permissions-policy": /camera=\(\)/i,
};

test.describe("security headers and secrets", () => {
  test.beforeEach(() => needs("shell", "demoLogin"));

  test("pages and API responses carry the security headers and no X-Powered-By", async ({ request }) => {
    for (const path of ["/", "/discover", "/api/me", "/api/briefs"]) {
      const res = await request.get(path);
      const h = res.headers();
      for (const [name, re] of Object.entries(REQUIRED)) expect(h[name] ?? "", `${path} ${name}`).toMatch(re);
      const framing = /SAMEORIGIN|DENY/i.test(h["x-frame-options"] ?? "") || /frame-ancestors/i.test(h["content-security-policy"] ?? "");
      expect(framing, `${path}: clickjacking protection (X-Frame-Options or CSP frame-ancestors)`).toBe(true);
      expect(h["x-powered-by"], `${path} X-Powered-By`).toBeUndefined();
      const csp = h["content-security-policy"] ?? "";
      for (const directive of ["base-uri 'self'", "object-src 'none'", "frame-ancestors 'self'", "form-action 'self'"]) {
        expect(csp, `${path} CSP ${directive} (QA-041)`).toContain(directive);
      }
    }
  });

  test("the session cookie is HttpOnly, SameSite and (in production) Secure", async () => {
    const api = await newApi();
    const res = await api.post(`${BASE_URL}/api/auth/demo`, { data: { handle: designer }, headers: ORIGIN_HEADERS });
    expect(res.status()).toBe(200);
    const cookies = res.headersArray().filter((x) => x.name.toLowerCase() === "set-cookie").map((x) => x.value);
    await api.dispose();
    expect(cookies.length, "sign-in sets a session cookie").toBeGreaterThan(0);
    for (const c of cookies) {
      expect(c, "HttpOnly").toMatch(/;\s*HttpOnly/i);
      expect(c, "SameSite").toMatch(/;\s*SameSite=(Lax|Strict)/i);
      if (IS_PROD) expect(c, "Secure in production").toMatch(/;\s*Secure/i);
    }
  });

  test("personal API responses are never publicly cacheable", async () => {
    const api = await apiAs(designer);
    for (const path of ["/api/me", "/api/me/attention", "/api/projects"]) {
      const res = await api.get(path);
      expect(res.status(), path).toBe(200);
      expect(res.headers()["cache-control"] ?? "", `${path} Cache-Control`).not.toMatch(/\bpublic\b|s-maxage/i);
    }
    await api.dispose();
  });

  test("error responses explain without leaking internals", async ({ request }) => {
    const probes = [
      request.get("/api/projects/p-qa-ghost-0000"),
      request.post("/api/projects", { data: "{not json", headers: { ...ORIGIN_HEADERS, "content-type": "application/json" } }),
      request.get("/api/versions/v-qa-ghost-0000"),
    ];
    for (const res of await Promise.all(probes)) {
      const body = await res.text();
      expect(res.status(), res.url()).toBeGreaterThanOrEqual(400);
      expect(res.status(), `${res.url()} is not a server error`).toBeLessThan(500);
      expect(body, `${res.url()} has no stack trace`).not.toMatch(/\n\s+at |node_modules|\/Users\/|SqliteError|\.ts:\d+/);
    }
  });

  test("the browser's JavaScript holds no secrets, server modules or local paths", async ({ page, context }) => {
    test.skip(!IS_PROD, "production bundles only (QA_SERVER=prod)");
    const scripts = new Set<string>();
    page.on("response", (r) => {
      if (r.url().startsWith(BASE_URL) && /\.js(\?|$)/.test(r.url())) scripts.add(r.url());
    });
    const api = await apiAs(designer);
    const ok = (await api.get(`/api/designs/${DEMO.mainPiece}`)).ok();
    await api.dispose();
    await context.request.post(`${BASE_URL}/api/auth/demo`, { data: { handle: designer }, headers: ORIGIN_HEADERS });
    for (const path of ["/", "/discover", "/studio", ok ? `/projects/${DEMO.project}/atelier/${DEMO.mainPiece}` : "/studio"]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
    }
    expect(scripts.size, "scripts were loaded").toBeGreaterThan(5);
    const FORBIDDEN: [string, RegExp][] = [
      ["private key", /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
      ["API key shapes", /\b(sk-[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{30,}|xox[baprs]-[A-Za-z0-9-]{10,})\b/],
      ["local paths", /\/Users\/[a-z]+\/|\/home\/[a-z]+\//],
      ["server modules", /better-sqlite3|drizzle-orm\/better-sqlite3|node:fs|child_process/],
      ["server env names", /\b(ATELIER_DATA_DIR|ATELIER_SESSION_SECRET|CODEX_BIN|CODEX_HOME|OPENAI_API_KEY)\b/],
    ];
    const hits: string[] = [];
    let mapsServed = 0;
    for (const url of scripts) {
      const res = await context.request.get(url);
      const text = await res.text();
      for (const [name, re] of FORBIDDEN) if (re.test(text)) hits.push(`${name} in ${url.replace(BASE_URL, "")}: ${text.match(re)![0].slice(0, 60)}`);
      if ((await context.request.get(`${url.split("?")[0]}.map`)).ok()) mapsServed++;
    }
    test.info().annotations.push({ type: "bundles scanned", description: `${scripts.size} scripts, ${mapsServed} source maps served` });
    expect(hits, "secrets or server-only code in client JavaScript").toEqual([]);
    expect(mapsServed, "production serves no browser source maps").toBe(0);
  });
});
