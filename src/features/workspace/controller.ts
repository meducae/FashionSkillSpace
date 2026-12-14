"use client";
/**
 * Workspace actions: every user intent in the atelier goes through here, so permission checks, undo/redo, draft
 * autosave, server calls, conflict handling and viewport side effects live in one auditable place.
 */
import type { DesignState, StandardView } from "@/contracts/design-state";
import type { AlternativeKind, GarmentUpdateDTO, VersionCredit, VersionDetail, VersionSummary } from "@/contracts/domain";
import type { Capability } from "@/contracts/roles";
import type { AnnotationAnchor, ViewportApi, ViewportMode } from "@/contracts/viewport";
import { changedPartIds, diffStates } from "@/lib/design-state";
import { ApiRequestError, api } from "./data/api";
import type { GarmentSpec } from "@/contracts/garment";
import { carryOverrides } from "@/garment";
import { regionPartsOf } from "@/features/garment-editor/regions";
import type { WorkspaceBootstrap } from "./data/types";
import type { VersionCache } from "./data/version-cache";
import type { DraftSaver } from "./state/autosave";
import { push, redo as redoHistory, reset, seal, statesEqual, undo as undoHistory } from "./state/history";
import { rebaseOnto } from "./state/rebase";
import type { Store } from "./state/store";
import type { CompareState, DialogState, LeftTab, MobileSheet, RightTab, WorkspaceState } from "./state/workspace";

export type EditCapability = "design.edit" | "look.compose" | "scene.present";
export const EDIT_CAPABILITIES: EditCapability[] = ["design.edit", "look.compose", "scene.present"];

/** What an edit touches; mirrors the platform's per-field rule (services/versions.ts requiredForChanges). */
export type EditScope = "part" | "accessory" | "presentation" | "design";
export const SCOPE_CAPABILITIES: Record<EditScope, EditCapability[]> = {
  part: ["design.edit"],
  /** The garment's construction (Edit design, D-023). */
  design: ["design.edit"],
  accessory: ["look.compose", "design.edit"],
  presentation: ["scene.present", "design.edit"],
};

export function canEditScope(caps: ReadonlySet<Capability>, scope: EditScope): boolean {
  return SCOPE_CAPABILITIES[scope].some((c) => caps.has(c));
}

export interface Notifier {
  success(title: string, opts?: { description?: string; action?: { label: string; onAction: () => void } }): void;
  error(title: string, opts?: { description?: string; action?: { label: string; onAction: () => void } }): void;
  info(title: string, opts?: { description?: string; action?: { label: string; onAction: () => void } }): void;
}

export interface ControllerDeps {
  store: Store<WorkspaceState>;
  getBoot(): WorkspaceBootstrap;
  caps: () => ReadonlySet<Capability>;
  versions: VersionCache;
  saver: () => DraftSaver | null;
  /** The live viewport API (null until the viewport is ready). */
  viewport: () => ViewportApi | null;
  router: { refresh(): void; push(href: string): void; replace(href: string): void };
  notify: () => Notifier;
  /** Workspace-scoped translator (next-intl). */
  t: () => (key: string, values?: Record<string, string | number>) => string;
}

export const PREVIEW_VIEWS: StandardView[] = ["front", "back", "three_quarter"];

/** A save that was interrupted (409): what the person had already written, reused by the conflict choices. */
export interface PendingSave {
  note: string;
  credits: VersionCredit[];
  previews: { view: StandardView; hash: string; width: number; height: number }[];
}

export type SaveResult = { ok: true; version: VersionSummary } | { ok: false; conflict: boolean };

function errorMessage(t: ReturnType<ControllerDeps["t"]>, error: unknown): string {
  if (error instanceof ApiRequestError) {
    if (error.offline) return t("errors.offline");
    if (error.status === 403) return t("errors.forbidden");
    return error.message || t("errors.generic");
  }
  return error instanceof Error ? error.message : t("errors.generic");
}

export function createController(deps: ControllerDeps) {
  const { store } = deps;
  const can = (cap: Capability) => deps.caps().has(cap);
  let anchorResolver: ((anchor: AnnotationAnchor | null) => void) | null = null;
  let viewTicket = 0;

  /** Compare reveal: the divider wipes from the right edge to the centre (280 ms, ease-out), showing where "before" is. */
  function revealSplit() {
    const start = performance.now();
    const from = 0.98;
    const to = 0.5;
    const step = (now: number) => {
      const s = store.get();
      if (!s.compare || s.compare.mode !== "split") return;
      const k = Math.min(1, (now - start) / 280);
      const eased = 1 - Math.pow(1 - k, 3);
      store.set({ compare: { ...s.compare, split: from + (to - from) * eased } });
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function syncDraft() {
    const s = store.get();
    const working = s.history.present;
    const clean = s.base ? statesEqual(working, s.base.state) : false;
    deps.saver()?.update(working, s.base?.id ?? null, clean);
  }

  function setHistory(history: WorkspaceState["history"]) {
    store.set({ history });
    syncDraft();
  }

  /** D-020: the version created by a garment update, waiting for the engine to load the new garment to get previews. */
  let garmentPreviewFor: string | null = null;
  /** Versions whose missing previews this session already tried to capture (once each, success or not). */
  const previewTried = new Set<string>();
  /** True while the user is still on this version, unchanged, with nothing else on stage. */
  const showingUnchanged = (versionId: string) => {
    const s = store.get();
    return s.base?.id === versionId && !s.viewing && !s.compare && !s.preview && statesEqual(s.history.present, s.base.state);
  };

  const actions = {
    /* ---------------- editing ---------------- */
    /**
     * Whether the viewer may change the working copy right now, for one kind of change (see SCOPE_CAPABILITIES).
     * Without an argument: any kind.
     */
    canEditNow(scope?: EditScope): boolean {
      const s = store.get();
      const allowed = scope ? canEditScope(deps.caps(), scope) : EDIT_CAPABILITIES.some(can);
      return allowed && !s.viewing && !(s.compare && s.compare.afterId !== "working");
    },

    /** Apply an edit to the working copy. `key` coalesces continuous gestures into one undo step. */
    edit(fn: (state: DesignState) => DesignState, key?: string, scope: EditScope = "part") {
      if (!actions.canEditNow(scope)) return;
      const s = store.get();
      const next = fn(s.history.present);
      if (next === s.history.present) return;
      setHistory(push(s.history, next, { key }));
    },
    retryDraft() {
      deps.saver()?.retry();
    },
    endGesture() {
      store.set((s) => ({ history: seal(s.history) }));
    },
    undo() {
      if (!actions.canEditNow()) return;
      setHistory(undoHistory(store.get().history));
    },
    redo() {
      if (!actions.canEditNow()) return;
      setHistory(redoHistory(store.get().history));
    },
    /** Back to the version itself, as one undoable step. */
    discardChanges() {
      const s = store.get();
      if (!s.base) return;
      setHistory(push(s.history, s.base.state));
      store.set({ dialog: null });
    },

    /* ---------------- selection & tools ---------------- */
    selectPart(partId: string | null) {
      store.set({ selectedPartId: partId, selectedAccessoryId: null });
    },
    hoverPart(partId: string | null) {
      store.set({ hoveredPartId: partId });
    },
    selectAccessory(id: string | null) {
      store.set({ selectedAccessoryId: id, selectedPartId: null });
    },
    setMode(mode: ViewportMode) {
      if (mode !== "annotate") actions.cancelAnchorRequest();
      store.set((s) => ({ mode, pendingPin: mode === "annotate" ? s.pendingPin : null, patternProgress: mode === "pattern" ? 1 : 0 }));
      deps.viewport()?.setPatternProgress(mode === "pattern" ? 1 : 0);
    },
    setPatternProgress(t: number) {
      store.set({ patternProgress: t });
    },
    frame() {
      deps.viewport()?.frame(store.get().selectedPartId);
    },
    setView(view: StandardView) {
      deps.viewport()?.setView(view, { animate: true });
    },

    /* ---------------- panels ---------------- */
    // Asking for a panel leaves focus mode: the panel would otherwise stay hidden.
    setLeftTab(tab: LeftTab) {
      store.set({ leftTab: tab, leftOpen: true, focus: false });
    },
    setRightTab(tab: RightTab) {
      store.set({ rightTab: tab, rightOpen: true, focus: false });
    },
    toggleLeft() {
      store.set((s) => (s.focus ? { focus: false, leftOpen: true } : { leftOpen: !s.leftOpen }));
    },
    toggleRight() {
      store.set((s) => (s.focus ? { focus: false, rightOpen: true } : { rightOpen: !s.rightOpen }));
    },
    toggleFocus() {
      store.set((s) => ({ focus: !s.focus }));
    },
    toggleTimeline() {
      store.set((s) => ({ timelineOpen: !s.timelineOpen }));
    },
    /** Edit design: the shape changes waiting to be applied to the 3D garment (null = none). */
    setGarmentDraft(spec: GarmentSpec | null) {
      store.set({ garmentDraft: spec });
    },
    /**
     * Edit design (D-023): the platform builds (or reuses) the base for the changed spec; the working copy then takes
     * the new base, the spec and the looks carried over by region name, as ONE undoable change. Nothing is saved: the
     * person saves a version as usual (or undoes it). Throws the API error so the panel can explain it.
     */
    async applyGarmentSpec(spec: GarmentSpec) {
      const boot = deps.getBoot();
      const from = regionPartsOf(boot.baseAsset.manifest);
      const built = await api.buildGarmentAsset(boot.project.id, spec, boot.design.id);
      store.set((s) => ({ extraAssets: { ...s.extraAssets, [built.asset.id]: built.asset } }));
      actions.edit(
        (state) => ({
          ...state,
          base: { assetId: built.asset.id, blobHash: built.asset.blobHash },
          garment: spec,
          parts: carryOverrides(state.parts, from, built.regions),
        }),
        undefined,
        "design",
      );
      store.set({ garmentDraft: null, selectedPartId: null, selectedAccessoryId: null });
    },
    /** Mobile studio: open a bottom sheet (or close it with null). */
    setSheet(sheet: MobileSheet | null, snap = 0) {
      store.set({ sheet, sheetSnap: sheet ? snap : 0 });
    },
    openDialog(dialog: DialogState) {
      store.set({ dialog });
    },
    closeDialog() {
      store.set({ dialog: null });
    },

    /* ---------------- versions: browse & compare ---------------- */
    async viewVersion(versionId: string) {
      const s = store.get();
      if (s.viewing?.id === versionId) return;
      const ticket = ++viewTicket;
      try {
        const detail = await deps.versions.load(versionId);
        if (ticket !== viewTicket) return; // a later click won
        store.set({ viewing: detail, compare: null, preview: null, pendingPin: null });
      } catch (error) {
        deps.notify().error(deps.t()("errors.versionLoad"), { description: errorMessage(deps.t(), error) });
      }
    },
    backToWorking() {
      viewTicket++;
      store.set({ viewing: null, compare: null });
    },
    togglePick(versionId: string) {
      store.set((s) => {
        if (s.picks.includes(versionId)) return { picks: s.picks.filter((id) => id !== versionId) };
        const picks = [...s.picks, versionId];
        return { picks: picks.slice(-2) };
      });
    },
    clearPicks() {
      store.set({ picks: [], picking: false });
    },
    /** "Compare…": pick two versions; the one open read-only, if any, is the first. */
    startPicking() {
      store.set((s) => ({ picking: true, picks: s.viewing ? [s.viewing.id] : s.picks }));
    },
    /** Start comparing. Without arguments: the two picked versions, else base → working, else head vs its parent. */
    async startCompare(beforeId?: string, afterId?: string | "working") {
      const s = store.get();
      const boot = deps.getBoot();
      let before = beforeId;
      let after: string | "working" | undefined = afterId;
      if (!before || !after) {
        if (s.picks.length === 2) {
          const [a, b] = s.picks.map((id) => boot.versions.find((v) => v.id === id)!).sort((x, y) => x.number - y.number);
          before = a!.id;
          after = b!.id;
        } else if (s.base && !statesEqual(s.history.present, s.base.state)) {
          before = s.base.id;
          after = "working";
        } else {
          const head = s.viewing ?? s.base;
          const parentId = head?.parentId ?? boot.design.alternatives.find((a) => a.id === head?.alternativeId)?.forkedFromVersionId;
          if (!head || !parentId) {
            deps.notify().info(deps.t()("compare.nothing"));
            return;
          }
          before = parentId;
          after = head.id;
        }
      }
      try {
        await Promise.all([deps.versions.load(before), after === "working" ? null : deps.versions.load(after)]);
      } catch (error) {
        deps.notify().error(deps.t()("errors.versionLoad"), { description: errorMessage(deps.t(), error) });
        return;
      }
      const reduce = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const compare: CompareState = { beforeId: before, afterId: after, mode: "split", split: reduce ? 0.5 : 0.98, showing: "after" };
      // The picks did their job: a plain click on a card opens a version again.
      store.set({ compare, viewing: null, preview: null, mode: "navigate", picks: [], picking: false });
      if (!reduce) revealSplit();
    },
    setCompare(patch: Partial<CompareState>) {
      store.set((s) => (s.compare ? { compare: { ...s.compare, ...patch } } : {}));
    },
    stopCompare() {
      store.set({ compare: null });
    },
    toggleCompare() {
      if (store.get().compare) actions.stopCompare();
      else void actions.startCompare();
    },

    /* ---------------- AI preview ---------------- */
    previewState(preview: { state: DesignState; label: string; sourceId: string } | null) {
      if (!preview) {
        store.set({ preview: null });
        return;
      }
      const s = store.get();
      store.set({
        preview: { ...preview, changedPartIds: changedPartIds(s.history.present, preview.state) },
        viewing: null,
        compare: null,
      });
    },

    /* ---------------- notes & pins ---------------- */
    placePin(anchor: AnnotationAnchor) {
      if (anchorResolver) {
        const resolve = anchorResolver;
        anchorResolver = null;
        store.set({ anchorRequest: null, mode: "navigate" });
        resolve(anchor);
        return;
      }
      store.set({ pendingPin: anchor, rightTab: "notes", rightOpen: true, activeNoteId: null });
    },
    cancelPin() {
      if (anchorResolver) {
        const resolve = anchorResolver;
        anchorResolver = null;
        store.set({ anchorRequest: null, mode: "navigate" });
        resolve(null);
        return;
      }
      store.set({ pendingPin: null });
    },
    /** Settle a pending anchor request as cancelled (mode change, Esc, lane switch). */
    cancelAnchorRequest() {
      if (!anchorResolver) return;
      const resolve = anchorResolver;
      anchorResolver = null;
      store.set({ anchorRequest: null });
      resolve(null);
    },
    /** Ask the human to click where a note belongs (used by the AI panel's "Pin as note"). */
    requestAnchor(request: { partId: string | null; title: string }): Promise<AnnotationAnchor | null> {
      anchorResolver?.(null);
      return new Promise((resolve) => {
        anchorResolver = resolve;
        store.set({ anchorRequest: request, mode: "annotate", viewing: null, compare: null, preview: null });
        if (request.partId) deps.viewport()?.frame(request.partId);
      });
    },
    noteCreated(noteId: string) {
      store.set({ pendingPin: null, activeNoteId: noteId, mode: "navigate" });
      deps.router.refresh();
    },
    focusNote(noteId: string | null) {
      store.set({ activeNoteId: noteId, rightTab: "notes", rightOpen: true });
      if (!noteId) return;
      const note = deps.getBoot().notes.find((n) => n.id === noteId);
      const api = deps.viewport();
      if (note?.anchor && api) {
        if (note.anchor.view) api.setView(note.anchor.view, { animate: true });
        else if (note.anchor.partId) api.frame(note.anchor.partId);
      }
    },

    /* ---------------- save version ---------------- */
    async captureAndUpload(onStep?: (step: "capture" | "upload", done: number, total: number) => void) {
      const vp = deps.viewport();
      if (!vp) return [];
      const boot = deps.getBoot();
      onStep?.("capture", 0, PREVIEW_VIEWS.length);
      const views = await vp.captureViews({ views: PREVIEW_VIEWS, size: 1024, background: "transparent" });
      let done = 0;
      onStep?.("upload", 0, views.length);
      return Promise.all(
        views.map(async (v) => {
          const { hash } = await api.uploadPreview(boot.project.id, v.blob);
          onStep?.("upload", ++done, views.length);
          return { view: v.view, hash, width: v.width, height: v.height };
        }),
      );
    },

    /**
     * Capture and attach previews to a saved version that has none (seeded history), so the AI review and the
     * timeline have real views. Only for the version the viewport is showing unchanged (the working copy's base).
     */
    async ensureVersionPreviews(versionId: string) {
      const s = store.get();
      const boot = deps.getBoot();
      const summary = boot.versions.find((v) => v.id === versionId);
      if (!summary || summary.previews.length > 0) return;
      if (s.base?.id !== versionId || !statesEqual(s.history.present, s.base.state)) return;
      if (!can("design.version") && !can("scene.present")) return;
      if (s.viewing || s.compare || s.preview) {
        store.set({ viewing: null, compare: null, preview: null });
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      }
      const previews = await actions.captureAndUpload();
      if (previews.length === 0) return;
      await api.attachPreviews(versionId, previews);
      deps.router.refresh();
    },

    async saveVersion(input: {
      note: string;
      credits: VersionCredit[];
      previews: { view: StandardView; hash: string; width: number; height: number }[];
    }): Promise<SaveResult> {
      const t = deps.t();
      const boot = deps.getBoot();
      if (!can("design.version")) return { ok: false, conflict: false };
      // Persist the draft first (waits for a PUT in flight), then save exactly the state as it is now.
      await deps.saver()?.flush();
      const s = store.get();
      const working = s.history.present;
      try {
        const version = await api.createVersion(boot.design.id, {
          alternativeId: s.alternativeId,
          parentVersionId: s.base?.id ?? null,
          state: working,
          note: input.note,
          credits: input.credits,
          previews: input.previews,
        });
        const detail: VersionDetail = {
          ...version,
          state: working,
          changes: s.base ? diffStates(s.base.state, working) : [],
          integrity: "verified",
        };
        deps.versions.seed(detail);
        // The server's draft became the version. Edits made while saving are now changes against the new version.
        deps.saver()?.markConsumed();
        store.set({ base: detail, dialog: null, draft: { kind: "clean" } });
        syncDraft();
        deps.router.refresh();
        deps.notify().success(t("save.saved", { number: version.number }));
        return { ok: true, version };
      } catch (error) {
        if (error instanceof ApiRequestError && error.status === 409) {
          await actions.openConflict(error.details, input);
          return { ok: false, conflict: true };
        }
        deps.notify().error(t("save.failed"), { description: errorMessage(t, error) });
        return { ok: false, conflict: false };
      }
    },

    async openConflict(details: unknown, attempt: PendingSave | null = null) {
      const head = (details as { head?: VersionSummary } | null)?.head ?? null;
      if (!head) {
        deps.notify().error(deps.t()("conflict.title"));
        deps.router.refresh();
        return;
      }
      let theirs: VersionDetail | null = null;
      try {
        theirs = await deps.versions.load(head.id);
      } catch {
        theirs = null;
      }
      const now = store.get(); // re-read: the person may have kept editing while their version loaded
      const rebase = theirs && now.base ? rebaseOnto(now.base.state, now.history.present, theirs.state) : null;
      store.set({ dialog: { kind: "conflict", head, rebase, theirs, attempt } });
      deps.router.refresh();
    },

    /** Move the working copy onto their version with my non-conflicting changes (one undoable step). */
    applyRebase(theirs: VersionDetail, state: DesignState, attempt: PendingSave | null = null) {
      const s = store.get();
      // Back to Save with what was already written (note, credits); previews are re-captured from the new state.
      store.set({ base: theirs, history: push(s.history, state), dialog: { kind: "save", prefill: attempt } });
      syncDraft();
    },

    /** Fast-forward a clean working copy to the new head of the alternative (someone else saved). */
    fastForward(head: VersionDetail) {
      store.set((s) => ({ base: head, history: reset(head.state), viewing: s.viewing }));
      syncDraft();
    },
    /**
     * A new head arrived from outside the working copy (an accepted AI proposal, a collaborator's save).
     * A clean working copy follows it; unsaved work is never overwritten — the "line moved" notice offers to
     * bring those changes onto the new head instead.
     */
    followHead(head: VersionDetail) {
      const s = store.get();
      if (!s.base || statesEqual(s.history.present, s.base.state)) actions.fastForward(head);
    },
    refresh() {
      deps.router.refresh();
    },

    /* ---------------- alternatives, restore, adopt ---------------- */
    async createAlternative(input: {
      name: string;
      kind: AlternativeKind;
      fromVersionId: string;
      carryWorkingCopy?: boolean;
      /** The interrupted save (note, credits, previews) carried onto the new alternative. */
      attempt?: PendingSave | null;
    }) {
      const t = deps.t();
      const boot = deps.getBoot();
      try {
        const alt = await api.createAlternative(boot.design.id, {
          name: input.name,
          kind: input.kind,
          fromVersionId: input.fromVersionId,
        });
        if (input.carryWorkingCopy) {
          // Save-as-alternative from a conflict: the working copy becomes the first version of the new alternative.
          const s = store.get();
          const fromLane = s.alternativeId;
          await api.createVersion(boot.design.id, {
            alternativeId: alt.id,
            parentVersionId: input.fromVersionId,
            state: s.history.present,
            note: input.attempt?.note ?? "",
            credits: input.attempt?.credits ?? [],
            previews: input.attempt?.previews ?? [],
          });
          deps.saver()?.markConsumed();
          // The changes now live on the new alternative; the old lane's private draft must not resurrect them.
          await api.discardDraft(boot.design.id, fromLane).catch(() => undefined);
        }
        store.set({ dialog: null });
        deps.notify().success(t("alternative.created", { name: alt.name }));
        await deps.saver()?.flush();
        deps.router.push(`?alt=${encodeURIComponent(alt.id)}`);
        return alt;
      } catch (error) {
        deps.notify().error(t("alternative.failed"), { description: errorMessage(t, error) });
        return null;
      }
    },

    /**
     * D-020: a new garment file becomes the next version of this piece (server-side: overrides carry over by part id,
     * notes on vanished parts are flagged for re-pinning). Only from a clean working copy, so no draft is merged.
     * Returns the server's result; throws ApiRequestError (asset_* with details.pipelineCode, 409, …) to the dialog.
     */
    async updateGarment(file: File, note: string): Promise<GarmentUpdateDTO> {
      const s = store.get();
      const result = await api.updateGarment(deps.getBoot().design.id, file, {
        alternativeId: s.alternativeId,
        parentVersionId: s.base?.id ?? null,
        note,
      });
      const detail = result.version; // full VersionDetail: no extra fetch
      deps.versions.seed(detail);
      deps.saver()?.markConsumed();
      garmentPreviewFor = detail.id;
      store.set({ base: detail, history: reset(detail.state), viewing: null, compare: null, picks: [], selectedPartId: null });
      deps.router.refresh();
      return result;
    },

    /**
     * The engine finished loading what is on stage. Right after a garment update this is the new garment: capture
     * transparent standard views and attach them to the new version, silently. Skipped if the user moved on; checked
     * again before attaching so a capture of something else is never attached.
     */
    async viewportReady() {
      // The version a garment update just created (D-020); otherwise the version on stage when it has no pictures yet,
      // e.g. a V1 made in the garment builder (UX v3). Captured once, silently, only while it is shown unchanged.
      let versionId = garmentPreviewFor;
      garmentPreviewFor = null;
      // Never for demo (seed) projects: the shared story stays byte-identical; its pictures come from the lead's render.
      if (!versionId && !deps.getBoot().project.isSeed) {
        const baseId = store.get().base?.id ?? null;
        const summary = baseId ? deps.getBoot().versions.find((v) => v.id === baseId) : null;
        if (summary && summary.previews.length === 0) versionId = summary.id;
      }
      if (!versionId || previewTried.has(versionId)) return;
      previewTried.add(versionId);
      if (!showingUnchanged(versionId) || (!can("design.version") && !can("scene.present"))) return;
      try {
        const previews = await actions.captureAndUpload();
        if (previews.length === 0 || !showingUnchanged(versionId)) return;
        await api.attachPreviews(versionId, previews);
        deps.router.refresh();
      } catch {
        // A missing preview is not an error for the user: the lane keeps the version's colour strip.
      }
    },

    /** D-020: the human clicks the new spot for a note whose part is gone; the server clears needsRepin. */
    async repinNote(noteId: string) {
      const t = deps.t();
      const anchor = await actions.requestAnchor({ partId: null, title: t("notes.repinTitle") });
      if (!anchor) return;
      try {
        await api.repinNote(noteId, anchor);
        store.set({ activeNoteId: noteId });
        deps.router.refresh();
        deps.notify().success(t("notes.repinned"));
      } catch (error) {
        deps.notify().error(t("notes.repinFailed"), { description: errorMessage(t, error) });
      }
    },

    async restore(versionId: string) {
      const t = deps.t();
      const s = store.get();
      try {
        const version = await api.restoreVersion(versionId, { alternativeId: s.alternativeId, parentVersionId: s.base?.id ?? null });
        const detail = await deps.versions.load(version.id);
        deps.saver()?.markConsumed();
        store.set({ base: detail, history: reset(detail.state), viewing: null, compare: null, dialog: null });
        deps.router.refresh();
        deps.notify().success(t("restore.done", { number: version.number }));
      } catch (error) {
        if (error instanceof ApiRequestError && error.status === 409) {
          store.set({ dialog: null });
          deps.notify().error(t("restore.conflict"));
          deps.router.refresh();
          return;
        }
        deps.notify().error(t("restore.failed"), { description: errorMessage(t, error) });
      }
    },

    async adopt(alternativeId: string) {
      const t = deps.t();
      const boot = deps.getBoot();
      const line = boot.design.alternatives.find((a) => a.kind === "main");
      try {
        const version = await api.adoptAlternative(alternativeId, { expectedLineHeadId: line?.headVersionId ?? null });
        store.set({ dialog: null });
        deps.notify().success(t("adopt.done", { number: version.number }));
        await deps.saver()?.flush();
        deps.router.push(line ? `?alt=${encodeURIComponent(line.id)}` : "?");
      } catch (error) {
        deps.notify().error(t("adopt.failed"), { description: errorMessage(t, error) });
      }
    },

    async switchAlternative(alternativeId: string) {
      if (alternativeId === store.get().alternativeId) return;
      await deps.saver()?.flush();
      deps.router.push(`?alt=${encodeURIComponent(alternativeId)}`);
    },

    async exportGlb() {
      const t = deps.t();
      const vp = deps.viewport();
      if (!vp) return;
      try {
        const blob = await vp.exportGLB();
        const boot = deps.getBoot();
        const s = store.get();
        const label = s.base ? `v${s.base.number}` : "draft";
        const name = `${boot.design.title}-${label}`.replace(/[^\p{L}\p{N}-]+/gu, "-").toLowerCase();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${name}.glb`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 10_000);
        deps.notify().success(t("export.done"));
      } catch (error) {
        deps.notify().error(t("export.failed"), { description: errorMessage(t, error) });
      }
    },
  };

  return actions;
}

export type WorkspaceActions = ReturnType<typeof createController>;
