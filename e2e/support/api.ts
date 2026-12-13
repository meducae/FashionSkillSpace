/**
 * API helpers for e2e specs: one request context per persona, demo sign-in, typed JSON reads, and discovery of
 * fixtures from live data (so specs survive seed content changes). OWNER: atelier-qa.
 */
import { request as pwRequest, expect, type APIRequestContext, type APIResponse, type BrowserContext } from "@playwright/test";
import type { DemoPersonaDTO, DesignSummary, ProjectSummary, VersionDetail, VersionSummary } from "../../src/contracts/domain";
import { BASE_URL, ORIGIN_HEADERS } from "./env";

export type Persona = DemoPersonaDTO;

/** A fresh cookie jar that sends the same-origin Origin header (mutations require it). */
export function newApi(): Promise<APIRequestContext> {
  return pwRequest.newContext({
    baseURL: BASE_URL,
    extraHTTPHeaders: { ...ORIGIN_HEADERS, Accept: "application/json", "Accept-Language": "en" },
  });
}

export async function listPersonas(api: APIRequestContext): Promise<Persona[]> {
  const res = await api.get("/api/auth/demo");
  expect(res.status(), "GET /api/auth/demo").toBe(200);
  const body = (await res.json()) as { enabled: boolean; personas: Persona[] };
  expect(body.enabled, "demo access must be on for e2e (ATELIER_DEMO_LOGIN=1)").toBe(true);
  return body.personas;
}

export async function signInAs(api: APIRequestContext, handle: string): Promise<void> {
  const res = await api.post("/api/auth/demo", { data: { handle } });
  expect(res.status(), `demo sign-in as ${handle}: ${await res.text()}`).toBe(200);
}

/** Sign a browser context in (its pages share the cookie). */
export async function signInContext(context: BrowserContext, handle: string): Promise<void> {
  const res = await context.request.post(`${BASE_URL}/api/auth/demo`, { data: { handle }, headers: ORIGIN_HEADERS });
  expect(res.status(), `demo sign-in as ${handle}: ${await res.text()}`).toBe(200);
}

export async function json<T>(res: APIResponse, expected = 200): Promise<T> {
  expect(res.status(), `${res.url()} → ${res.status()} ${(await res.text()).slice(0, 300)}`).toBe(expected);
  return (await res.json()) as T;
}

export async function apiAs(handle: string): Promise<APIRequestContext> {
  const api = await newApi();
  await signInAs(api, handle);
  return api;
}

/* ------------------------------------------------------------------ */
/* Fixture discovery                                                   */
/* ------------------------------------------------------------------ */

export interface ProjectFixture {
  project: ProjectSummary;
  member: Persona; // someone who belongs to the project
  outsider: Persona; // a persona who is not a member (and, for private projects, cannot see it)
  design: DesignSummary;
  versions: VersionSummary[];
  head: VersionDetail;
}

/**
 * Find a project with the given visibility, a member persona and a non-member persona, by signing in as each
 * demo persona and listing their projects. Fails with a clear message if the seed has no such project.
 */
export async function findProject(visibility: ProjectSummary["visibility"]): Promise<ProjectFixture> {
  const anon = await newApi();
  const personas = await listPersonas(anon);
  await anon.dispose();

  const byHandle = new Map(personas.map((p) => [p.user.handle, p]));
  for (const persona of personas) {
    const api = await apiAs(persona.user.handle);
    const mine = await json<ProjectSummary[]>(await api.get("/api/projects"));
    const project = mine.find((p) => p.visibility === visibility && p.designsCount > 0);
    if (!project) {
      await api.dispose();
      continue;
    }
    const memberIds = new Set(project.members.map((m) => m.user.id));
    // Prefer a persona outside every brand team, so "brief" visibility cannot make the project visible to them.
    const outsiders = personas.filter((p) => !memberIds.has(p.user.id));
    const outsider = outsiders.find((p) => p.brand === null) ?? outsiders[0];
    expect(outsider, `no demo persona outside project "${project.title}"`).toBeTruthy();

    const designs = await json<DesignSummary[]>(await api.get(`/api/projects/${project.id}/designs`));
    const design = designs[0];
    const versions = await json<VersionSummary[]>(await api.get(`/api/designs/${design.id}/versions`));
    const headId = design.line?.id ?? versions[versions.length - 1].id;
    const head = await json<VersionDetail>(await api.get(`/api/versions/${headId}`));
    await api.dispose();
    return { project, member: byHandle.get(persona.user.handle)!, outsider: outsider!, design, versions, head };
  }
  throw new Error(`the seed has no ${visibility} project with a design that a demo persona belongs to`);
}

/** The error body every non-2xx JSON response carries (src/contracts/domain.ts ApiError). */
export async function errorCode(res: APIResponse): Promise<string | undefined> {
  try {
    return ((await res.json()) as { error?: { code?: string } }).error?.code;
  } catch {
    return undefined;
  }
}
