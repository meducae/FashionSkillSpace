import "server-only";
import { unstable_rethrow } from "next/navigation";
import { cache } from "react";
import type { Viewer } from "@/contracts/domain";
import { getViewer } from "@/server/auth/viewer";
import type { ShellViewer } from "./types";

/**
 * The signed-in viewer for public pages, via atelier-platform's session lookup (deduplicated per request).
 * A failing lookup (e.g. the database is being migrated) degrades to anonymous instead of breaking public pages;
 * pages that require a session (Studio) treat that as signed out and offer sign-in.
 */
export const getPublicViewer = cache(async (): Promise<Viewer | null> => {
  try {
    return await getViewer();
  } catch (err) {
    // Next's control flow (dynamic-usage bailout, redirect, notFound) must propagate; only real failures degrade.
    unstable_rethrow(err);
    console.error("[uipub] viewer lookup failed; rendering as anonymous:", err);
    return null;
  }
});

export function toShellViewer(viewer: Viewer | null): ShellViewer | null {
  if (!viewer) return null;
  return {
    name: viewer.name,
    handle: viewer.handle,
    avatarUrl: viewer.avatarUrl,
    primaryRole: viewer.primaryRole,
    isBrandRep: viewer.brandIds.length > 0,
  };
}
