"use client";
/**
 * The studio on phones and small tablets (below 1024 px), UX v3 / D-022: the garment fills the screen; a minimal top
 * bar (back, piece, save state, Save version); a floating bottom bar opens one sheet at a time — Edit (part, fabric,
 * colour), Notes, Versions, AI. At the lower snap the sheet is non-modal and the 3D view shrinks to the space above it,
 * so the garment stays whole and tappable. Desktop-only tools (pattern pieces, print placement, replacing the 3D
 * garment) are named, not hidden silently.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { BottomSheet, IconButton } from "@/ui";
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

const SNAPS = [0.42, 0.9];
const MODAL_FROM = 1;

function SheetTitle({ sheet }: { sheet: MobileSheet }) {
  const t = useTranslations("workspace");
  const { store, lookups } = useWorkspace();
  const partId = useStore(store, (s) => s.selectedPartId);
  if (sheet === "edit") return <>{partId ? (lookups.part(partId)?.name ?? t("mobile.editTitle")) : t("mobile.editTitle")}</>;
  if (sheet === "notes") return <>{t("tabs.notes")}</>;
  if (sheet === "versions") return <>{t("mobile.versions")}</>;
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
  { id: "notes", icon: "note" },
  { id: "versions", icon: "history" },
  { id: "ai", icon: "ai" },
];

function BottomBar() {
  const t = useTranslations("workspace");
  const { boot, store, actions } = useWorkspace();
  const { sheet, aiRunning } = useStore(store, (s) => ({ sheet: s.sheet, aiRunning: !!s.aiRunId }), shallowEqual);
  const openNotes = boot.notes.filter((n) => !n.parentId && !n.resolvedAt).length;
  const label = (id: MobileSheet) =>
    id === "edit" ? t("mobile.edit") : id === "notes" ? t("tabs.notes") : id === "versions" ? t("mobile.versions") : t("tabs.ai");
  return (
    <nav aria-label={t("mobile.tools")} className="relative z-50 shrink-0 px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
      <ul className="mx-auto flex max-w-md items-stretch gap-1 rounded-toolbar bg-surface p-1 shadow-float">
        {TOOLS.filter((tool) => tool.id !== "ai" || AI_AVAILABLE).map((tool) => {
          const active = sheet === tool.id;
          return (
            <li key={tool.id} className="flex flex-1">
              <button
                type="button"
                aria-expanded={active}
                // The Creative Director needs room for its card and composer; the others start at peek, garment in view.
                onClick={() => actions.setSheet(active ? null : tool.id, tool.id === "ai" ? MODAL_FROM : 0)}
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
    if (rightTab === "ai" && lastRightTab.current !== "ai") actions.setSheet("ai", MODAL_FROM);
    lastRightTab.current = rightTab;
  }, [rightTab, actions]);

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
          snapPoints={SNAPS}
          snap={sheetSnap}
          onSnapChange={(i) => store.set({ sheetSnap: i })}
          modalFromSnap={MODAL_FROM}
          title={sheet ? <SheetTitle sheet={sheet} /> : undefined}
          onHeightChange={onHeightChange}
        >
          {sheet === "edit" && <MobileEdit />}
          {sheet === "notes" && (
            <div className="-mx-3 flex flex-col">
              <NotesPanel />
            </div>
          )}
          {sheet === "versions" && <MobileVersions />}
          {sheet === "ai" && AI_AVAILABLE && <AiPanel embedded />}
        </BottomSheet>
      </div>
      <BottomBar />
      <WorkspaceDialogs />
    </div>
  );
}

