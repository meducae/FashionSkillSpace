"use client";
/**
 * The light read-only 3D viewer used by Folio, Discover and House (AtelierViewer contract, src/contracts/viewport.ts).
 * Loaded client-side only. Until codex-engine ships "@/three/viewer", this resolves to the dev stub.
 */
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { useState } from "react";
import type { DesignState, StandardView } from "@/contracts/design-state";
import type { ViewportError } from "@/contracts/viewport";
import { cx } from "./editorial";

const AtelierViewer = dynamic(() => import("./dev/atelier-viewer-stub"), {
  ssr: false,
  loading: () => <StageMessage kind="loading" />,
});

export const blobUrl = (hash: string) => `/api/blobs/${hash}`;

export { VIEWER_READY } from "./engine";

function StageMessage({ kind, detail }: { kind: "loading" | "error"; detail?: string }) {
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
        {kind === "loading" ? t("loading") : t("error")}
      </p>
      {detail ? <p className="font-mono text-ui-xs text-ink-3">{detail}</p> : null}
    </div>
  );
}

export function ViewerStage({
  state,
  initialView = "three_quarter",
  interactive = true,
  autoRotate = true,
  className,
}: {
  state: DesignState;
  initialView?: StandardView;
  interactive?: boolean;
  autoRotate?: boolean;
  className?: string;
}) {
  const [error, setError] = useState<ViewportError | null>(null);
  return (
    <div className={cx("relative h-full w-full overflow-hidden", className)}>
      {error ? (
        <StageMessage kind="error" detail={error.code} />
      ) : (
        <AtelierViewer
          state={state}
          resolveBlobUrl={blobUrl}
          initialView={initialView}
          interactive={interactive}
          autoRotate={autoRotate}
          onError={setError}
          className="h-full w-full"
        />
      )}
    </div>
  );
}
