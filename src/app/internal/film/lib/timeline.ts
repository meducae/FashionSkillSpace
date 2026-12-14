/**
 * The film's clock is the music (D-film-3). "Cat Walk" (Arulo, Mixkit) runs at 130 BPM; its first downbeat is at
 * 1.553 s of the track (bar 1), verified with scripts/film-audio-analyze.mjs and the beat-level table in
 * docs/film/storyboard.md. The film starts on the downbeat of track bar 4, so film time of bar b = (b − 4) · BAR.
 * Section changes of the track (all on downbeats): bar 8 bass in (build) · bar 16 DROP · bar 32 break ·
 * bar 40 hats in (build 2) · bar 48 DROP 2. Every scene and sound cue below is placed in bars and beats.
 */

export const FPS = 60;
export const BPM = 130;
export const BEAT = 60 / BPM;
export const BAR = 4 * BEAT;
export const TRACK_BAR1 = 1.553;
export const START_BAR = 4;
/** Track time (s) that plays at film time 0. */
export const TRACK_OFFSET = TRACK_BAR1 + (START_BAR - 1) * BAR;
export const DURATION = 90;
export const FRAMES = DURATION * FPS;

/** Film seconds at track bar `b` (+ `beats` beats, may be fractional). */
export const at = (b: number, beats = 0) => (b - START_BAR) * BAR + beats * BEAT;

/** Named moments shared by the scenes (pictures) and the cue list (sound), so they can never drift apart. */
export const M = {
  logo: at(5),
  tagline: at(5, 1),
  deserve: at(6, 2),
  idea: at(8),
  menuClick: at(8, 3),
  types: at(9, 1),
  chapanHover: at(9, 3),
  chapanClick: at(10, 1),
  flat: at(10, 2.5),
  anatomy: at(11),
  collarClick: at(12),
  lengthDragStart: at(12, 2),
  lengthDragEnd: at(13),
  fabricClick: at(13, 2),
  trimClick: at(14, 2),
  saveStep: at(15),
  createClick: at(15, 3),
  drop: at(16),
  studio: at(18),
  atelier: at(18, 2),
  partsClick: at(20),
  alternatives: at(21),
  aiWords: at(25),
  aiProposalClick: at(25, 3),
  aiProposal: at(26),
  aiReview: at(27),
  aiReviewClick: at(27, 1),
  aiResult: at(28),
  aiReadout: at(28, 1),
  aiCompareClick: at(29, 1),
  aiPreview: at(29, 2),
  ownChoice: at(30, 2),
  atlasClick: at(31),
  together: at(32),
  saveClick: at(33),
  timeline: at(33, 2),
  compare: at(34),
  request: at(36),
  requestClick: at(36, 3),
  review: at(37),
  approveClick: at(39, 3),
  approved: at(40),
  folio: at(41, 2),
  evidence: at(42, 2),
  skills: at(43, 2),
  mobile: at(44),
  finale: at(48),
  create: at(48, 2),
  collaborate: at(48, 3),
  prove: at(49),
  wordmark: at(50),
  honesty: at(51),
  musicEnd: at(52),
  end: DURATION,
} as const;

export interface Cue {
  t: number;
  sfx: string;
  /** dB relative to the SFX file's own level (the audio script normalises each file's peak first). */
  gain: number;
  /** Which point of the sound lands on t: its onset, or its loudest moment (whooshes, impacts). */
  align: "onset" | "peak";
  note: string;
}

const click = (t: number, note: string): Cue => ({ t, sfx: "mixkit-2568", gain: -13, align: "onset", note });
const whoosh = (t: number, note: string, gain = -14): Cue => ({ t, sfx: "mixkit-1489", gain, align: "peak", note });

/** Sound effects, only on events that matter (brief §14). */
export const CUES: Cue[] = [
  { t: 0.05, sfx: "mixkit-786", gain: -22, align: "onset", note: "atmosphere under the opening light" },
  { t: M.logo, sfx: "mixkit-2902", gain: -15, align: "peak", note: "wordmark reveal" },
  whoosh(M.idea, "into the product"),
  click(M.menuClick, "Create a design"),
  whoosh(M.types, "type picker", -18),
  click(M.chapanClick, "Chopon"),
  click(M.collarClick, "Stand collar"),
  click(M.lengthDragStart, "length slider grabbed"),
  { t: M.fabricClick, sfx: "mixkit-1898", gain: -12, align: "onset", note: "adras lands on the flat (cloth)" },
  click(M.fabricClick, "adras swatch"),
  click(M.trimClick, "teal trim"),
  { t: M.drop - 2.57, sfx: "mixkit-790", gain: -12, align: "onset", note: "riser into the drop" },
  click(M.createClick, "Create 3D garment"),
  { t: M.drop, sfx: "mixkit-2903", gain: -8, align: "peak", note: "the 3D garment is revealed (drop)" },
  whoosh(M.studio, "pull back into the studio", -16),
  click(M.partsClick, "Jiyak (edge trim) selected"),
  whoosh(M.alternatives, "the collection contact sheet", -16),
  click(M.aiProposalClick, "Propose a design (AI)"),
  click(M.aiReviewClick, "Review V1 (AI)"),
  { t: M.aiResult, sfx: "mixkit-1107", gain: -18, align: "onset", note: "the review arrives" },
  click(M.aiCompareClick, "Compare in 3D"),
  click(M.atlasClick, "Atlas · Pomegranate"),
  { t: M.atlasClick + 0.05, sfx: "mixkit-1898", gain: -13, align: "onset", note: "the trim changes cloth" },
  whoosh(M.together, "break: design together", -18),
  click(M.saveClick, "Save V2"),
  click(M.requestClick, "Request review"),
  click(M.approveClick, "Approve"),
  { t: M.approved, sfx: "mixkit-2520", gain: -16, align: "onset", note: "approval recorded" },
  whoosh(M.folio, "into the portfolio", -16),
  { t: M.mobile, sfx: "mixkit-2619", gain: -16, align: "peak", note: "desktop → phone" },
  { t: M.finale - 2.57, sfx: "mixkit-790", gain: -13, align: "onset", note: "riser into drop 2" },
  { t: M.finale, sfx: "mixkit-2902", gain: -10, align: "peak", note: "the collection (drop 2)" },
  { t: M.wordmark, sfx: "mixkit-2900", gain: -11, align: "peak", note: "final brand sound" },
];
