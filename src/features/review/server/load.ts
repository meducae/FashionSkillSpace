/** Server loader for the sign-off review page. Null = 404 (invisible or missing). */
import "server-only";
import { getBrief, getVersionDetail, getViewer, listDesignNotes, listDesignVersions } from "@/server/queries";
import { DEV_FIXTURE_ID } from "@/features/workspace/dev/fixture";
import { loadLibrary } from "@/features/workspace/server/library";
import type { ReviewPageData } from "../data/types";
import { devReviewPage } from "../dev/fixture";
import { reviewedSpan } from "../logic/span";
import { designFor, projectFor, reviewFor } from "@/features/project/server/visibility";

export type LoadReviewResult = { kind: "ok"; data: ReviewPageData } | { kind: "not_found" } | { kind: "signin" };

export async function loadReviewPage(args: { projectId: string; reviewId: string; as?: string | null }): Promise<LoadReviewResult> {
  if (process.env.NODE_ENV !== "production" && args.projectId === DEV_FIXTURE_ID) {
    const data = devReviewPage(args.reviewId, args.as ?? null);
    return data ? { kind: "ok", data } : { kind: "not_found" };
  }
  const [viewer, found] = await Promise.all([getViewer(), reviewFor(args.reviewId)]);
  if (!found || found.review.projectId !== args.projectId) return viewer ? { kind: "not_found" } : { kind: "signin" };
  const { review, evidence } = found;
  const [project, design, proposed, base, notes, library, versions] = await Promise.all([
    projectFor(review.projectId),
    designFor(review.designId),
    getVersionDetail(review.version.id),
    review.baseVersion ? getVersionDetail(review.baseVersion.id) : Promise.resolve(null),
    listDesignNotes(review.designId),
    loadLibrary(),
    listDesignVersions(review.designId),
  ]);
  if (!project || !design || !proposed) return { kind: "not_found" };
  const brief = project.brief ? await getBrief(project.brief.id) : null;
  const identity = brief?.identity;
  const colourNames: Record<string, string> = {};
  identity?.palette.forEach((hex, i) => {
    const name = identity.paletteNames?.[i];
    if (name) colourNames[hex.toLowerCase()] = name;
  });
  return {
    kind: "ok",
    data: {
      viewer,
      project: { id: project.id, title: project.title, members: project.members, viewerCapabilities: project.viewerCapabilities, isSeed: project.isSeed },
      design: { id: design.id, title: design.title, category: design.category },
      review,
      evidence,
      proposed,
      base: base ?? null,
      span: reviewedSpan(review.version.id, review.baseVersion?.id ?? null, versions ?? [], design.alternatives),
      baseAsset: design.baseAsset,
      notes: (notes ?? []).filter((n) => n.reviewId === review.id || n.versionId === review.version.id),
      fabrics: library.fabrics,
      assetNames: Object.fromEntries(design.assets.map((a) => [a.id, a.name])),
      colourNames,
    },
  };
}
