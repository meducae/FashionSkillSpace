/**
 * Contract between the 3D engine (src/three/**, built by the codex sessions) and the
 * workspace / public UI (src/features/**). The engine exports:
 *
 *   import { AtelierViewport } from "@/three/viewport";   // full workspace viewport (client component)
 *   import { AtelierViewer } from "@/three/viewer";       // light read-only viewer for Folio / Discover / Review
 *
 * Both are client components that must be loaded with next/dynamic({ ssr: false }) by consumers.
 * OWNER: lead. Codex implements; UI sessions consume. Request changes from the lead.
 */
import type { AssetManifest } from "./asset";
import type { CameraPose, DesignState, StandardView, Vec3 } from "./design-state";

/** A point on the garment surface, in base-asset local space (stable across cameras and versions). */
export interface AnnotationAnchor {
  /** Part hit by the ray (null when the hit was on an accessory or unknown mesh). */
  partId: string | null;
  /** Accessory id if the anchor is on an accessory. */
  accessoryId?: string | null;
  position: Vec3;
  normal: Vec3;
  /** Camera pose when the anchor was placed, used to fly back to it. */
  view: CameraPose | null;
}

export type ViewportAnnotationKind = "note" | "fit" | "ai";
export interface ViewportAnnotation {
  id: string;
  anchor: AnnotationAnchor;
  /** Short visible label, usually the note number ("3"). */
  label: string;
  kind: ViewportAnnotationKind;
  status: "open" | "resolved";
  /** Pin colour: the author's presence colour (CSS colour). Engine falls back to a neutral pin when absent. */
  color?: string;
}

export interface PresenceMarker {
  userId: string;
  name: string;
  /** Token colour from the design system (CSS colour string). */
  color: string;
  /** Where the collaborator is looking / pointing (optional). */
  anchor?: AnnotationAnchor | null;
}

export type ViewportMode = "navigate" | "annotate" | "pattern";

export interface CompareSpec {
  /** The "before" state (usually the parent version); `state` prop is "after". */
  before: DesignState;
  mode: "split" | "toggle";
  /** Split position 0..1 (left = before). Controlled by the UI. */
  split?: number;
  /** In toggle mode, which side is currently shown. */
  showing?: "before" | "after";
}

export interface PreviewSpec {
  /** A proposed state (e.g. AI proposal) rendered instead of `state` while previewing. */
  state: DesignState;
  /** Parts that differ from the current state; the engine highlights them. */
  changedPartIds: string[];
}

export interface ViewportError {
  code: "webgl_unavailable" | "asset_load_failed" | "texture_load_failed" | "context_lost" | "unknown";
  message: string;
  detail?: string;
}

export interface CapturedView {
  view: StandardView;
  blob: Blob; // image/png
  width: number;
  height: number;
}

export interface ViewportApi {
  /**
   * True when the engine could fit the library dress form inside the current garment without intersections
   * (QA-040). UIs show the "Dress form" control only when this is true.
   */
  readonly hasFittedMannequin: boolean;
  /** Render standard views offscreen (does not disturb the user's camera). Default views: front, back, three_quarter. */
  captureViews(opts?: {
    views?: StandardView[];
    size?: number; // px, square, default 1024
    background?: "transparent" | "studio";
  }): Promise<CapturedView[]>;
  setView(view: StandardView | CameraPose, opts?: { animate?: boolean }): void;
  getCameraPose(): CameraPose;
  /** Frame the whole garment, or one part. */
  frame(partId?: string | null): void;
  /** 0 = sewn garment, 1 = flat pattern layout (UV space). Used by mode "pattern" and the landing sequence. */
  setPatternProgress(t: number): void;
  /** Export the current design state as a self-contained GLB (interop with CLO 3D / Blender / Browzwear). */
  exportGLB(): Promise<Blob>;
}

export interface AtelierViewportProps {
  state: DesignState;
  /** Manifest of the base asset (part names, bounds). Optional; the engine can derive parts itself. */
  manifest?: AssetManifest | null;
  /** Map a blob hash to a URL the browser can load (normally `/api/blobs/<hash>`). */
  resolveBlobUrl: (hash: string) => string;
  mode?: ViewportMode;
  selectedPartId?: string | null;
  onSelectPart?: (partId: string | null) => void;
  onHoverPart?: (partId: string | null) => void;
  annotations?: ViewportAnnotation[];
  activeAnnotationId?: string | null;
  onAnnotationClick?: (id: string) => void;
  /** Fired in mode "annotate" when the user clicks the garment surface. */
  onPlaceAnnotation?: (anchor: AnnotationAnchor) => void;
  compare?: CompareSpec | null;
  preview?: PreviewSpec | null;
  presence?: PresenceMarker[];
  /** Pattern view progress when mode === "pattern" (0..1), controlled by the UI. */
  patternProgress?: number;
  onReady?: (api: ViewportApi) => void;
  onError?: (error: ViewportError) => void;
  /** Called when asset loading progresses (0..1) — drive a real loading state. */
  onProgress?: (progress: number) => void;
  className?: string;
}

/**
 * The landing page's signature sequence: editorial image → halftone/dither → flat pattern pieces → sewn 3D
 * garment → interactive. Built by a Codex session as `export default function LandingSequence` in `@/three/landing`.
 * The landing page (atelier-uipub) owns the sticky, scroll-length section and drives `progress`.
 */
export interface LandingSequenceProps {
  /** 0 = editorial image, 1 = interactive garment. Scroll-driven by the page. */
  progress: number;
  /** When true, render the final interactive state (or a still) with no scroll-linked animation. */
  reducedMotion: boolean;
  /** Library garment id (public/library/catalog.json `garments[].id`); the sequence picks a default if omitted. */
  garmentId?: string;
  onReady?: () => void;
  className?: string;
}

export interface AtelierViewerProps {
  state: DesignState;
  resolveBlobUrl: (hash: string) => string;
  /** Slow turntable when idle (disabled under prefers-reduced-motion). */
  autoRotate?: boolean;
  /** Allow orbit/zoom; false renders a still, lightweight scene. */
  interactive?: boolean;
  initialView?: StandardView;
  /**
   * Override the stage colour (hex) for display only, e.g. "#e3e0d9" on paper surfaces (design-system §11);
   * defaults to state.presentation.background. Never changes the design state.
   */
  background?: string;
  onError?: (error: ViewportError) => void;
  className?: string;
}
