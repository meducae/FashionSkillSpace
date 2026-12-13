/**
 * Session tokens (architecture §5): 32 random bytes in an httpOnly SameSite=Lax cookie; only
 * sha256(token) is stored. No Next imports here — usable from scripts and tests. OWNER: atelier-platform.
 */
import { createHash, randomBytes } from "node:crypto";
import { and, eq, lt } from "drizzle-orm";
import type { Viewer } from "@/contracts/domain";
import { newId } from "@/lib/ids";
import type { Ctx } from "../context";
import { sessions, users } from "../db/schema";
import { toViewer } from "../dto/people";
import { SESSION_TOUCH_MS, SESSION_TTL_MS } from "../env";

const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;

export function newSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function createSession(ctx: Ctx, userId: string): { token: string; expiresAt: Date } {
  const token = newSessionToken();
  const now = ctx.now();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);
  ctx.db
    .insert(sessions)
    .values({
      id: newId("ses"),
      userId,
      tokenHash: hashSessionToken(token),
      createdAt: now.toISOString(),
      expiresAt: expiresAt.toISOString(),
      lastSeenAt: now.toISOString(),
    })
    .run();
  // Opportunistic cleanup of this user's expired sessions.
  ctx.db
    .delete(sessions)
    .where(and(eq(sessions.userId, userId), lt(sessions.expiresAt, now.toISOString())))
    .run();
  return { token, expiresAt };
}

/** The user id behind a token, or null for malformed / unknown / expired tokens. */
export function resolveSession(ctx: Ctx, token: string | null | undefined): { userId: string; sessionId: string } | null {
  if (!token || !TOKEN_RE.test(token)) return null;
  const row = ctx.db.select().from(sessions).where(eq(sessions.tokenHash, hashSessionToken(token))).get();
  if (!row) return null;
  const now = ctx.now();
  if (row.expiresAt <= now.toISOString()) {
    ctx.db.delete(sessions).where(eq(sessions.id, row.id)).run();
    return null;
  }
  if (now.getTime() - Date.parse(row.lastSeenAt) > SESSION_TOUCH_MS) {
    ctx.db.update(sessions).set({ lastSeenAt: now.toISOString() }).where(eq(sessions.id, row.id)).run();
  }
  return { userId: row.userId, sessionId: row.id };
}

export function viewerForToken(ctx: Ctx, token: string | null | undefined): Viewer | null {
  const session = resolveSession(ctx, token);
  if (!session) return null;
  const user = ctx.db.select().from(users).where(eq(users.id, session.userId)).get();
  return user ? toViewer(ctx.db, user) : null;
}

export function revokeSession(ctx: Ctx, token: string | null | undefined): void {
  if (!token || !TOKEN_RE.test(token)) return;
  ctx.db.delete(sessions).where(eq(sessions.tokenHash, hashSessionToken(token))).run();
}

export function revokeUserSessions(ctx: Ctx, userId: string): void {
  ctx.db.delete(sessions).where(eq(sessions.userId, userId)).run();
}
