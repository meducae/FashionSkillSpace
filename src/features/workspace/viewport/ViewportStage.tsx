"use client";
/**
 * Centre stage: the 3D viewport and the few overlays that explain what it is showing right now
 * (working copy · a past version · a comparison · an AI preview). Nothing decorative is drawn over the garment.
 */
import { useCallback, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { AnimatePresence, motion } from "motion/react";
import type { DesignState } from "@/contracts/design-state";
import type {
  AtelierViewportProps,
  CompareSpec,
  PreviewSpec,
  ViewportAnnotation,
} from "@/contracts/viewport";
import {
  Button,
  ErrorState,
  ProgressBar,
  Slider,
  ToggleButton,
  ToggleButtonGroup,
} from "@/ui";
import { shallowEqual, useStore } from "../state/store";
import { isDirty } from "../state/workspace";
import { WsIcon } from "../ui/icons";
import { useWorkspace } from "../WorkspaceContext";
import { ViewportHost, resolveBlobUrl } from "./ViewportHost";
import { presenceIndex } from "@/ui/avatar";

const EASE = [0.22, 1, 0.36, 1] as const;

function useDisplayed(): {
  state: DesignState;
  compare: CompareSpec | null;
  preview: PreviewSpec | null;
} {
  const { store, versions } = useWorkspace();
  const s = useStore(
    store,
    (st) => ({
      working: st.history.present,
      viewing: st.viewing,
      compare: st.compare,
      preview: st.preview,
    }),
    shallowEqual,
  );
  return useMemo(() => {
    if (s.compare) {
      const before = versions.peek(s.compare.beforeId)?.state;
      const after =
        s.compare.afterId === "working"
          ? s.working
          : versions.peek(s.compare.afterId)?.state;
      if (before && after) {
        return {
          state: after,
          compare: {
            before,
            mode: s.compare.mode,
            split: s.compare.split,
            showing: s.compare.showing,
          },
          preview: null,
        };
      }
    }
    if (s.viewing)
      return { state: s.viewing.state, compare: null, preview: null };
    return {
      state: s.working,
      compare: null,
      preview: s.preview
        ? { state: s.preview.state, changedPartIds: s.preview.changedPartIds }
        : null,
    };
  }, [s, versions]);
}

function SplitHandle() {
  const t = useTranslations("workspace");
  const { store, actions } = useWorkspace();
  const split = useStore(store, (s) => s.compare?.split ?? 0.5);
  const ref = useRef<HTMLDivElement>(null);
  const setFromClientX = (x: number) => {
    const parent = ref.current?.parentElement;
    if (!parent) return;
    const r = parent.getBoundingClientRect();
    actions.setCompare({
      split: Math.min(0.98, Math.max(0.02, (x - r.left) / r.width)),
    });
  };
  return (
    <div
      ref={ref}
      role="slider"
      tabIndex={0}
      aria-label={t("compare.splitLabel")}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(split * 100)}
      aria-orientation="horizontal"
      className="group absolute inset-y-0 z-10 w-6 -translate-x-1/2 cursor-ew-resize touch-none outline-none"
      style={{ left: `${split * 100}%` }}
      onPointerDown={(e) => {
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
        setFromClientX(e.clientX);
      }}
      onPointerMove={(e) => {
        if ((e.target as HTMLElement).hasPointerCapture(e.pointerId))
          setFromClientX(e.clientX);
      }}
      onKeyDown={(e) => {
        const step = e.shiftKey ? 0.1 : 0.02;
        if (e.key === "ArrowLeft")
          actions.setCompare({ split: Math.max(0.02, split - step) });
        else if (e.key === "ArrowRight")
          actions.setCompare({ split: Math.min(0.98, split + step) });
        else return;
        e.preventDefault();
      }}
    >
      <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-ink/70 group-focus-visible:bg-focus" />
      <span className="absolute top-1/2 left-1/2 flex h-8 w-4 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-control border border-line-strong bg-surface text-ink-2 group-focus-visible:outline-2 group-focus-visible:outline-focus">
        <span aria-hidden className="h-3 w-px bg-ink-3" />
      </span>
    </div>
  );
}

function CompareBar() {
  const t = useTranslations("workspace");
  const { store, actions, lookups } = useWorkspace();
  const compare = useStore(store, (s) => s.compare);
  if (!compare) return null;
  const label = (id: string | "working") => {
    if (id === "working") return t("compare.working");
    const v = lookups.version(id);
    return v ? `V${v.number}` : "—";
  };
  return (
    <div className="pointer-events-auto flex items-center gap-2 rounded-toolbar border border-line bg-surface/95 px-2 py-1 text-ui-sm shadow-overlay">
      <span
        className={
          compare.beforeId === "working" ? "text-ink-2" : "font-mono text-ink-2"
        }
      >
        {label(compare.beforeId)}
      </span>
      <span aria-hidden className="text-ink-3">
        →
      </span>
      <span
        className={
          compare.afterId === "working" ? "text-ink" : "font-mono text-ink"
        }
      >
        {label(compare.afterId)}
      </span>
      <span aria-hidden className="mx-1 h-4 w-px bg-line" />
      <ToggleButtonGroup
        aria-label={t("compare.mode")}
        selectionMode="single"
        disallowEmptySelection
        selectedKeys={[compare.mode]}
        onSelectionChange={(keys) => {
          const mode = [...keys][0] as "split" | "toggle" | undefined;
          if (mode) actions.setCompare({ mode });
        }}
      >
        <ToggleButton id="split" size="xs" label={t("compare.split")}>
          {t("compare.split")}
        </ToggleButton>
        <ToggleButton id="toggle" size="xs" label={t("compare.toggle")}>
          {t("compare.toggle")}
        </ToggleButton>
      </ToggleButtonGroup>
      {compare.mode === "toggle" && (
        <ToggleButtonGroup
          aria-label={t("compare.showing")}
          selectionMode="single"
          disallowEmptySelection
          selectedKeys={[compare.showing]}
          onSelectionChange={(keys) => {
            const showing = [...keys][0] as "before" | "after" | undefined;
            if (showing) actions.setCompare({ showing });
          }}
        >
          <ToggleButton id="before" size="xs">
            {t("compare.before")}
          </ToggleButton>
          <ToggleButton id="after" size="xs">
            {t("compare.after")}
          </ToggleButton>
        </ToggleButtonGroup>
      )}
      <Button
        variant="quiet"
        size="xs"
        icon={<WsIcon name="close" />}
        onPress={() => actions.stopCompare()}
      >
        {t("compare.close")}
      </Button>
    </div>
  );
}

function CompactCompare() {
  const t = useTranslations("workspace");
  const { store, actions, lookups } = useWorkspace();
  const compare = useStore(store, (s) => s.compare);
  if (!compare) return null;
  const label = (id: string | "working") => (id === "working" ? t("compare.working") : `V${lookups.version(id)?.number ?? "—"}`);
  return (
    <div className="pointer-events-auto flex items-center gap-2 rounded-toolbar border border-line bg-surface/95 py-1 pr-1 pl-3 text-ui-sm shadow-overlay">
      <span className="min-w-0 truncate text-ink-2">
        {label(compare.beforeId)} <span aria-hidden>→</span> {label(compare.afterId)}
      </span>
      <Button variant="secondary" size="sm" onPress={() => actions.stopCompare()}>
        {t("compare.close")}
      </Button>
    </div>
  );
}

function ContextBanner({ compact = false }: { compact?: boolean }) {
  const t = useTranslations("workspace");
  const { store, actions, caps } = useWorkspace();
  const { viewing, preview, compare, pendingPin, mode, base, dirty } = useStore(
    store,
    (s) => ({
      viewing: s.viewing,
      preview: s.preview,
      compare: !!s.compare,
      pendingPin: !!s.pendingPin,
      mode: s.mode,
      base: s.base,
      dirty: isDirty(s),
    }),
    shallowEqual,
  );

  let content: React.ReactNode = null;
  if (compare) content = compact ? <CompactCompare /> : <CompareBar />;
  else if (viewing && compact) {
    content = (
      <div className="pointer-events-auto flex items-center gap-2 rounded-toolbar border border-line bg-surface/95 py-1 pr-1 pl-3 text-ui-sm shadow-overlay">
        <span className="min-w-0 truncate">
          <span className="font-mono text-ink">V{viewing.number}</span> <span className="text-ink-3">· {t("viewing.readOnly")}</span>
        </span>
        <Button variant="secondary" size="sm" onPress={() => actions.backToWorking()}>
          {t("viewing.back")}
        </Button>
      </div>
    );
  } else if (viewing) {
    const author = viewing.author.name;
    content = (
      <div className="pointer-events-auto flex items-center gap-2 rounded-toolbar border border-line bg-surface/95 py-1 pr-1 pl-3 text-ui-sm shadow-overlay">
        <span>
          <span className="font-mono text-ink">V{viewing.number}</span>{" "}
          <span className="text-ink-2">
            {t("viewing.by", { name: author })}
          </span>{" "}
          <span className="text-ink-3">· {t("viewing.readOnly")}</span>
        </span>
        <span aria-hidden className="mx-1 h-4 w-px bg-line" />
        {base && base.id !== viewing.id && (
          <Button
            variant="quiet"
            size="xs"
            onPress={() =>
              void actions.startCompare(viewing.id, dirty ? "working" : base.id)
            }
          >
            {t("viewing.compareWithCurrent")}
          </Button>
        )}
        {caps.has("design.version") &&
          base &&
          base.id !== viewing.id &&
          viewing.alternativeId === store.get().alternativeId && (
            <Button
              variant="quiet"
              size="xs"
              icon={<WsIcon name="restore" />}
              onPress={() =>
                actions.openDialog({ kind: "restore", versionId: viewing.id })
              }
            >
              {t("viewing.restore")}
            </Button>
          )}
        {caps.has("design.alternative") && (
          <Button
            variant="quiet"
            size="xs"
            icon={<WsIcon name="alternative" />}
            onPress={() =>
              actions.openDialog({
                kind: "alternative",
                fromVersionId: viewing.id,
              })
            }
          >
            {t("viewing.newAlternative")}
          </Button>
        )}
        <Button
          variant="secondary"
          size="xs"
          onPress={() => actions.backToWorking()}
        >
          {t("viewing.back")}
        </Button>
      </div>
    );
  } else if (preview && compact) {
    content = (
      <div className="pointer-events-auto flex max-w-full items-center gap-2 rounded-toolbar border border-ai/50 bg-surface/95 py-1 pr-1 pl-3 text-ui-sm shadow-overlay">
        <WsIcon name="ai" className="shrink-0 text-ai" />
        <span className="min-w-0 truncate text-ink">{preview.label}</span>
        <Button variant="secondary" size="sm" onPress={() => actions.previewState(null)}>
          {t("preview.stop")}
        </Button>
      </div>
    );
  } else if (preview) {
    content = (
      <div className="pointer-events-auto flex items-center gap-2 rounded-toolbar border border-ai/50 bg-surface/95 py-1 pr-1 pl-3 text-ui-sm shadow-overlay">
        <WsIcon name="ai" className="text-ai" />
        <span className="text-ink-2">{t("preview.label")}</span>
        <span className="max-w-80 truncate text-ink">{preview.label}</span>
        <span className="text-ink-3">
          {t("preview.parts", { count: preview.changedPartIds.length })}
        </span>
        <Button
          variant="secondary"
          size="xs"
          onPress={() => actions.previewState(null)}
        >
          {t("preview.stop")}
        </Button>
      </div>
    );
  } else if (mode === "annotate") {
    content = (
      <div className="pointer-events-auto flex items-center gap-2 rounded-toolbar border border-line bg-surface/95 py-1 pr-1 pl-3 text-ui-sm text-ink-2 shadow-overlay">
        <WsIcon name="pin" className="shrink-0" />
        <span className="min-w-0">{pendingPin ? t("annotate.writeNote") : compact ? t("mobile.annotateHint") : t("annotate.hint")}</span>
        {/* Phones have no Esc key: the way out is on screen. */}
        {compact && !pendingPin && (
          <Button variant="secondary" size="sm" onPress={() => (store.get().anchorRequest ? actions.cancelPin() : actions.setMode("navigate"))}>
            {t("common.cancel")}
          </Button>
        )}
      </div>
    );
  }


  return (
    <>
        <div
          className={
            compact
              ? // Phones: along the bottom of the view, clear of undo/redo (top right) and the view reset (bottom right).
                "pointer-events-none absolute inset-x-0 bottom-0 z-20 flex justify-start p-3 pr-16"
              : "pointer-events-none absolute inset-x-0 top-0 z-20 flex justify-center p-3"
          }
        >
        <AnimatePresence mode="wait" initial={false}>
          {content && (
            <motion.div
              key={
                compare
                  ? "compare"
                  : viewing
                    ? `v-${viewing.id}`
                    : preview
                      ? "preview"
                      : "annotate"
              }
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: EASE }}
            >
              {content}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}

function LineMovedNotice({ compact = false }: { compact?: boolean }) {
  const t = useTranslations("workspace");
  const { boot, store, actions } = useWorkspace();
  const { baseId, baseNumber, dirty, alternativeId } = useStore(
    store,
    (s) => ({
      baseId: s.base?.id ?? null,
      baseNumber: s.base?.number ?? 0,
      dirty: isDirty(s),
      alternativeId: s.alternativeId,
    }),
    shallowEqual,
  );
  const alt = boot.design.alternatives.find((a) => a.id === alternativeId);
  const head = alt?.headVersionId
    ? boot.versions.find((v) => v.id === alt.headVersionId)
    : null;
  const [busy, setBusy] = useState(false);
  if (
    !head ||
    !baseId ||
    head.id === baseId ||
    head.number < baseNumber ||
    !dirty
  )
    return null;
  return (
    <div
      className={
        compact
          ? "pointer-events-auto absolute inset-x-3 top-[68px] z-20 flex flex-wrap items-center gap-2 rounded-popover border border-warning/50 bg-surface px-3 py-2 text-ui-sm shadow-overlay"
          : "pointer-events-auto absolute top-12 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-toolbar border border-warning/50 bg-surface px-3 py-1.5 text-ui-sm shadow-overlay"
      }
    >
      <WsIcon name="warning" className="text-warning" />
      <span className="text-ink-2">
        {t("lineMoved.text", {
          name: head.author.name,
          number: head.number,
          base: baseNumber,
        })}
      </span>
      {!compact && (
        <Button
          variant="quiet"
          size="xs"
          onPress={() => void actions.startCompare(head.id, "working")}
        >
          {t("lineMoved.compare")}
        </Button>
      )}
      <Button
        variant="secondary"
        size="xs"
        isPending={busy}
        onPress={async () => {
          setBusy(true);
          try {
            await actions.openConflict({ head });
          } finally {
            setBusy(false);
          }
        }}
      >
        {t("lineMoved.bring", { number: head.number })}
      </Button>
    </div>
  );
}

function PatternControl() {
  const t = useTranslations("workspace");
  const { store, actions } = useWorkspace();
  const { mode, progress } = useStore(
    store,
    (s) => ({ mode: s.mode, progress: s.patternProgress }),
    shallowEqual,
  );
  if (mode !== "pattern") return null;
  return (
    <div className="pointer-events-auto absolute bottom-[72px] left-1/2 z-20 w-72 -translate-x-1/2 rounded-popover bg-surface px-4 py-3 shadow-float">
      <Slider
        label={t("pattern.label")}
        minValue={0}
        maxValue={1}
        step={0.01}
        value={progress}
        formatOptions={{ style: "percent" }}
        onChange={(v) =>
          actions.setPatternProgress(Array.isArray(v) ? v[0]! : v)
        }
      />
    </div>
  );
}

/** A capability probe: the engine reports any failure as webgl_unavailable, which must not be shown when WebGL2 works. */
function canCreateWebGL2(): boolean {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}

function StatusLayer({ onRetry }: { onRetry: () => void }) {
  const t = useTranslations("workspace");
  const { store } = useWorkspace();
  const status = useStore(store, (s) => s.viewport);
  if (status.kind === "ready") return null;
  if (status.kind === "error") {
    return (
      <div className="absolute inset-0 z-30 flex items-center justify-center bg-bg/90">
        <ErrorState
          title={t(`viewportError.${status.error.code}.title`)}
          description={t(`viewportError.${status.error.code}.description`)}
          onRetry={
            status.error.code === "webgl_unavailable" ? undefined : onRetry
          }
          retryLabel={t("viewportError.reload")}
        />
      </div>
    );
  }
  return (
    <div className="pointer-events-none absolute inset-x-0 top-16 z-20 px-4">
      <ProgressBar
        aria-label={t("viewport.loading")}
        label={t("viewport.loading")}
        value={Math.round(status.progress * 100)}
        className="mx-auto max-w-64"
      />
    </div>
  );
}

/** `compact`: the phone studio (one-line banners with an on-screen way out; no pattern-pieces control). */
export function ViewportStage({ compact = false }: { compact?: boolean } = {}) {
  const t = useTranslations("workspace");
  const { boot, store, actions, viewportApiRef } = useWorkspace();
  const displayed = useDisplayed();
  const ui = useStore(
    store,
    (s) => ({
      mode: s.mode,
      selectedPartId: s.selectedPartId,
      activeNoteId: s.activeNoteId,
      pendingPin: s.pendingPin,
      patternProgress: s.patternProgress,
      comparing: !!s.compare && s.compare.mode === "split",
    }),
    shallowEqual,
  );
  const [mountKey, setMountKey] = useState(0);

  const annotations = useMemo<ViewportAnnotation[]>(() => {
    const list: ViewportAnnotation[] = boot.notes
      .filter((n) => n.anchor && !n.parentId)
      .map((n) => ({
        id: n.id,
        anchor: n.anchor!,
        label: String(n.number),
        kind: n.kind,
        status: n.resolvedAt ? "resolved" : "open",
        // Pins carry their author's presence colour (fit and AI notes keep their semantic marker colours).
        color: n.kind === "note" && n.author ? `var(--a-presence-${presenceIndex(n.author.id)})` : undefined,
      }));
    if (ui.pendingPin)
      list.push({
        id: "__pending",
        anchor: ui.pendingPin,
        label: "+",
        kind: "note",
        status: "open",
      });
    return list;
  }, [boot.notes, ui.pendingPin]);

  const onReady = useCallback<NonNullable<AtelierViewportProps["onReady"]>>(
    (api) => {
      viewportApiRef.current = api;
      store.set({ viewport: { kind: "ready" }, mannequinFits: api.hasFittedMannequin });
      void actions.viewportReady();
      // Signal for screenshot/e2e tooling (render service `wait=ready`, QA idle-render probe).
      (window as Window & { __ATELIER_READY__?: boolean }).__ATELIER_READY__ = true;
    },
    [store, viewportApiRef, actions],
  );

  return (
    <section
      aria-label={t("viewport.label")}
      className="relative h-full min-h-0 overflow-hidden bg-viewport"
    >
      <ViewportHost
        key={mountKey}
        state={displayed.state}
        manifest={boot.baseAsset.manifest}
        resolveBlobUrl={resolveBlobUrl}
        mode={ui.mode}
        selectedPartId={ui.selectedPartId}
        onSelectPart={(id) => actions.selectPart(id)}
        onHoverPart={(id) => actions.hoverPart(id)}
        annotations={annotations}
        activeAnnotationId={ui.activeNoteId}
        onAnnotationClick={(id) =>
          id === "__pending" ? undefined : actions.focusNote(id)
        }
        onPlaceAnnotation={(anchor) => actions.placePin(anchor)}
        compare={displayed.compare}
        preview={displayed.preview}
        patternProgress={ui.patternProgress}
        onReady={onReady}
        onError={(error) => {
          // Keep the real code for diagnosis; only blame the browser when it truly cannot make a WebGL2 context.
          console.error("[atelier] 3D viewport error", error.code, error.message);
          const shown =
            error.code === "webgl_unavailable" && canCreateWebGL2()
              ? { ...error, code: "unknown" as const }
              : error;
          store.set({ viewport: { kind: "error", error: shown } });
        }}
        onProgress={(progress) => {
          if (store.get().viewport.kind !== "ready")
            store.set({ viewport: { kind: "loading", progress } });
        }}
        className="h-full w-full"
      />
      {ui.comparing && <SplitHandle />}
      <ContextBanner compact={compact} />
      <LineMovedNotice compact={compact} />
      {!compact && <PatternControl />}
      <StatusLayer
        onRetry={() => {
          viewportApiRef.current = null;
          store.set({ viewport: { kind: "loading", progress: 0 } });
          setMountKey((k) => k + 1);
        }}
      />
    </section>
  );
}
