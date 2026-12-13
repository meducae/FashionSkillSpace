"use client";
/**
 * The only place the workspace (and the review page) loads the 3D viewport: codex-engine's `AtelierViewport`.
 * Client-only (WebGL), lazy. Every state passes through `forDisplay` (display-only adjustments, see display.ts).
 */
import dynamic from "next/dynamic";
import { useMemo } from "react";
import type { AtelierViewportProps } from "@/contracts/viewport";
import { forDisplay } from "./display";

const Viewport = dynamic<AtelierViewportProps>(() => import("@/three/viewport").then((m) => m.AtelierViewport), {
  ssr: false,
  loading: () => null,
});

export function ViewportHost({ state, compare, preview, ...rest }: AtelierViewportProps) {
  const shownCompare = useMemo(() => (compare ? { ...compare, before: forDisplay(compare.before) } : compare), [compare]);
  const shownPreview = useMemo(() => (preview ? { ...preview, state: forDisplay(preview.state) } : preview), [preview]);
  return <Viewport {...rest} state={forDisplay(state)} compare={shownCompare} preview={shownPreview} />;
}

export const resolveBlobUrl = (hash: string) => `/api/blobs/${hash}`;
