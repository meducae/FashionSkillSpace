import "server-only";
/**
 * Data for the garment builder (D-022). Library garments come with their manifests (the parts a user can style), the
 * fabrics and accessories are the studio's own library, and projects are only those the viewer may add a piece to.
 */
import { loadLibrary } from "@/features/workspace/server/library";
import { readMyProjects } from "@/server/read/projects";
import { getContext } from "@/server/context";
import { getBrief, getViewer, listLibraryAssets } from "@/server/queries";
import type { BuilderAccessory, BuilderData, BuilderGarment, BuilderProject } from "../types";

const one = (v: string | string[] | undefined) => (typeof v === "string" && v.length > 0 && v.length < 128 ? v : null);

export async function loadBuilder(params: Record<string, string | string[] | undefined>): Promise<BuilderData> {
  const [viewer, library, assets] = await Promise.all([getViewer(), loadLibrary(), listLibraryAssets().catch(() => [])]);

  const garments: BuilderGarment[] = (assets ?? [])
    .filter((a) => a.kind === "garment" && a.manifest.parts.length > 0)
    .map((a) => ({
      id: a.libraryId,
      assetId: a.id,
      blobHash: a.blobHash,
      category: a.category,
      name: a.names ?? { en: a.name, uz: a.name, ru: a.name },
      thumbnail: a.thumbnailUrl ?? "",
      manifest: a.manifest,
    }));

  const accessories: BuilderAccessory[] = library.accessories
    .filter((a) => a.asset)
    .map((a) => ({ id: a.id, assetId: a.asset!.id, blobHash: a.asset!.blobHash, name: a.name, thumbnail: a.thumbnail, bounds: a.bounds }));

  // Only projects where the viewer may create AND style a piece (a configured V1 needs both), newest first.
  const projects: BuilderProject[] = viewer
    ? readMyProjects(getContext(), viewer, { can: ["design.create", "design.edit"] })
        .slice(0, 20)
        .map((p) => ({ id: p.id, title: p.title }))
    : [];

  const projectId = one(params.project);
  const briefId = one(params.brief);
  const brief = briefId ? await getBrief(briefId) : null;
  const garmentId = one(params.garment);
  const fabricId = one(params.fabric);
  const colour = one(params.colour)?.replace(/^#?/, "#").toLowerCase() ?? null;

  return {
    garments,
    fabrics: library.fabrics,
    accessories,
    signedIn: !!viewer,
    projects,
    projectId: projectId && projects.some((p) => p.id === projectId) ? projectId : null,
    brief: brief
      ? {
          id: brief.id,
          title: brief.title,
          house: brief.brand.name,
          open: brief.status === "open",
          palette: brief.identity.palette.map((color, i) => ({ color, name: brief.identity.paletteNames?.[i] ?? null })),
        }
      : null,
    garmentId: garmentId && garments.some((g) => g.id === garmentId) ? garmentId : null,
    fabricId: fabricId && library.fabrics.some((f) => f.id === fabricId) ? fabricId : null,
    colour: colour && /^#[0-9a-f]{6}$/.test(colour) ? colour : null,
  };
}
