/**
 * Private collections stay private (brief §13, architecture §5). A private project, its pieces, versions, notes,
 * reviews, activity, files and AI runs must be invisible to an outsider and to anonymous visitors: the answer is the
 * same 404 a nonexistent id gets (no existence oracle). Fixtures are discovered from the seed (e2e/support/api.ts).
 */
import type { APIRequestContext } from "@playwright/test";
import { test, expect } from "./support/test";
import { needs } from "./support/features";
import { apiAs, errorCode, findProject, json, newApi, signInContext, type ProjectFixture } from "./support/api";
import { BASE_URL, requiresMutations } from "./support/env";

let fx: ProjectFixture;
let member: APIRequestContext;
let outsider: APIRequestContext;
let anonymous: APIRequestContext;

/** A syntactically valid id of the same shape that does not exist: the reference answer for "not visible". */
function ghostOf(id: string): string {
  const prefix = id.slice(0, id.indexOf("_") + 1);
  return `${prefix}${"q".repeat(Math.max(1, id.length - prefix.length))}`;
}

/** The same surface with every real id replaced by a ghost id. */
function ghostPath(path: string, f: ProjectFixture): string {
  const ids = [f.project.id, f.design.id, f.head.id, ...f.versions.map((v) => v.id)];
  return ids.reduce((p, id) => p.split(id).join(ghostOf(id)), path);
}

function readPaths(f: ProjectFixture): Record<string, string> {
  return {
    project: `/api/projects/${f.project.id}`,
    designs: `/api/projects/${f.project.id}/designs`,
    activity: `/api/projects/${f.project.id}/activity`,
    assets: `/api/projects/${f.project.id}/assets`,
    design: `/api/designs/${f.design.id}`,
    versions: `/api/designs/${f.design.id}/versions`,
    notes: `/api/designs/${f.design.id}/notes`,
    reviews: `/api/designs/${f.design.id}/reviews`,
    version: `/api/versions/${f.head.id}`,
    compare: `/api/versions/compare?from=${f.versions[0].id}&to=${f.head.id}`,
    aiRuns: `/api/ai/runs?designId=${f.design.id}`,
  };
}

test.describe("privacy · private project", () => {
  test.beforeAll(async () => {
    needs("demoLogin", "projectsApi");
    fx = await findProject("private");
    member = await apiAs(fx.member.user.handle);
    outsider = await apiAs(fx.outsider.user.handle);
    anonymous = await newApi();
  });
  test.afterAll(async () => {
    await Promise.all([member?.dispose(), outsider?.dispose(), anonymous?.dispose()]);
  });

  test("the member can read every surface (control: the ids are right)", async () => {
    for (const [name, path] of Object.entries(readPaths(fx))) {
      if (name === "aiRuns") continue; // may legitimately be empty; covered below
      const res = await member.get(path);
      expect(res.status(), `${name} ${path} as member`).toBe(200);
    }
  });

  for (const who of ["outsider", "anonymous"] as const) {
    test(`${who}: every read surface answers exactly like a nonexistent id`, async () => {
      const api = who === "outsider" ? outsider : anonymous;
      for (const [name, path] of Object.entries(readPaths(fx))) {
        const res = await api.get(path);
        const body = await res.text();
        if (name === "aiRuns") {
          // A list endpoint: may answer 200, but must not contain this project's runs.
          if (res.status() === 200) {
            const parsed = JSON.parse(body) as unknown[] | { runs: unknown[] };
            expect(Array.isArray(parsed) ? parsed : parsed.runs, `${path} lists private runs to ${who}`).toEqual([]);
          }
          continue;
        }
        const ghost = await api.get(ghostPath(path, fx));
        expect(res.status(), `${name} ${path} as ${who}: ${body.slice(0, 160)}`).toBe(ghost.status());
        expect(await errorCode(res), `${name}: error code differs from a nonexistent id (existence oracle)`).toBe(await errorCode(ghost));
        expect([401, 404], `${name} ${path} as ${who} must be 404 (or 401 when anonymous)`).toContain(res.status());
        expect(body, `${name} leaks the project title`).not.toContain(fx.project.title);
      }
    });
  }

  test("outsider: the project is absent from their project list", async () => {
    const mine = await json<{ id: string }[]>(await outsider.get("/api/projects"));
    expect(mine.map((p) => p.id)).not.toContain(fx.project.id);
  });

  test("outsider: mutations on the project are refused without revealing it", async () => {
    const attempts: [string, unknown][] = [
      [`/api/projects/${fx.project.id}/designs`, { title: "QA probe", baseAssetId: "x" }],
      [`/api/designs/${fx.design.id}/notes`, { body: "QA probe" }],
      [`/api/designs/${fx.design.id}/versions`, { alternativeId: fx.head.alternativeId, parentVersionId: fx.head.id, state: fx.head.state, note: "QA" }],
      [`/api/versions/${fx.head.id}/restore`, { alternativeId: fx.head.alternativeId, parentVersionId: fx.head.id }],
    ];
    for (const [path, data] of attempts) {
      const res = await outsider.post(path, { data });
      expect([400, 404], `POST ${path} as outsider → ${res.status()}`).toContain(res.status());
      if (res.status() === 400) expect(await errorCode(res), "a 400 must be input validation, never a permission hint").toMatch(/^invalid_/);
      expect(await res.text()).not.toContain(fx.project.title);
    }
  });

  test("outsider: an AI review of the private version is refused", async () => {
    needs("aiApi");
    const res = await outsider.post("/api/ai/runs", { data: { kind: "creative_review", versionId: fx.head.id } });
    expect([400, 404], `POST /api/ai/runs as outsider → ${res.status()}`).toContain(res.status());
  });

  test("outsider: the project page is a real 404, identical to a nonexistent project", async ({ page, context, pageErrors }) => {
    needs("projectPage");
    pageErrors.allow(/status of 404/);
    await signInContext(context, fx.outsider.user.handle);
    const ghost = await page.goto(`/projects/${ghostOf(fx.project.id)}`);
    const ghostText = (await page.locator("main").innerText()).replace(/\s+/g, " ");
    const res = await page.goto(`/projects/${fx.project.id}`);
    expect(ghost?.status()).toBe(404);
    expect(res?.status()).toBe(404);
    await expect(page.locator("body")).not.toContainText(fx.project.title);
    expect((await page.locator("main").innerText()).replace(/\s+/g, " "), "the page differs from a nonexistent project's").toBe(ghostText);
  });

  test("anonymous: the project page asks to sign in, identically for a private and a nonexistent project", async ({ page }) => {
    needs("projectPage");
    await page.goto(`/projects/${ghostOf(fx.project.id)}`);
    const ghostUrl = new URL(page.url());
    await page.goto(`/projects/${fx.project.id}`);
    const url = new URL(page.url());
    expect(url.pathname).toBe("/signin");
    expect(ghostUrl.pathname).toBe("/signin");
    await expect(page.locator("body")).not.toContainText(fx.project.title);
  });

  test("the realtime stream (SSE) is closed to outsiders and anonymous visitors", async () => {
    needs("realtime");
    const url = `${BASE_URL}/api/projects/${fx.project.id}/events`;
    const cookieOf = async (api: APIRequestContext) =>
      (await api.storageState()).cookies.map((c) => `${c.name}=${c.value}`).join("; ");
    // Read only the status and headers, then abort (a granted stream never ends).
    const open = async (cookie: string) => {
      const ctl = new AbortController();
      const res = await fetch(url, { headers: { cookie, Accept: "text/event-stream" }, signal: ctl.signal });
      const out = { status: res.status, type: res.headers.get("content-type") ?? "" };
      ctl.abort();
      return out;
    };
    const granted = await open(await cookieOf(member));
    expect(granted.status).toBe(200);
    expect(granted.type).toContain("text/event-stream");
    for (const [who, cookie] of [["outsider", await cookieOf(outsider)], ["anonymous", ""]] as const) {
      const res = await open(cookie);
      expect(res.status, `SSE as ${who}`).toBe(404);
    }
  });

  test("public surfaces never mention the private project", async ({ page }) => {
    needs("discover");
    await page.goto("/discover");
    await expect(page.locator("body")).not.toContainText(fx.project.title);
  });
});

test.describe("privacy · project files", () => {
  test.beforeEach(() => {
    needs("demoLogin", "projectsApi", "blobsApi");
    requiresMutations();
  });

  test("an image uploaded to the private project is served to its member only", async () => {
    fx ??= await findProject("private");
    const owner = await apiAs(fx.member.user.handle);
    const stranger = await apiAs(fx.outsider.user.handle);
    const anon = await newApi();
    // Unique bytes, so content addressing cannot dedupe this file with a public one.
    const sharp = (await import("sharp")).default;
    const seed = Date.now() % 255;
    const png = await sharp({ create: { width: 32, height: 32, channels: 3, background: { r: seed, g: 255 - seed, b: 91 } } })
      .png()
      .toBuffer();
    const up = await json<{ hash: string }>(
      await owner.post(`/api/projects/${fx.project.id}/uploads`, { data: png, headers: { "Content-Type": "image/png" } }),
      201,
    );
    expect(up.hash).toMatch(/^[a-f0-9]{64}$/);

    const mine = await owner.get(`/api/blobs/${up.hash}`);
    expect(mine.status()).toBe(200);
    expect(mine.headers()["content-type"]).toBe("image/png");
    expect(mine.headers()["cache-control"] ?? "").toContain("private");

    const ghost = await stranger.get(`/api/blobs/${"0".repeat(64)}`);
    for (const api of [stranger, anon]) {
      const res = await api.get(`/api/blobs/${up.hash}`);
      expect(res.status(), "a private file must answer like a missing one").toBe(ghost.status());
      expect(res.status()).toBe(404);
    }
    await Promise.all([owner.dispose(), stranger.dispose(), anon.dispose()]);
  });

  test("malformed blob paths are rejected before touching storage", async () => {
    const api = await newApi();
    for (const bad of ["..%2F..%2Fetc%2Fpasswd", "ABCDEF", "z".repeat(64), `${"a".repeat(63)}`, `${"a".repeat(64)}.png`]) {
      const res = await api.get(`/api/blobs/${bad}`);
      expect([400, 404], `/api/blobs/${bad} → ${res.status()}`).toContain(res.status());
      expect(await res.text()).not.toMatch(/root:|ENOENT|\/Users\//);
    }
    await api.dispose();
  });
});

test.describe("privacy · cross-site requests", () => {
  test.beforeEach(() => needs("demoLogin", "projectsApi"));

  test("mutations with a foreign Origin are refused (CSRF)", async () => {
    const api = await apiAs((await findProject("private")).member.user.handle);
    const res = await api.post("/api/projects", {
      data: { title: "QA CSRF probe", description: "", visibility: "private" },
      headers: { Origin: "https://evil.example" },
    });
    expect(res.status()).toBe(403);
    expect(await errorCode(res)).toBe("origin_mismatch");
    await api.dispose();
  });

  test("a cross-site request without Origin is refused", async () => {
    const api = await apiAs((await findProject("private")).member.user.handle);
    const res = await api.post("/api/auth/signout", { headers: { Origin: "", "Sec-Fetch-Site": "cross-site" } });
    expect(res.status()).toBe(403);
    await api.dispose();
  });
});
