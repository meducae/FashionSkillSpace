/**
 * Workspace state model: the working copy (with undo/redo), what the viewport shows, selection, tools, panels,
 * compare/preview, dialogs. Server lists (versions, notes, reviews) are NOT here — they arrive as props.
 */
import type { DesignState } from "@/contracts/design-state";
import type { AnnotationAnchor, ViewportError, ViewportMode } from "@/contracts/viewport";
import type { AssetDTO, VersionDetail, VersionSummary } from "@/contracts/domain";
import type { GarmentSpec } from "@/contracts/garment";
import { createInitialState } from "@/lib/design-state";
import type { DraftStatus } from "./autosave";
import { createHistory, statesEqual, type History } from "./history";
import type { RebaseResult } from "./rebase";
import type { PendingSave } from "../controller";
import type { GarmentReport, WorkspaceBootstrap } from "../data/types";

export type LeftTab = "design" | "parts" | "look" | "library";
export type RightTab = "inspector" | "notes" | "ai";
/** Phones (the mobile studio): the bottom sheet that is open, if any. */
export type MobileSheet = "edit" | "design" | "notes" | "versions" | "ai";

export interface CompareState {
  /** Version id of the "before" side. */
  beforeId: string;
  /** Version id of the "after" side, or the working copy. */
  afterId: string | "working";
  mode: "split" | "toggle";
  split: number;
  showing: "before" | "after";
}

export interface PreviewState {
  /** e.g. an AI proposal being previewed in 3D before a human accepts it. */
  state: DesignState;
  changedPartIds: string[];
  label: string;
  sourceId: string;
}

export type DialogState =
  | { kind: "save"; prefill?: PendingSave | null }
  | { kind: "signoff"; versionId: string }
  | { kind: "conflict"; head: VersionSummary; rebase: RebaseResult | null; theirs: VersionDetail | null; attempt: PendingSave | null }
  | { kind: "alternative"; fromVersionId: string }
  | { kind: "restore"; versionId: string }
  | { kind: "adopt"; alternativeId: string }
  | { kind: "discard" }
  | { kind: "garment" }
  | { kind: "shortcuts" };

export type ViewportStatus =
  | { kind: "loading"; progress: number }
  | { kind: "ready" }
  | { kind: "error"; error: ViewportError };

export interface WorkspaceState {
  alternativeId: string;
  /** Version the working copy is based on (parent of the next save). */
  base: VersionDetail | null;
  history: History;
  /** A version opened read-only from the timeline (null = the working copy). */
  viewing: VersionDetail | null;
  mode: ViewportMode;
  patternProgress: number;
  compare: CompareState | null;
  preview: PreviewState | null;
  selectedPartId: string | null;
  hoveredPartId: string | null;
  selectedAccessoryId: string | null;
  activeNoteId: string | null;
  /** Pin placed in annotate mode, waiting for its note text. */
  pendingPin: AnnotationAnchor | null;
  /** Someone (the AI panel) asked the human to click where a note belongs. */
  anchorRequest: { title: string; partId: string | null } | null;
  leftTab: LeftTab;
  rightTab: RightTab;
  leftOpen: boolean;
  rightOpen: boolean;
  timelineOpen: boolean;
  /** Focus mode: every panel hidden, the garment alone on the stage. */
  focus: boolean;
  draft: DraftStatus;
  dialog: DialogState | null;
  /** Up to two versions picked in the filmstrip for compare. */
  picks: string[];
  /** Picking two versions to compare ("Compare…"): a plain click or tap then selects a version instead of opening it. */
  picking: boolean;
  viewport: ViewportStatus;
  /** The engine fitted the library dress form inside this garment (QA-040); the "Dress form" control shows only then. */
  mannequinFits: boolean;
  /** An AI run of this project in progress (from the project bus), for the top-bar indicator. */
  aiRunId: string | null;
  /** The last "Update garment file" result, shown once in the parts panel (session only). */
  garmentReport: GarmentReport | null;
  /** Mobile studio: the open bottom sheet and its snap (0 = peek, the garment stays visible above; 1 = full). */
  sheet: MobileSheet | null;
  sheetSnap: number;
  /** Garment bases generated in this session by Edit design (D-023), by asset id, until a version references them. */
  extraAssets: Record<string, AssetDTO>;
  /** Edit design: shape changes not yet applied to the 3D garment (the flat shows them; the 3D view does not yet). */
  garmentDraft: GarmentSpec | null;
  /** Edit design (desktop): what the stage shows while the Design tab is open; the last choice is remembered. */
  designView: "front" | "back" | "3d";
}

/** Initial working copy: the viewer's draft if any, else the head of the alternative, else the bare asset. */
export function initialWorkspaceState(boot: WorkspaceBootstrap): WorkspaceState {
  const draftBase = boot.draft ? (boot.draftBase ?? (boot.draft.baseVersionId === boot.head?.id ? boot.head : null)) : null;
  const base = boot.draft ? draftBase : boot.head;
  const fallback = createInitialState({ assetId: boot.baseAsset.id, blobHash: boot.baseAsset.blobHash });
  const working = boot.draft?.state ?? boot.head?.state ?? fallback;
  const clean = base ? statesEqual(working, base.state) : !boot.draft;
  return {
    alternativeId: boot.alternativeId,
    base,
    history: createHistory(working),
    viewing: null,
    mode: "navigate",
    patternProgress: 0,
    compare: null,
    preview: null,
    selectedPartId: null,
    hoveredPartId: null,
    selectedAccessoryId: null,
    activeNoteId: null,
    pendingPin: null,
    anchorRequest: null,
    leftTab: "parts",
    rightTab: "inspector",
    leftOpen: true,
    rightOpen: true,
    timelineOpen: true,
    focus: false,
    draft: boot.draft && !clean ? { kind: "saved", at: boot.draft.updatedAt } : { kind: "clean" },
    dialog: null,
    picks: [],
    picking: false,
    viewport: { kind: "loading", progress: 0 },
    mannequinFits: false,
    aiRunId: null,
    garmentReport: null,
    sheet: null,
    sheetSnap: 0,
    extraAssets: {},
    garmentDraft: null,
    designView: "front",
  };
}

export const selectWorking = (s: WorkspaceState) => s.history.present;

/** True when the working copy differs from the version it is based on. */
export function isDirty(s: WorkspaceState): boolean {
  if (!s.base) return Object.keys(s.history.present.parts).length > 0 || s.history.present.accessories.length > 0;
  return !statesEqual(s.history.present, s.base.state);
}
