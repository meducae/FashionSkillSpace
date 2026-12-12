"use client";
/**
 * The Atelier — professional 3D workspace for one piece.
 * Layout: top bar · tool rail · [Parts|Look|Library] · viewport over the version timeline · [Inspector|Notes|AI].
 * The 3D viewport is the largest area; side panels are resizable and collapsible ([ and ]).
 */
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import type { Locale } from "@/contracts/domain";
import type { ProjectEvent } from "@/contracts/realtime";
import type { Capability } from "@/contracts/roles";
import { AnimatePresence, motion } from "motion/react";
import { IconButton, Surface, toast } from "@/ui";
import { EDIT_CAPABILITIES, createController, type Notifier } from "./controller";
import { buildLookups } from "./data/lookups";
import { useProjectStream } from "./data/realtime";
import type { WorkspaceBootstrap } from "./data/types";
import { VersionCache } from "./data/version-cache";
import { useShortcuts } from "./keyboard/useShortcuts";
import type { ShortcutCommand } from "./keyboard/shortcuts";
import { DraftSaver } from "./state/autosave";
import { statesEqual } from "./state/history";
import { createStore, shallowEqual, useStore } from "./state/store";
import { initialWorkspaceState, type WorkspaceState } from "./state/workspace";
import { WorkspaceContext, useWorkspace as useWorkspace_, type WorkspaceContextValue } from "./WorkspaceContext";
import { TopBar } from "./chrome/TopBar";
import { FloatingToolbar } from "./chrome/FloatingToolbar";
import { SHORTCUT_SPEC } from "./keyboard/shortcuts";
import { WsIcon } from "./ui/icons";
import { LeftPanel } from "./panels/LeftPanel";
import { RightPanel } from "./panels/RightPanel";
import { ViewportStage } from "./viewport/ViewportStage";
import { VersionTimeline } from "./timeline/VersionTimeline";
import { WorkspaceDialogs } from "./dialogs/WorkspaceDialogs";
import { NarrowWorkspace } from "./NarrowWorkspace";

const WIDE_QUERY = "(min-width: 1024px)";

function useIsWide(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(WIDE_QUERY);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(WIDE_QUERY).matches,
    () => true,
  );
}

/** Mutable holder for the controller's live dependencies; updated after each render, read only in handlers. */
class LiveDeps {
  saver: DraftSaver | null = null;
  readonly viewportApiRef: WorkspaceContextValue["viewportApiRef"] = { current: null };
  constructor(
    public boot: WorkspaceBootstrap,
    public caps: ReadonlySet<Capability>,
    public t: (key: string, values?: Record<string, string | number>) => string,
  ) {}
  update(boot: WorkspaceBootstrap, caps: ReadonlySet<Capability>, t: LiveDeps["t"]) {
    this.boot = boot;
    this.caps = caps;
    this.t = t;
  }
  setSaver(saver: DraftSaver) {
    this.saver = saver;
  }
  clearSaver(saver: DraftSaver) {
    if (this.saver === saver) this.saver = null;
  }
}

export function Workspace({ boot }: { boot: WorkspaceBootstrap }) {
  const locale = useLocale() as Locale;
  const t = useTranslations("workspace");
  const router = useRouter();
  const isWide = useIsWide();

  const [store] = useState(() => createStore<WorkspaceState>(initialWorkspaceState(boot)));
  const [versions] = useState(() => new VersionCache());
  versions.seed(boot.head, boot.draftBase, ...(boot.versionDetails ?? []));

  const lookups = useMemo(() => buildLookups(boot, locale), [boot, locale]);
  const caps = useMemo(() => new Set(boot.project.viewerCapabilities), [boot.project.viewerCapabilities]);

  // Latest values for the controller's callbacks (read only inside handlers, never during render).
  const [live] = useState(() => new LiveDeps(boot, caps, t));
  useEffect(() => {
    live.update(boot, caps, t);
  });
  const viewportApiRef = live.viewportApiRef;

  const notifier = useMemo<Notifier>(
    () => ({
      success: (title, o) => toast({ title, description: o?.description, tone: "success", action: o?.action }),
      error: (title, o) => toast({ title, description: o?.description, tone: "danger", action: o?.action }),
      info: (title, o) => toast({ title, description: o?.description, tone: "neutral", action: o?.action }),
    }),
    [],
  );

  const [actions] = useState(() =>
    createController({
      store,
      getBoot: () => live.boot,
      caps: () => live.caps,
      versions,
      saver: () => live.saver,
      viewport: () => live.viewportApiRef.current,
      router,
      notify: () => notifier,
      t: () => (key, values) => live.t(key as never, values as never),
    }),
  );

  /* ---- switching alternative (URL ?alt=) re-initialises the working copy, keeps panel layout ---- */
  useEffect(() => {
    const s = store.get();
    if (s.alternativeId === boot.alternativeId) return;
    actions.cancelAnchorRequest();
    const next = initialWorkspaceState(boot);
    store.set({ ...next, leftOpen: s.leftOpen, rightOpen: s.rightOpen, leftTab: s.leftTab, rightTab: s.rightTab, viewport: s.viewport });
  }, [boot, store, actions]);

  /* ---- private draft autosave, one saver per design × alternative ---- */
  // A boolean, not the capability Set: the Set is rebuilt on every router.refresh() and must not recreate the saver.
  const canDraft = EDIT_CAPABILITIES.some((c) => caps.has(c)) && !boot.isFixture;
  useEffect(() => {
    if (!canDraft) return;
    const designId = boot.design.id;
    const alternativeId = boot.alternativeId;
    const s = store.get();
    const saver = new DraftSaver({
      save: (state, baseVersionId) => import("./data/api").then(({ api }) => api.saveDraft(designId, alternativeId, state, baseVersionId)),
      discard: () => import("./data/api").then(({ api }) => api.discardDraft(designId, alternativeId)),
      onStatus: (draft) => store.set({ draft }),
      hasServerDraft: !!boot.draft,
      serverDraftAt: s.draft.kind === "saved" ? s.draft.at : null,
    });
    live.setSaver(saver);
    const online = () => saver.setOnline(true);
    const offline = () => saver.setOnline(false);
    const hide = () => {
      if (document.visibilityState === "hidden") void saver.flush();
    };
    const beforeUnload = (e: BeforeUnloadEvent) => {
      if (saver.hasUnsavedChanges) {
        void saver.flush();
        e.preventDefault();
      }
    };
    window.addEventListener("online", online);
    window.addEventListener("offline", offline);
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("visibilitychange", hide);
    if (!navigator.onLine) saver.setOnline(false);
    return () => {
      // Leaving this design × alternative: stop reporting, but drain what the server does not have yet.
      void saver.close();
      live.clearSaver(saver);
      window.removeEventListener("online", online);
      window.removeEventListener("offline", offline);
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("visibilitychange", hide);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one saver per design × alternative
  }, [boot.design.id, boot.alternativeId, canDraft, store]);

  /* ---- the line moved (someone else saved): fast-forward a clean working copy ---- */
  const currentAlt = boot.design.alternatives.find((a) => a.id === boot.alternativeId);
  const headId = currentAlt?.headVersionId ?? null;
  useEffect(() => {
    const s = store.get();
    if (!headId || !s.base || s.base.id === headId || s.alternativeId !== boot.alternativeId) return;
    const head = boot.versions.find((v) => v.id === headId);
    if (!head || head.number < s.base.number) return;
    if (statesEqual(s.history.present, s.base.state)) {
      const baseId = s.base.id;
      const altId = s.alternativeId;
      versions.load(headId).then((detail) => {
        const now = store.get();
        // Still the same lane, still based on the same version, still clean: only then follow the new head.
        if (now.alternativeId !== altId || now.base?.id !== baseId || detail.alternativeId !== altId) return;
        if (statesEqual(now.history.present, now.base.state)) actions.fastForward(detail);
      }, () => {});
    }
  }, [headId, boot.alternativeId, boot.versions, store, versions, actions]);

  /* ---- realtime: refresh server lists, toast collaborators' saves ---- */
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (refreshTimer.current) clearTimeout(refreshTimer.current);
    },
    [],
  );
  const viewingId = useStore(store, (s) => s.viewing?.id ?? s.base?.id ?? null);
  const { presence } = useProjectStream(boot.project.id, { designId: boot.design.id, versionId: viewingId }, !boot.isFixture, (event: ProjectEvent) => {
    if (event.type === "presence") return;
    if (event.type === "ai.run.updated") {
      // The AI panel tracks its own run; the top bar only shows that one is in progress.
      const running = event.status === "queued" || event.status === "running";
      const current = store.get().aiRunId;
      if (running) store.set({ aiRunId: event.runId });
      else if (current === event.runId) store.set({ aiRunId: null });
      return;
    }
    const designId = "designId" in event ? event.designId : null;
    if (designId && designId !== boot.design.id) return;
    if (refreshTimer.current) clearTimeout(refreshTimer.current);
    refreshTimer.current = setTimeout(() => router.refresh(), 250);
    if (event.type === "version.created" && event.authorId !== boot.viewer.id) {
      const author = lookups.user(event.authorId)?.name ?? t("someone");
      notifier.info(t("realtime.versionSaved", { name: author, number: event.number }), {
        action: { label: t("realtime.view"), onAction: () => void actions.viewVersion(event.versionId) },
      });
    }
  });

  /* ---- keyboard ---- */
  const dialogOpen = useStore(store, (s) => s.dialog !== null);
  useShortcuts((command: ShortcutCommand) => {
    const s = store.get();
    switch (command) {
      case "tool.navigate":
        return actions.setMode("navigate");
      case "tool.annotate":
        if (!caps.has("note.create")) return false;
        return actions.setMode("annotate");
      case "tool.pattern":
        return actions.setMode(s.mode === "pattern" ? "navigate" : "pattern");
      case "tool.compare":
        return actions.toggleCompare();
      case "version.save":
        if (!caps.has("design.version") || s.viewing) return true;
        return actions.openDialog({ kind: "save" });
      case "edit.undo":
        return actions.undo();
      case "edit.redo":
        return actions.redo();
      case "view.frame":
        return actions.frame();
      case "panel.left":
        return actions.toggleLeft();
      case "panel.right":
        return actions.toggleRight();
      case "help":
        return actions.openDialog({ kind: "shortcuts" });
      case "view.focus":
        return actions.toggleFocus();
      case "escape":
        if (s.pendingPin || s.anchorRequest) return actions.cancelPin();
        if (s.preview) return actions.previewState(null);
        if (s.compare) return actions.stopCompare();
        if (s.viewing) return actions.backToWorking();
        if (s.mode !== "navigate") return actions.setMode("navigate");
        if (s.focus) return actions.toggleFocus();
        if (s.selectedPartId || s.selectedAccessoryId) return actions.selectPart(null);
        return false;
      default:
        if (command.startsWith("view.")) return actions.setView(command.slice(5) as never);
        return false;
    }
  }, isWide && !dialogOpen);

  /* ---- panels ---- */
  const { leftOpen, rightOpen, timelineOpen, focus } = useStore(
    store,
    (s) => ({ leftOpen: s.leftOpen, rightOpen: s.rightOpen, timelineOpen: s.timelineOpen, focus: s.focus }),
    shallowEqual,
  );
  const showLeft = leftOpen && !focus;
  const showRight = rightOpen && !focus;

  const ctx = useMemo<WorkspaceContextValue>(
    () => ({ store, boot, lookups, caps, versions, actions, viewportApiRef }),
    [store, boot, lookups, caps, versions, actions, viewportApiRef],
  );

  return (
    <WorkspaceContext.Provider value={ctx}>
      <Surface kind="atelier" className="flex h-dvh min-h-0 flex-col overflow-hidden">
        {isWide ? (
          <>
            <TopBar presence={presence} />
            {/* The stage: the garment gets the whole area; panels float over it and can all be put away (\). */}
            <div
              className="relative min-h-0 flex-1"
              style={
                {
                  "--panel-left": showLeft ? "296px" : "12px",
                  "--panel-right": showRight ? "344px" : "12px",
                  "--dock-h": focus ? "0px" : timelineOpen ? "164px" : "44px",
                } as React.CSSProperties
              }
            >
              <div className="absolute inset-0">
                <ViewportStage />
              </div>
              <AnimatePresence initial={false}>
                {showLeft && (
                  <motion.div
                    key="left"
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -12 }}
                    transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute top-3 bottom-3 left-3 z-30 flex w-[272px] flex-col overflow-hidden rounded-[var(--radius-surface,20px)] bg-surface shadow-overlay"
                  >
                    <LeftPanel />
                  </motion.div>
                )}
                {showRight && (
                  <motion.div
                    key="right"
                    initial={{ opacity: 0, x: 12 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 12 }}
                    transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute top-3 right-3 bottom-3 z-30 flex w-[320px] flex-col overflow-hidden rounded-[var(--radius-surface,20px)] bg-surface shadow-overlay"
                  >
                    <RightPanel />
                  </motion.div>
                )}
              </AnimatePresence>
              {!focus && (
                <div className="absolute bottom-3 z-20 left-(--panel-left) right-(--panel-right) h-[calc(var(--dock-h)-12px)] overflow-hidden rounded-[var(--radius-surface,20px)] bg-surface shadow-overlay transition-[left,right,height] duration-(--a-dur-2) ease-atelier-out">
                  <VersionTimeline />
                </div>
              )}
              <div className="pointer-events-none absolute z-30 flex justify-center left-(--panel-left) right-(--panel-right) bottom-[calc(var(--dock-h)+12px)] transition-[left,right,bottom] duration-(--a-dur-2) ease-atelier-out">
                <FloatingToolbar />
              </div>
              <PanelToggles showLeft={showLeft} showRight={showRight} />
            </div>
            <WorkspaceDialogs />
          </>
        ) : (
          <NarrowWorkspace />
        )}
      </Surface>
    </WorkspaceContext.Provider>
  );
}

/** Small handles that bring a put-away panel back (the same as [ and ]). */
function PanelToggles({ showLeft, showRight }: { showLeft: boolean; showRight: boolean }) {
  const t = useTranslations("workspace");
  const { store, actions } = useWorkspace_();
  const focus = useStore(store, (s) => s.focus);
  return (
    <>
      {!showLeft && (
        <div className="absolute top-3 left-3 z-30">
          <IconButton
            label={focus ? t("tools.focusExit") : t("panels.showLeft")}
            icon={<WsIcon name="parts" />}
            shortcut={focus ? SHORTCUT_SPEC["view.focus"] : SHORTCUT_SPEC["panel.left"]}
            tooltipPlacement="right"
            variant="secondary"
            onPress={() => (focus ? actions.toggleFocus() : actions.toggleLeft())}
          />
        </div>
      )}
      {!showRight && !focus && (
        <div className="absolute top-3 right-3 z-30">
          <IconButton
            label={t("panels.showRight")}
            icon={<WsIcon name="views" />}
            shortcut={SHORTCUT_SPEC["panel.right"]}
            tooltipPlacement="left"
            variant="secondary"
            onPress={() => actions.toggleRight()}
          />
        </div>
      )}
    </>
  );
}
