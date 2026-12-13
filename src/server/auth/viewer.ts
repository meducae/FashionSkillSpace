/**
 * The signed-in viewer for the current request (RSC, route handlers, server actions). OWNER: atelier-platform.
 *   getViewer()      Viewer | null — deduplicated per request
 *   requireViewer()  Viewer, or throws AppError("unauthenticated")
 */
import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import type { Viewer } from "@/contracts/domain";
import { getContext } from "../context";
import { SESSION_COOKIE, isProduction } from "../env";
import { AppError } from "../errors";
import { viewerForToken } from "./sessions";

export const getViewer = cache(async (): Promise<Viewer | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return viewerForToken(getContext(), token);
});

export async function requireViewer(): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer) throw new AppError("unauthenticated", "sign in required");
  return viewer;
}

export async function readSessionToken(): Promise<string | null> {
  return (await cookies()).get(SESSION_COOKIE)?.value ?? null;
}

/** Route handlers / server actions only (cookies cannot be set during RSC rendering). */
export async function setSessionCookie(token: string, expiresAt: Date): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProduction(),
    path: "/",
    expires: expiresAt,
  });
}

export async function clearSessionCookie(): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isProduction(),
    path: "/",
    maxAge: 0,
  });
}
