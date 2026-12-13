"use client";
/**
 * The only place the workspace (and the review page) loads the 3D viewport: codex-engine's `AtelierViewport`.
 * Client-only (WebGL), lazy. Every state passes through `forDisplay` (display-only adjustments, see display.ts).
 */
import dynamic from "next/dynamic";
import { useCallback, useMemo, useState } from "react";
import type { AtelierViewportProps, ViewportApi } from "@/contracts/viewport";
import { forDisplay } from "./display";

const Viewport = dynamic<AtelierViewportProps>(() => import("@/three/viewport").then((m) => m.AtelierViewport), {
  ssr: false,
  loading: () => null,
});

export function ViewportHost({ state, compare, preview, onReady, ...rest }: AtelierViewportProps) {
  // Unknown until the engine has loaded the garment: the form stays hidden until it reports a clean fit.
  const [fits, setFits] = useState(false);
  const ready = useCallback(
    (api: ViewportApi) => {
      setFits(api.hasFittedMannequin);
      onReady?.(api);
    },
    [onReady],
  );
  const shownCompare = useMemo(() => (compare ? { ...compare, before: forDisplay(compare.before, fits) } : compare), [compare, fits]);
  const shownPreview = useMemo(() => (preview ? { ...preview, state: forDisplay(preview.state, fits) } : preview), [preview, fits]);
  return <Viewport {...rest} onReady={ready} state={forDisplay(state, fits)} compare={shownCompare} preview={shownPreview} />;
}

export const resolveBlobUrl = (hash: string) => `/api/blobs/${hash}`;
