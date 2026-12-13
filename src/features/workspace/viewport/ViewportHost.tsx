"use client";
/**
 * The only place the workspace (and the review page) loads the 3D viewport: codex-engine's `AtelierViewport`.
 * Client-only (WebGL), lazy.
 */
import dynamic from "next/dynamic";
import type { AtelierViewportProps } from "@/contracts/viewport";

const Viewport = dynamic<AtelierViewportProps>(() => import("@/three/viewport").then((m) => m.AtelierViewport), {
  ssr: false,
  loading: () => null,
});

export function ViewportHost(props: AtelierViewportProps) {
  return <Viewport {...props} />;
}

export const resolveBlobUrl = (hash: string) => `/api/blobs/${hash}`;
