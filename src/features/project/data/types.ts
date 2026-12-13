/** What the project page server loader hands to its sections. Server truth only. */
import type {
  ActivityDTO,
  BriefDTO,
  DesignSummary,
  EvidenceDTO,
  ProjectDetail,
  ReviewDTO,
  VersionSummary,
  Viewer,
} from "@/contracts/domain";
import type { LibraryItem } from "@/features/workspace/data/types";
import type { MastheadRole } from "../logic/masthead";
import type { PaletteSwatch } from "../logic/palette";

export interface ProjectPiece {
  design: DesignSummary;
  /** Dominant colours of the Line head (deterministic, from its design state). */
  palette: PaletteSwatch[];
}

export interface ProjectPageData {
  viewer: Viewer | null;
  project: ProjectDetail;
  brief: BriefDTO | null;
  pieces: ProjectPiece[];
  /** Every version in the project (summaries): approval marks of alternative heads on the Line board. */
  versions: VersionSummary[];
  /** Credits masthead (who did what, per role). */
  masthead: MastheadRole[];
  reviews: ReviewDTO[];
  activity: ActivityDTO[];
  /** Mentor verifications recorded in this project (visible to members). */
  mentorEvidence: EvidenceDTO[];
  /** Library garments a new piece can start from (imported into the blob store). */
  garments: LibraryItem[];
  /** Pre-selected library garment from `?newPiece=` (the atelier's Library → "Start a new piece"). */
  newPiece: string | null;
  isFixture?: boolean;
}
