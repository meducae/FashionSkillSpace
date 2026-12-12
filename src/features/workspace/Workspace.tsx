"use client";
/**
 * The Atelier — professional 3D workspace for one piece.
 * Layout: top bar · tool rail · [Parts|Look|Library] · viewport over the version timeline · [Inspector|Notes|AI].
 * The 3D viewport is the largest area; side panels are resizable and collapsible ([ and ]).
 */
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Group, Panel, usePanelRef } from "react-resizable-panels";
import type { Locale } from "@/contracts/domain";
import type { ProjectEvent } from "@/contracts/realtime";
import type { Capability } from "@/contracts/roles";
import { ResizeHandle, Surface, toast } from "@/ui";
import { EDIT_CAPABILITIES, createController, type Notifier } from "./controller";
import { buildLookups } from "./data/lookups";
import { useProjectStream } from "./data/realtime";
import type { WorkspaceBootstrap } from "./data/types";
import { VersionCache } from "./data/version-cache";
import { useShortcuts } from "./keyboard/useShortcuts";
import type { ShortcutCommand } from "./keyboard/shortcuts";
import { DraftSaver } from "./state/autosave";
import { statesEqual } from "./state/history";
import { createStore, useStore } from "./state/store";
import { initialWorkspaceState, type WorkspaceState } from "./state/workspace";
import { WorkspaceContext, type WorkspaceContextValue } from "./WorkspaceContext";
import { TopBar } from "./chrome/TopBar";
import { ToolRail } from "./chrome/ToolRail";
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
      case "escape":
        if (s.pendingPin || s.anchorRequest) return actions.cancelPin();
        if (s.preview) return actions.previewState(null);
        if (s.compare) return actions.stopCompare();
        if (s.viewing) return actions.backToWorking();
        if (s.mode !== "navigate") return actions.setMode("navigate");
        if (s.selectedPartId || s.selectedAccessoryId) return actions.selectPart(null);
        return false;
      default:
        if (command.startsWith("view.")) return actions.setView(command.slice(5) as never);
        return false;
    }
  }, isWide && !dialogOpen);

  /* ---- panels follow [ and ] ---- */
  const leftRef = usePanelRef();
  const rightRef = usePanelRef();
  const timelineRef = usePanelRef();
  const timelineOpen = useStore(store, (s) => s.timelineOpen);
  useEffect(() => {
    const p = timelineRef.current;
    if (!p) return;
    if (timelineOpen && p.isCollapsed()) p.expand();
    if (!timelineOpen && !p.isCollapsed()) p.collapse();
  }, [timelineOpen, timelineRef]);
  const leftOpen = useStore(store, (s) => s.leftOpen);
  const rightOpen = useStore(store, (s) => s.rightOpen);
  useEffect(() => {
    const p = leftRef.current;
    if (!p) return;
    if (leftOpen && p.isCollapsed()) p.expand();
    if (!leftOpen && !p.isCollapsed()) p.collapse();
  }, [leftOpen, leftRef]);
  useEffect(() => {
    const p = rightRef.current;
    if (!p) return;
    if (rightOpen && p.isCollapsed()) p.expand();
    if (!rightOpen && !p.isCollapsed()) p.collapse();
  }, [rightOpen, rightRef]);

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
            <div className="flex min-h-0 flex-1">
              <ToolRail />
              <Group orientation="horizontal" id="atelier-columns" className="min-w-0 flex-1">
                <Panel
                  id="left"
                  panelRef={leftRef}
                  defaultSize="280px"
                  minSize="220px"
                  maxSize="360px"
                  collapsible
                  collapsedSize="0px"
                  groupResizeBehavior="preserve-pixel-size"
                  onResize={(size) => {
                    const open = size.inPixels > 1;
                    if (open !== store.get().leftOpen) store.set({ leftOpen: open });
                  }}
                >
                  <LeftPanel />
                </Panel>
                <ResizeHandle />
                <Panel id="centre" minSize="40%">
                  <Group orientation="vertical" id="atelier-centre" className="h-full">
                    <Panel id="viewport" minSize="45%">
                      <ViewportStage />
                    </Panel>
                    <ResizeHandle />
                    <Panel
                      id="timeline"
                      panelRef={timelineRef}
                      defaultSize="196px"
                      minSize="120px"
                      maxSize="45%"
                      collapsible
                      collapsedSize="33px"
                      groupResizeBehavior="preserve-pixel-size"
                      onResize={(size) => {
                        const open = size.inPixels > 40;
                        if (open !== store.get().timelineOpen) store.set({ timelineOpen: open });
                      }}
                    >
                      <VersionTimeline />
                    </Panel>
                  </Group>
                </Panel>
                <ResizeHandle />
                <Panel
                  id="right"
                  panelRef={rightRef}
                  defaultSize="320px"
                  minSize="260px"
                  maxSize="380px"
                  collapsible
                  collapsedSize="0px"
                  groupResizeBehavior="preserve-pixel-size"
                  onResize={(size) => {
                    const open = size.inPixels > 1;
                    if (open !== store.get().rightOpen) store.set({ rightOpen: open });
                  }}
                >
                  <RightPanel />
                </Panel>
              </Group>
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
