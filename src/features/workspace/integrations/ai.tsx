"use client";
/**
 * Seam to atelier-ai's components (`@/features/ai`). While they are not published, the AI tab and the
 * change-note suggestion are simply not shown (no "coming soon", no fake output). When they land, this file
 * re-exports them and `AI_AVAILABLE` becomes true — nothing else in the workspace changes.
 */
import type { ReactNode } from "react";
import type { DesignState } from "@/contracts/design-state";
import type { VersionSummary } from "@/contracts/domain";
import type { Capability } from "@/contracts/roles";
import type { AnnotationAnchor } from "@/contracts/viewport";

export const AI_AVAILABLE = false;

export interface CreativeDirectorPanelProps {
  projectId: string;
  designId: string;
  versionId: string | null;
  versionNumber?: number | null;
  workingIsDirty: boolean;
  viewerCapabilities: Capability[];
  onPreview: (p: { state: DesignState; changedPartIds: string[]; proposalId: string; title: string } | null) => void;
  onAccepted: (version: VersionSummary) => void;
  onFocusPart: (partId: string) => void;
  onRequestAnchor?: (o: { partId: string | null; title: string }) => Promise<AnnotationAnchor | null>;
  ensureVersionPreviews?: (versionId: string) => Promise<void>;
  className?: string;
}

export interface ChangeNoteSuggestionProps {
  designId: string;
  baseVersionId: string | null;
  state: DesignState;
  onUse: (text: string) => void;
  className?: string;
}

export function CreativeDirectorPanel(props: CreativeDirectorPanelProps): ReactNode {
  void props;
  return null;
}

export function ChangeNoteSuggestion(props: ChangeNoteSuggestionProps): ReactNode {
  void props;
  return null;
}
