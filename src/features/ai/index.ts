/**
 * AI-native UI of ATELIER 3D (client components). OWNER: atelier-ai.
 *
 *   CreativeDirectorPanel   workspace AI tab (uiws)
 *   TalentRecommendations   /studio/talent (uipub)
 *   ProjectArchitectPlan    /studio/briefs/new (uipub)
 *   ChangeNoteSuggestion    save-version dialog (uiws)
 *   AiRunIndicator          top bar, one run (uiws)
 *   useAiHealth / useAiRun  availability and live run state for custom placements
 */
export { CreativeDirectorPanel } from "./components/creative-director-panel";
export type { CreativeDirectorPanelProps, CreativeDirectorPreview } from "./components/creative-director-panel";
export { TalentRecommendations } from "./components/talent-recommendations";
export type { TalentRecommendationsProps } from "./components/talent-recommendations";
export { ProjectArchitectPlan } from "./components/project-architect-plan";
export type { ProjectArchitectPlanProps } from "./components/project-architect-plan";
export { ChangeNoteSuggestion } from "./components/change-note-suggestion";
export type { ChangeNoteSuggestionProps } from "./components/change-note-suggestion";
export { AiRunIndicator } from "./components/ai-run-indicator";
export type { AiRunIndicatorProps } from "./components/ai-run-indicator";
export { BriefChecklist } from "./components/brief-checklist";
export type { BriefChecklistProps } from "./components/brief-checklist";
export { AiMark, AiUnavailable, RunTimeline } from "./components/parts";
export { useAiHealth, useAiRun } from "./hooks";
export type { AiHealthState } from "./hooks";
export type { AiContextSummary, AiHealth, AiProposalView, AiRunDetail, AiRunRequest } from "./api-types";
export { ColourStorySuggestions } from "./components/colour-story";
export type { ColourStorySuggestionsProps } from "./components/colour-story";
export { GarmentProposal, proposalToBuilder } from "./components/garment-proposal";
export type { GarmentLookParts, GarmentProposalProps } from "./components/garment-proposal";
