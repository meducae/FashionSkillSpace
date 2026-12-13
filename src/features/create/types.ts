/**
 * The garment builder (D-022, /create): what the page needs to configure a library garment and create it as a piece.
 * The builder applies library fabrics, colours and accessories to a library pattern; geometry is never generated.
 */
import type { AssetManifest, LocalizedText } from "@/contracts/asset";
import type { LibraryFabric } from "@/features/workspace/data/types";

export interface BuilderGarment {
  /** Library id ("shirt-classic"). */
  id: string;
  /** The imported asset (what a design state's base points to). */
  assetId: string;
  blobHash: string;
  category: string;
  name: LocalizedText;
  thumbnail: string;
  manifest: AssetManifest;
}

export interface BuilderAccessory {
  id: string;
  assetId: string;
  blobHash: string;
  name: LocalizedText;
  thumbnail: string;
  bounds: { min: [number, number, number]; max: [number, number, number] };
}

export interface BuilderProject {
  id: string;
  title: string;
}

export interface BuilderBrief {
  id: string;
  title: string;
  house: string;
  palette: { color: string; name: string | null }[];
  /** Open to teams: a new project started here joins the brief (a closed brief only lends its palette). */
  open: boolean;
}

export interface BuilderData {
  garments: BuilderGarment[];
  fabrics: LibraryFabric[];
  accessories: BuilderAccessory[];
  signedIn: boolean;
  /** Projects the viewer may add a piece to (capability design.create). */
  projects: BuilderProject[];
  /** Preselected project (?project=), if the viewer may add to it. */
  projectId: string | null;
  /** Started from a brief (?brief=): its palette leads the colours. */
  brief: BuilderBrief | null;
  /** Preselected garment (?garment=). */
  garmentId: string | null;
  /** Hand-off from the landing's fabric preview (?fabric=, ?colour=): applied to the whole garment. */
  fabricId: string | null;
  colour: string | null;
}
