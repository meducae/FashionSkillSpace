"use client";
import { useSyncExternalStore } from "react";
import { detectPlatform, type Platform } from "./shortcut";

const subscribe = () => () => {};
const serverSnapshot = (): Platform => "other";

/**
 * "mac" | "other". Renders "other" on the server and during hydration, then the real platform,
 * so shortcut labels never cause a hydration mismatch.
 */
export function usePlatform(): Platform {
  return useSyncExternalStore(subscribe, detectPlatform, serverSnapshot);
}
