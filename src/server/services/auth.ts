/**
 * Sign-up, sign-in (rate-limited, timing-equalised), demo personas, sign-out. OWNER: atelier-platform.
 * Route handlers set/clear the cookie; these functions only touch the database.
 */
import { and, asc, eq, isNotNull } from "drizzle-orm";
import type { DemoPersonaDTO, Locale } from "@/contracts/domain";
import type { SignInInput, SignUpInput } from "@/contracts/api";
import { newId } from "@/lib/ids";
import type { Ctx } from "../context";
import { brandMembers, users } from "../db/schema";
import { loadBrandSummaries, toUserSummary } from "../dto/people";
import { demoLoginEnabled } from "../env";
import { AppError } from "../errors";
import { dummyPasswordHash, hashPassword, verifyPassword } from "../auth/password";
import { hitRateLimit, peekRateLimit, resetRateLimit } from "../auth/rate-limit";
import { createSession, revokeSession } from "../auth/sessions";

const WINDOW = 15 * 60 * 1000;
const LIMITS = {
  signInPerAccount: 8,
  signInPerClient: 30,
  signInDirect: 200, // shared bucket when no trusted proxy tells clients apart
  signUpPerClient: 10,
  signUpDirect: 60,
  demoPerClient: 60,
  demoDirect: 600,
};

function limited(key: string, limit: number): void {
  const r = peekRateLimit(key, limit, WINDOW);
  if (!r.ok)
    throw new AppError("rate_limited", "too many attempts, try again later", { retryAfterSeconds: r.retryAfterSeconds });
}

const clientLimit = (client: string, perClient: number, direct: number) => (client === "direct" ? direct : perClient);

export interface SessionResult {
  userId: string;
  token: string;
  expiresAt: Date;
}

export async function signUp(ctx: Ctx, input: SignUpInput, client: string, locale: Locale = "en"): Promise<SessionResult> {
  const key = `signup:${client}`;
  limited(key, clientLimit(client, LIMITS.signUpPerClient, LIMITS.signUpDirect));
  hitRateLimit(key, WINDOW);
  const email = input.email.trim().toLowerCase();
  const handle = input.handle.trim().toLowerCase();
  if (ctx.db.select({ id: users.id }).from(users).where(eq(users.email, email)).get())
    throw new AppError("email_taken", "an account with this email exists");
  if (ctx.db.select({ id: users.id }).from(users).where(eq(users.handle, handle)).get())
    throw new AppError("handle_taken", "this handle is taken");
  const passwordHash = await hashPassword(input.password);
  const id = newId("usr");
  try {
    ctx.db
      .insert(users)
      .values({
        id,
        email,
        handle,
        name: input.name.trim(),
        passwordHash,
        primaryRole: input.primaryRole,
        locale,
        isSeed: false,
        createdAt: ctx.now().toISOString(),
      })
      .run();
  } catch (err) {
    // Lost a race on the unique indexes.
    const msg = String((err as Error).message);
    if (msg.includes("users.email")) throw new AppError("email_taken", "an account with this email exists");
    if (msg.includes("users.handle")) throw new AppError("handle_taken", "this handle is taken");
    throw err;
  }
  return { userId: id, ...createSession(ctx, id) };
}

export async function signIn(ctx: Ctx, input: SignInInput, client: string): Promise<SessionResult> {
  const email = input.email.trim().toLowerCase();
  const accountKey = `signin:acct:${email}`;
  const clientKey = `signin:client:${client}`;
  limited(accountKey, LIMITS.signInPerAccount);
  limited(clientKey, clientLimit(client, LIMITS.signInPerClient, LIMITS.signInDirect));
  const user = ctx.db.select().from(users).where(eq(users.email, email)).get();
  // Always spend one scrypt so response time does not reveal whether the account exists.
  const ok = user?.passwordHash
    ? await verifyPassword(input.password, user.passwordHash)
    : (await verifyPassword(input.password, await dummyPasswordHash()), false);
  if (!user || !ok) {
    hitRateLimit(accountKey, WINDOW);
    hitRateLimit(clientKey, WINDOW);
    throw new AppError("invalid_credentials", "email or password is incorrect");
  }
  resetRateLimit(accountKey);
  return { userId: user.id, ...createSession(ctx, user.id) };
}

export function demoPersonas(ctx: Ctx, locale: Locale): DemoPersonaDTO[] {
  if (!demoLoginEnabled()) return [];
  const rows = ctx.db
    .select()
    .from(users)
    .where(and(eq(users.isSeed, true), isNotNull(users.demoStory)))
    .orderBy(asc(users.demoOrder), asc(users.name))
    .all();
  const memberships = rows.length
    ? ctx.db
        .select()
        .from(brandMembers)
        .all()
        .filter((m) => rows.some((r) => r.id === m.userId))
    : [];
  const brands = loadBrandSummaries(
    ctx.db,
    memberships.map((m) => m.brandId),
  );
  return rows.map((u) => {
    const membership = memberships.find((m) => m.userId === u.id);
    const story = u.demoStory;
    return {
      user: toUserSummary(u),
      brand: membership ? (brands.get(membership.brandId) ?? null) : null,
      story: story ? (story[locale] || story.en) : "",
      demoStep: u.demoStep ?? null,
    };
  });
}

export function demoSignIn(ctx: Ctx, handle: string, client: string): SessionResult {
  if (!demoLoginEnabled()) throw new AppError("demo_disabled", "demo access is turned off");
  const key = `demo:${client}`;
  limited(key, clientLimit(client, LIMITS.demoPerClient, LIMITS.demoDirect));
  hitRateLimit(key, WINDOW);
  const user = ctx.db
    .select()
    .from(users)
    .where(and(eq(users.handle, handle.trim().toLowerCase()), eq(users.isSeed, true), isNotNull(users.demoStory)))
    .get();
  if (!user) throw new AppError("not_found", "no demo persona with this handle");
  return { userId: user.id, ...createSession(ctx, user.id) };
}

export function signOut(ctx: Ctx, token: string | null): void {
  revokeSession(ctx, token);
}
