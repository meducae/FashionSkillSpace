/**
 * Fresh accounts for runs that must not touch story data (QA_FRESH=1; e.g. the live demo, with the lead's approval):
 * a new designer and a new art director, their own project, an invitation accepted. Nothing seeded is read or written
 * as a demo persona. OWNER: atelier-qa.
 */
import { request, expect, type APIRequestContext, type Page } from "@playwright/test";
import { BASE_URL, ORIGIN_HEADERS } from "./env";

export const FRESH = process.env.QA_FRESH === "1";

export interface FreshUser {
  id: string;
  handle: string;
  name: string;
  email: string;
  password: string;
}

const stamp = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

/** Signs up a new account through the API and returns its credentials and id. */
export async function signUp(kind: "designer" | "art_director", label: string): Promise<FreshUser> {
  const s = stamp();
  const user = { handle: `qa${kind === "designer" ? "d" : "a"}${s}`.slice(0, 30), name: `QA ${label} ${s}`, email: `qa-${kind}-${s}@example.test`, password: `Atelier-${s}-pw` };
  const api = await request.newContext({ baseURL: BASE_URL, extraHTTPHeaders: { ...ORIGIN_HEADERS, Accept: "application/json" } });
  const res = await api.post("/api/auth/signup", { data: { name: user.name, handle: user.handle, email: user.email, password: user.password, primaryRole: kind } });
  expect([200, 201], `signup ${user.handle}: ${await res.text()}`).toContain(res.status());
  const me = (await (await api.get("/api/me")).json()) as { viewer: { id: string } | null };
  await api.dispose();
  expect(me.viewer, "the new account is signed in").toBeTruthy();
  return { ...user, id: me.viewer!.id };
}

/** An API context signed in as a fresh user (email + password). */
export async function apiFor(user: FreshUser): Promise<APIRequestContext> {
  const api = await request.newContext({ baseURL: BASE_URL, extraHTTPHeaders: { ...ORIGIN_HEADERS, Accept: "application/json" } });
  const res = await api.post("/api/auth/signin", { data: { email: user.email, password: user.password } });
  expect(res.ok(), `sign in ${user.handle}: ${res.status()}`).toBe(true);
  return api;
}

/** Signs in through the real form (as a person would). */
export async function signInWithForm(page: Page, user: FreshUser) {
  if (!/\/signin/.test(page.url())) await page.goto("/signin");
  await page.getByLabel("Email", { exact: true }).fill(user.email);
  await page.getByLabel("Password", { exact: true }).fill(user.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL((u) => !/\/signin/.test(u.pathname), { timeout: 30_000 });
}

/** The designer invites the art director to the project; the art director accepts. */
export async function inviteAndAccept(designer: FreshUser, director: FreshUser, projectId: string) {
  const d = await apiFor(designer);
  const inv = await d.post(`/api/projects/${projectId}/invitations`, { data: { userId: director.id, roles: ["art_director"], message: "" } });
  expect(inv.status(), `invite: ${await inv.text()}`).toBe(201);
  const invitation = (await inv.json()) as { id: string };
  await d.dispose();
  const a = await apiFor(director);
  const ok = await a.post(`/api/invitations/${invitation.id}/accept`, { data: {} });
  expect(ok.ok(), `accept: ${ok.status()} ${await ok.text()}`).toBe(true);
  await a.dispose();
}
