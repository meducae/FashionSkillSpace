/**
 * Final presentation (D-021): data the slides read. Every field comes from the real product through the viewer's own
 * permissions (src/server/queries). Nothing here is invented: when the flagship piece is not visible to the viewer the
 * slides fall back to public seeded work and say so.
 */
import type { DesignState } from "@/contracts/design-state";
import type { VersionPreview } from "@/contracts/domain";
import type { ProjectRole } from "@/contracts/roles";
import type { SkillId } from "@/contracts/skills";

export interface PresentationGarment {
  /** true = the flagship piece of the demo story; false = a public piece shown because the flagship isn't visible. */
  flagship: boolean;
  designId: string;
  designTitle: string;
  projectTitle: string | null;
  briefTitle: string | null;
  houseName: string | null;
  versionNumber: number;
  state: DesignState;
}

export interface ProofSide {
  number: number;
  preview: VersionPreview | null;
}

/** One visible change between the compared versions, in plain words. Colours stay hex (shown as swatches). */
export interface ProofChange {
  part: string;
  field: string;
  from: string | null;
  to: string | null;
}

export interface PresentationProof {
  /** "live": created by a person in this running instance (the demo); "seed": prepared demo data, labelled as such. */
  source: "live" | "seed";
  reviewId: string;
  designTitle: string;
  projectTitle: string | null;
  houseName: string | null;
  before: ProofSide;
  after: ProofSide;
  changes: ProofChange[];
  designer: { name: string; handle: string; role: ProjectRole } | null;
  reviewer: { name: string; role: ProjectRole } | null;
  summary: string;
  decidedAt: string | null;
  skills: SkillId[];
}

export interface PresentationData {
  garment: PresentationGarment | null;
  proof: PresentationProof | null;
  /** The public address on the closing slide and in its QR code (PRESENTATION_URL, else SITE_URL). */
  url: string | null;
  qrSvg: string | null;
  /** Team line on the closing slide (PRESENTATION_TEAM); omitted when not configured. */
  team: string | null;
}
