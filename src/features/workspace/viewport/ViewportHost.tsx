"use client";
/**
 * The only place the workspace loads the 3D viewport. Client-only (WebGL), lazy.
 * Until codex-engine's `AtelierViewport` lands this loads the DEV STUB; switching is a one-line change here.
 */
import dynamic from "next/dynamic";
import type { AtelierViewportProps } from "@/contracts/viewport";

const Viewport = dynamic<AtelierViewportProps>(() => import("../dev/DevViewportStub").then((m) => m.DevViewportStub), {
  ssr: false,
  loading: () => null,
});

export function ViewportHost(props: AtelierViewportProps) {
  return <Viewport {...props} />;
}

export const resolveBlobUrl = (hash: string) => `/api/blobs/${hash}`;
