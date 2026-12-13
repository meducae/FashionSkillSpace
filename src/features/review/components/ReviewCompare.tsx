"use client";
/**
 * Base vs proposed: the 3D viewer in split or toggle mode (one shared camera), plus the stored previews of both
 * versions side by side per view when they exist (captured at fixed framing, so they line up).
 */
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { AssetManifest } from "@/contracts/asset";
import type { VersionDetail } from "@/contracts/domain";
import { ToggleButton, ToggleButtonGroup } from "@/ui";
import { ViewportHost, resolveBlobUrl } from "@/features/workspace/viewport/ViewportHost";
import { PreviewImage } from "@/features/project/components/PreviewImage";

export function ReviewCompare({ proposed, base, manifest }: { proposed: VersionDetail; base: VersionDetail | null; manifest: AssetManifest }) {
  const t = useTranslations("review");
  const [mode, setMode] = useState<"split" | "toggle">("split");
  const [showing, setShowing] = useState<"before" | "after">("after");
  const [split, setSplit] = useState(0.5);
  const stage = useRef<HTMLDivElement>(null);

  const setFromX = (x: number) => {
    const r = stage.current?.getBoundingClientRect();
    if (r) setSplit(Math.min(0.98, Math.max(0.02, (x - r.left) / r.width)));
  };
  const views = (["front", "three_quarter", "back"] as const).filter(
    (v) => proposed.previews.some((p) => p.view === v) || base?.previews.some((p) => p.view === v),
  );

  return (
    <div className="flex flex-col gap-3">
      {base && (
        <div className="flex flex-wrap items-center gap-2">
          <ToggleButtonGroup
            aria-label={t("compare.mode")}
            selectionMode="single"
            disallowEmptySelection
            selectedKeys={[mode]}
            onSelectionChange={(k) => setMode([...k][0] as "split" | "toggle")}
          >
            <ToggleButton id="split" size="sm">
              {t("compare.split")}
            </ToggleButton>
            <ToggleButton id="toggle" size="sm">
              {t("compare.toggle")}
            </ToggleButton>
          </ToggleButtonGroup>
          {mode === "toggle" && (
            <ToggleButtonGroup
              aria-label={t("compare.showing")}
              selectionMode="single"
              disallowEmptySelection
              selectedKeys={[showing]}
              onSelectionChange={(k) => setShowing([...k][0] as "before" | "after")}
            >
              <ToggleButton id="before" size="sm">
                {t("compare.before", { number: base.number })}
              </ToggleButton>
              <ToggleButton id="after" size="sm">
                {t("compare.after", { number: proposed.number })}
              </ToggleButton>
            </ToggleButtonGroup>
          )}
        </div>
      )}
      <div ref={stage} className="relative aspect-[16/9] max-h-[58dvh] w-full overflow-hidden rounded-media bg-viewport">
        <ViewportHost
          state={proposed.state}
          manifest={manifest}
          resolveBlobUrl={resolveBlobUrl}
          mode="navigate"
          compare={base ? { before: base.state, mode, split, showing } : null}
          // Same signal as the studio, for screenshot/e2e tooling (render service `wait=ready`, QA idle-render probe).
          onReady={() => {
            (window as Window & { __ATELIER_READY__?: boolean }).__ATELIER_READY__ = true;
          }}
          className="h-full w-full"
        />
        {base && mode === "split" && (
          <div
            role="slider"
            tabIndex={0}
            aria-label={t("compare.divider")}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(split * 100)}
            className="group absolute inset-y-0 z-10 w-6 -translate-x-1/2 cursor-ew-resize touch-none outline-none"
            style={{ left: `${split * 100}%` }}
            onPointerDown={(e) => {
              (e.target as HTMLElement).setPointerCapture(e.pointerId);
              setFromX(e.clientX);
            }}
            onPointerMove={(e) => (e.target as HTMLElement).hasPointerCapture(e.pointerId) && setFromX(e.clientX)}
            onKeyDown={(e) => {
              const step = e.shiftKey ? 0.1 : 0.02;
              if (e.key === "ArrowLeft") setSplit((s) => Math.max(0.02, s - step));
              else if (e.key === "ArrowRight") setSplit((s) => Math.min(0.98, s + step));
              else return;
              e.preventDefault();
            }}
          >
            <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-ink/70 group-focus-visible:bg-focus" />
            <span className="absolute top-1/2 left-1/2 h-8 w-4 -translate-x-1/2 -translate-y-1/2 rounded-pill bg-surface shadow-float" />
          </div>
        )}
        {base && mode === "split" && (
          <>
            <span className="pointer-events-none absolute top-2 left-2 rounded-control bg-surface/90 px-1.5 py-0.5 font-mono text-ui-xs text-ink-2">V{base.number}</span>
            <span className="pointer-events-none absolute top-2 right-2 rounded-control bg-surface/90 px-1.5 py-0.5 font-mono text-ui-xs text-ink">V{proposed.number}</span>
          </>
        )}
      </div>
      {views.length > 0 && (
        <div className="grid grid-cols-3 gap-3" aria-label={t("compare.previews")}>
          {views.map((view) => {
            const before = base?.previews.find((p) => p.view === view);
            const after = proposed.previews.find((p) => p.view === view);
            return (
              <figure key={view} className="flex flex-col gap-1">
                <div className="grid grid-cols-2 gap-1">
                  {[before, after].map((p, i) =>
                    p ? (
                      <span key={i} className="block aspect-square w-full overflow-hidden rounded-media">
                        <PreviewImage
                          key={p.url}
                          src={p.url}
                          fallback={
                            <span className="flex h-full w-full items-center justify-center bg-surface-2 text-ui-xs text-ink-3">{t("compare.noPreview")}</span>
                          }
                        />
                      </span>
                    ) : (
                      <span key={i} className="flex aspect-square items-center justify-center rounded-media bg-surface-2 text-ui-xs text-ink-3">
                        {t("compare.noPreview")}
                      </span>
                    ),
                  )}
                </div>
                <figcaption className="text-ui-xs text-ink-3">{t(`compare.view.${view}`)}</figcaption>
              </figure>
            );
          })}
        </div>
      )}
    </div>
  );
}
