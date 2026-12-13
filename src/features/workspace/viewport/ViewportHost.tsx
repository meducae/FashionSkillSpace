"use client";
/**
 * The only place the workspace loads the 3D viewport. Client-only (WebGL), lazy.
 * Default: the DEV STUB until the lead confirms codex-engine's `AtelierViewport`. TEMPORARY: `?engine` in the URL loads
 * the real engine so it can be verified against the studio without changing the shared default. Remove at the swap.
 */
import dynamic from "next/dynamic";
import { useSyncExternalStore } from "react";
import type { AtelierViewportProps } from "@/contracts/viewport";

const Stub = dynamic<AtelierViewportProps>(() => import("../dev/DevViewportStub").then((m) => m.DevViewportStub), {
  ssr: false,
  loading: () => null,
});
const Engine = dynamic<AtelierViewportProps>(() => import("@/three/viewport").then((m) => m.AtelierViewport), {
  ssr: false,
  loading: () => null,
});

const noop = () => () => {};
const wantsEngine = () => new URLSearchParams(window.location.search).has("engine");

export function ViewportHost(props: AtelierViewportProps) {
  const engine = useSyncExternalStore(noop, wantsEngine, () => false);
  return engine ? <Engine {...props} /> : <Stub {...props} />;
}

export const resolveBlobUrl = (hash: string) => `/api/blobs/${hash}`;
