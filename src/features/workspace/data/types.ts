/**
 * What the server page (src/app/projects/[projectId]/atelier/[designId]/page.tsx) hands to the client workspace.
 * Server truth only; the client holds the working copy and UI state. Refreshed with router.refresh() on realtime
 * events, so lists (versions, notes, reviews) always come from the server.
 */
import type { FabricCategory, LocalizedText } from "@/contracts/asset";
import type { DesignState } from "@/contracts/design-state";
import type {
  AssetDTO,
  BriefDTO,
  DesignSummary,
  NoteDTO,
  ProjectDetail,
  ReviewDTO,
  VersionDetail,
  VersionSummary,
  Viewer,
} from "@/contracts/domain";

export interface DraftDTO {
  state: DesignState;
  baseVersionId: string | null;
  updatedAt: string;
}

/** Library entries trimmed for the client (no manifests except bounds, which placement needs). */
export interface LibraryFabric {
  id: string;
  name: LocalizedText;
  description: LocalizedText;
  category: FabricCategory;
  thumbnail: string;
  /** The albedo map (no light baked in): the fabric's fill on technical flats (flats.md §3). */
  baseColorMap?: string | null;
  tintable: boolean;
  tileSizeCm: number;
  defaults: { color: string; roughness: number; metalness: number; sheen: number; sheenColor: string };
  license: { license: string; author: string; title: string; sourceUrl: string; attribution: string | null };
}

export interface LibraryItem {
  /** Catalog id (stable). */
  id: string;
  kind: "garment" | "accessory" | "mannequin";
  name: LocalizedText;
  category: string;
  thumbnail: string;
  bounds: { min: [number, number, number]; max: [number, number, number] };
  triangles: number;
  /** Imported copy in the blob store (needed to place it in a design state); null if not imported yet. */
  asset: { id: string; blobHash: string } | null;
  license: { license: string; author: string; title: string; sourceUrl: string; attribution: string | null };
}

export interface LibraryData {
  fabrics: LibraryFabric[];
  garments: LibraryItem[];
  accessories: LibraryItem[];
  /** Why the library is empty, when it is (catalog missing or invalid). */
  error: "missing" | "invalid" | null;
}

export interface WorkspaceBootstrap {
  viewer: Viewer;
  project: ProjectDetail;
  brief: BriefDTO | null;
  design: DesignSummary;
  baseAsset: AssetDTO;
  /** Every version of the design, all alternatives, oldest first. */
  versions: VersionSummary[];
  /** The alternative open in the atelier (from `?alt=`, default: the Line). */
  alternativeId: string;
  /** Head of that alternative (null when the piece has no version yet). */
  head: VersionDetail | null;
  /** The viewer's private draft for this alternative, and the version it was based on (may be older than head). */
  draft: DraftDTO | null;
  draftBase: VersionDetail | null;
  notes: NoteDTO[];
  reviews: ReviewDTO[];
  library: LibraryData;
  /** Accessory assets referenced by any state we show, for names in change lists. */
  assetNames: Record<string, string>;
  /**
   * Every garment base any version (or the viewer's draft) uses, with its manifest: a created garment's base changes
   * when its design is edited (D-023), so parts and names follow the base of the state on screen.
   */
  garmentAssets?: AssetDTO[];
  /** Recent version details sent with the page (states are small), so compare/browse need no round trip. */
  versionDetails?: VersionDetail[];
  /** Dev fixture: no backend behind it (realtime off). */
  isFixture?: boolean;
}


/** The result line shown after an update (session only); names resolved when the update happened. */
export interface GarmentReport {
  versionNumber: number;
  kept: number;
  added: string[];
  removed: string[];
  repin: number;
}
