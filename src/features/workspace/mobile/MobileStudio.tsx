"use client";
/**
 * The studio on phones and small tablets (below 1024 px), UX v3 / D-022: the garment fills the screen; a minimal top
 * bar (back, piece, save state, Save version); a floating bottom bar opens one sheet at a time — Edit (part, fabric,
 * colour), Notes, Versions, AI. At the lower snap the sheet is non-modal and the 3D view shrinks to the space above it,
 * so the garment stays whole and tappable. Desktop-only tools (pattern pieces, print placement, replacing the 3D
 * garment) are named, not hidden silently.
 */
import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { BottomSheet, IconButton, type SnapPoint } from "@/ui";
import { canEditScope } from "../controller";
import { shallowEqual, useStore } from "../state/store";
import type { MobileSheet } from "../state/workspace";
import { WsIcon, type WsIconName } from "../ui/icons";
import { useWorkspace } from "../WorkspaceContext";
import { ViewportStage } from "../viewport/ViewportStage";
import { WorkspaceDialogs } from "../dialogs/WorkspaceDialogs";
import { NotesPanel } from "../panels/NotesPanel";
import { AiPanel } from "../panels/RightPanel";
import { AI_AVAILABLE } from "../integrations/ai";
import { MobileTopBar } from "./MobileTopBar";
import { MobileEdit } from "./MobileEdit";
import { MobileVersions } from "./MobileVersions";
import { DesignPanel } from "../panels/DesignPanel";

const SNAPS = [0.42, 0.9];
/** The Creative Director opens at its content (the composer, or the one card), and expands for the whole review. */
const AI_SNAPS: SnapPoint[] = ["content", 0.9];
const MODAL_FROM = 1;

function SheetTitle({ sheet }: { sheet: MobileSheet }) {
  const t = useTranslations("workspace");
  const { store, lookups } = useWorkspace();
  const partId = useStore(store, (s) => s.selectedPartId);
  if (sheet === "edit") return <>{partId ? (lookups.part(partId)?.name ?? t("mobile.editTitle")) : t("mobile.editTitle")}</>;
  if (sheet === "notes") return <>{t("tabs.notes")}</>;
  if (sheet === "versions") return <>{t("mobile.versions")}</>;
  if (sheet === "design") return <>{t("tabs.design")}</>;
  return <>{t("mobile.aiTitle")}</>;
}

/** Floating controls over the garment: undo/redo while editing, and the camera reset (one tap back to the full piece). */
function StageControls() {
  const t = useTranslations("workspace");
  const { store, actions, caps } = useWorkspace();
  const { canUndo, canRedo, viewing, ready } = useStore(
    store,
    (s) => ({ canUndo: s.history.past.length > 0, canRedo: s.history.future.length > 0, viewing: !!s.viewing, ready: s.viewport.kind === "ready" }),
    shallowEqual,
  );
  const editable = canEditScope(caps, "part") && !viewing;
  if (!ready) return null;
  return (
    <>
      {editable && (canUndo || canRedo) && (
        <div className="ui-glass pointer-events-auto absolute top-3 right-3 z-20 flex rounded-toolbar p-1">
          <IconButton label={t("actions.undo")} icon={<WsIcon name="undo" size={20} />} isDisabled={!canUndo} showTooltip={false} onPress={() => actions.undo()} className="size-11" />
          <IconButton label={t("actions.redo")} icon={<WsIcon name="redo" size={20} />} isDisabled={!canRedo} showTooltip={false} onPress={() => actions.redo()} className="size-11" />
        </div>
      )}
      <div className="ui-glass pointer-events-auto absolute right-3 bottom-3 z-20 rounded-toolbar p-1">
        <IconButton label={t("mobile.resetView")} icon={<WsIcon name="frame" size={20} />} showTooltip={false} onPress={() => actions.frame()} className="size-11" />
      </div>
    </>
  );
}

const TOOLS: { id: MobileSheet; icon: WsIconName }[] = [
  { id: "edit", icon: "fabric" },
  { id: "design", icon: "garment" },
  { id: "notes", icon: "note" },
  { id: "versions", icon: "history" },
  { id: "ai", icon: "ai" },
];

function BottomBar({ vertical = false }: { vertical?: boolean }) {
  const t = useTranslations("workspace");
  const { boot, store, actions } = useWorkspace();
  const { sheet, aiRunning } = useStore(store, (s) => ({ sheet: s.sheet, aiRunning: !!s.aiRunId }), shallowEqual);
  const openNotes = boot.notes.filter((n) => !n.parentId && !n.resolvedAt).length;
  // Design (the garment's shape) is offered only for garments created in ATELIER 3D (D-023).
  const hasDesign = useStore(store, (s) => !!(s.viewing?.state ?? s.history.present).garment);
  const label = (id: MobileSheet) =>
    id === "edit"
      ? t("mobile.edit")
      : id === "design"
        ? t("tabs.design")
        : id === "notes"
          ? t("tabs.notes")
          : id === "versions"
            ? t("mobile.versions")
            : t("tabs.ai");
  return (
    <nav
      aria-label={t("mobile.tools")}
      className={
        vertical
          ? "relative z-50 flex w-[76px] shrink-0 flex-col justify-center py-2 pl-2"
          : "relative z-50 shrink-0 px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      }
    >
      <ul className={vertical ? "flex flex-col gap-1 rounded-toolbar bg-surface p-1 shadow-float" : "mx-auto flex max-w-md items-stretch gap-1 rounded-toolbar bg-surface p-1 shadow-float"}>
        {TOOLS.filter((tool) => (tool.id !== "ai" || AI_AVAILABLE) && (tool.id !== "design" || hasDesign)).map((tool) => {
          const active = sheet === tool.id;
          return (
            <li key={tool.id} className="flex flex-1">
              <button
                type="button"
                aria-expanded={active}
                // The Creative Director needs room for its card and composer; the others start at peek, garment in view.
                onClick={() => actions.setSheet(active ? null : tool.id, tool.id === "design" ? MODAL_FROM : 0)}
                className={
                  "relative flex min-h-12 flex-1 flex-col items-center justify-center gap-1 rounded-control px-1 py-1.5 text-ui-xs leading-none outline-none " +
                  "transition-colors duration-(--a-dur-1) focus-visible:ring-2 focus-visible:ring-focus " +
                  (active ? "bg-selection/15 text-selection" : "text-ink-2 active:bg-surface-2")
                }
              >
                <WsIcon name={tool.icon} size={20} />
                <span className="max-w-full truncate">{label(tool.id)}</span>
                {tool.id === "notes" && openNotes > 0 && (
                  <span className="absolute top-1 left-[calc(50%+4px)] min-w-4 rounded-pill bg-accent px-1 text-center font-mono text-ui-xs leading-4 text-ink-inverse">
                    {openNotes}
                  </span>
                )}
                {tool.id === "ai" && aiRunning && (
                  <span aria-hidden className="absolute top-1.5 left-[calc(50%+6px)] size-2 rounded-pill bg-ai motion-safe:animate-pulse" />
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function SheetBody({ sheet }: { sheet: MobileSheet }) {
  if (sheet === "edit") return <MobileEdit />;
  if (sheet === "notes")
    return (
      // The notes panel was drawn for the desktop column with its own 12 px inset: line its text up with the title.
      <div className="-mx-3 flex flex-col">
        <NotesPanel />
      </div>
    );
  if (sheet === "versions") return <MobileVersions />;
  if (sheet === "design") return <DesignPanel layout="sheet" />;
  return AI_AVAILABLE ? <AiPanel embedded /> : null;
}

/** Landscape phones: the sheet becomes a panel on the right, the garment keeps the full height on its left. */
function SidePanel({ sheet, width }: { sheet: MobileSheet; width: number }) {
  const t = useTranslations("workspace");
  const { actions } = useWorkspace();
  const titleId = useId();
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    ref.current?.focus({ preventScroll: true });
    return () => {
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, [sheet]);
  return (
    <section
      ref={ref}
      role="dialog"
      aria-labelledby={titleId}
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          actions.setSheet(null);
        }
      }}
      style={{ width }}
      className="absolute inset-y-0 right-0 z-40 flex flex-col overflow-hidden rounded-l-surface bg-surface shadow-overlay outline-none"
    >
      <div className="flex min-h-12 shrink-0 items-center gap-2 pr-2 pl-5">
        <h2 id={titleId} className="min-w-0 flex-1 truncate font-display text-ui-lg font-semibold text-ink">
          <SheetTitle sheet={sheet} />
        </h2>
        <IconButton label={t("mobile.close")} icon={<WsIcon name="close" />} variant="quiet" showTooltip={false} onPress={() => actions.setSheet(null)} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4">
        <SheetBody sheet={sheet} />
      </div>
    </section>
  );
}

const LANDSCAPE_QUERY = "(orientation: landscape) and (max-height: 540px)";

function useLandscapePhone(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(LANDSCAPE_QUERY);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(LANDSCAPE_QUERY).matches,
    () => false,
  );
}

export function MobileStudio() {
  const { store, actions } = useWorkspace();
  const { sheet, sheetSnap, mode, pendingPin, anchorRequest, selectedPartId, activeNoteId, rightTab } = useStore(
    store,
    (s) => ({
      sheet: s.sheet,
      sheetSnap: s.sheetSnap,
      mode: s.mode,
      pendingPin: !!s.pendingPin,
      anchorRequest: !!s.anchorRequest,
      selectedPartId: s.selectedPartId,
      activeNoteId: s.activeNoteId,
      rightTab: s.rightTab,
    }),
    shallowEqual,
  );
  const [peekH, setPeekH] = useState(0);
  const onHeightChange = useCallback(
    (px: number) => {
      // The 3D view follows the sheet only at the non-modal snap; behind the full sheet it keeps its size.
      if (px === 0 || store.get().sheetSnap < MODAL_FROM) setPeekH(px);
    },
    [store],
  );

  // Placing a pin needs the whole garment: the sheet steps aside until the pin is down, then the composer opens.
  const placing = mode === "annotate" && !pendingPin;
  useEffect(() => {
    if (placing) actions.setSheet(null);
  }, [placing, actions]);
  useEffect(() => {
    if (pendingPin) actions.setSheet("notes", MODAL_FROM);
  }, [pendingPin, actions]);

  // Tapping a part opens its fabric and colour (unless another sheet is in use); tapping a pin opens its note.
  const lastPart = useRef(selectedPartId);
  useEffect(() => {
    if (selectedPartId && selectedPartId !== lastPart.current && mode === "navigate") {
      const open = store.get().sheet;
      if (!open || open === "edit") actions.setSheet("edit", 0);
    }
    lastPart.current = selectedPartId;
  }, [selectedPartId, mode, store, actions]);
  const lastNote = useRef(activeNoteId);
  useEffect(() => {
    if (activeNoteId && activeNoteId !== lastNote.current && !anchorRequest) actions.setSheet("notes", store.get().sheetSnap);
    lastNote.current = activeNoteId;
  }, [activeNoteId, anchorRequest, store, actions]);
  // Desktop entry points that ask for the AI panel (the run indicator, "Ask AI") open the AI sheet here.
  const lastRightTab = useRef(rightTab);
  useEffect(() => {
    if (rightTab === "ai" && lastRightTab.current !== "ai") actions.setSheet("ai", 0);
    lastRightTab.current = rightTab;
  }, [rightTab, actions]);

  const landscape = useLandscapePhone();
  if (landscape) {
    const panelW = 360;
    return (
      <div className="flex h-dvh min-h-0 flex-col overflow-hidden bg-bg pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]">
        <MobileTopBar />
        <div className="flex min-h-0 flex-1 pb-[env(safe-area-inset-bottom)]">
          <BottomBar vertical />
          <div className="relative min-h-0 flex-1">
            <div className="absolute inset-y-0 left-2 overflow-hidden rounded-surface" style={{ right: sheet ? `min(${panelW}px, 46vw)` : 8 }}>
              <ViewportStage compact />
              <StageControls />
            </div>
            {sheet && <SidePanel sheet={sheet} width={Math.min(panelW, Math.round(window.innerWidth * 0.46))} />}
          </div>
        </div>
        <WorkspaceDialogs />
      </div>
    );
  }

  return (
    <div className="flex h-dvh min-h-0 flex-col overflow-hidden bg-bg">
      <MobileTopBar />
      <div className="relative min-h-0 flex-1">
        <div
          className="absolute inset-x-0 top-0 overflow-hidden rounded-b-surface"
          style={{ bottom: sheet ? peekH : 0 }}
        >
          <ViewportStage compact />
          <StageControls />
        </div>
        <BottomSheet
          portal={false}
          safeArea={false}
          isOpen={sheet !== null}
          onOpenChange={(open) => {
            if (!open) actions.setSheet(null);
          }}
          snapPoints={sheet === "ai" ? AI_SNAPS : SNAPS}
          snap={sheetSnap}
          onSnapChange={(i) => store.set({ sheetSnap: i })}
          modalFromSnap={MODAL_FROM}
          title={sheet ? <SheetTitle sheet={sheet} /> : undefined}
          onHeightChange={onHeightChange}
        >
          {sheet && <SheetBody sheet={sheet} />}
        </BottomSheet>
      </div>
      <BottomBar />
      <WorkspaceDialogs />
    </div>
  );
}

