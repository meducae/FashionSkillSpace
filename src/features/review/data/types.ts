/** What the review page loader hands to the client. Server truth only. */
import type { AssetDTO, EvidenceDTO, NoteDTO, ProjectDetail, ReviewDTO, VersionDetail, VersionSummary, Viewer } from "@/contracts/domain";
import type { LibraryFabric } from "@/features/workspace/data/types";

export interface ReviewPageData {
  viewer: Viewer | null;
  project: Pick<ProjectDetail, "id" | "title" | "members" | "viewerCapabilities" | "isSeed">;
  design: { id: string; title: string; category: string };
  review: ReviewDTO;
  /** Evidence recorded by this review's approval (empty until approved). */
  evidence: EvidenceDTO[];
  /** The version under review and the one it is compared against (null for a first version). */
  proposed: VersionDetail;
  base: VersionDetail | null;
  /** Every version the sign-off covers (base exclusive → proposed inclusive): who changed what, and why. */
  span: VersionSummary[];
  baseAsset: AssetDTO;
  /** Notes on the proposed version or written in this review. */
  notes: NoteDTO[];
  fabrics: LibraryFabric[];
  assetNames: Record<string, string>;
  /** The brief's named palette colours (lowercase hex → name), for change lists in fashion words. */
  colourNames: Record<string, string>;
  isFixture?: boolean;
}
