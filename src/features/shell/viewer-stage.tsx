"use client";
/**
 * The light read-only 3D viewer used by Folio, Discover and House (AtelierViewer contract, src/contracts/viewport.ts).
 * Loaded client-side only (next/dynamic, ssr: false) from codex-engine's "@/three/viewer".
 */
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { useMemo, useState, type ReactNode } from "react";
import type { DesignState, StandardView } from "@/contracts/design-state";
import type { ViewportError } from "@/contracts/viewport";
import { cx } from "./editorial";

const AtelierViewer = dynamic(() => import("@/three/viewer"), {
  ssr: false,
  loading: () => <StageMessage kind="loading" />,
});

export const blobUrl = (hash: string) => `/api/blobs/${hash}`;

export { VIEWER_READY } from "./engine";

/** Loading, or why there is no 3D: a device without WebGL is told so plainly (no error codes on screen). */
function StageMessage({ kind }: { kind: "loading" | "error" | "unavailable" }) {
  const t = useTranslations("shell.viewer");
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-surface-2 px-6 text-center">
      {kind === "loading" ? (
        <span
          aria-hidden="true"
          className="size-4 animate-spin rounded-pill border border-ink-3/40 border-t-ink-2 motion-reduce:animate-none"
        />
      ) : null}
      <p role={kind === "error" ? "alert" : "status"} className="text-ui-md text-ink-2">
        {kind === "loading" ? t("loading") : kind === "unavailable" ? t("pending") : t("error")}
      </p>
    </div>
  );
}

export function ViewerStage({
  state,
  initialView = "three_quarter",
  interactive = true,
  autoRotate = true,
  className,
  fallback,
  hint,
  onError,
  background,
  resolveBlobUrl = blobUrl,
}: {
  state: DesignState;
  initialView?: StandardView;
  interactive?: boolean;
  autoRotate?: boolean;
  className?: string;
  /** Shown instead of a message when the scene cannot render (e.g. the piece's rendered preview). */
  fallback?: ReactNode;
  /** How to interact ("Drag to turn…"), shown only while a scene is actually on screen. */
  hint?: string;
  /** Told when the scene cannot render (after the stage has switched to its fallback). */
  onError?: (error: ViewportError) => void;
  /** Display-only stage colour (hex), e.g. the page background so the garment floats on the page. */
  background?: string;
  /**
   * Where a blob hash is fetched from. Default: the authorised blob route (/api/blobs/<hash>). A garment generated in
   * the browser (buildGarmentGlb → object URL, as /create and the deck's cover do) passes its own resolver.
   */
  resolveBlobUrl?: (hash: string) => string;
}) {
  const [error, setError] = useState<ViewportError | null>(null);
  // Public viewing shows the garment itself: the engine places the dress form at its native size, so it covers the
  // front of fitted pieces (QA-040). Display only — the piece's design state is never changed.
  const display = useMemo(
    () => (state.presentation.mannequin ? { ...state, presentation: { ...state.presentation, mannequin: false } } : state),
    [state],
  );
  return (
    <div className={cx("relative h-full w-full overflow-hidden", className)}>
      {error ? (
        (fallback ?? <StageMessage kind={error.code === "webgl_unavailable" ? "unavailable" : "error"} />)
      ) : (
        <AtelierViewer
          state={display}
          background={background}
          resolveBlobUrl={resolveBlobUrl}
          initialView={initialView}
          interactive={interactive}
          autoRotate={autoRotate}
          onError={(e) => {
            setError(e);
            onError?.(e);
          }}
          className="h-full w-full"
        />
      )}
      {hint && !error ? <p className="pointer-events-none absolute bottom-3 left-3 text-ui-md text-ink-2">{hint}</p> : null}
    </div>
  );
}
