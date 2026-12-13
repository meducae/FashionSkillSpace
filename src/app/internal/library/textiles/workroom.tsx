"use client";

import dynamic from "next/dynamic";
import { useCallback } from "react";
import type { DesignState } from "@/contracts/design-state";
import type { ViewportApi } from "@/contracts/viewport";

const Viewport = dynamic(() => import("@/three/viewport"), { ssr: false });

export function Workroom({ state, glbUrl }: { state: DesignState; glbUrl: string }) {
  const resolveBlobUrl = useCallback(() => glbUrl, [glbUrl]);
  const ready = useCallback((api: ViewportApi) => {
    api.setView("three_quarter", { animate: false });
    requestAnimationFrame(() => requestAnimationFrame(() => { window.__ATELIER_READY__ = true; }));
  }, []);
  return <main data-surface="atelier" style={{ position: "fixed", inset: 0 }}>
    <style>{"nextjs-portal { display:none }"}</style>
    <Viewport state={state} resolveBlobUrl={resolveBlobUrl} onReady={ready}
      onError={error => console.error("Textile proof", error)} />
  </main>;
}
