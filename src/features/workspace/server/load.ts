/**
 * Server loader for the atelier page. Server truth only, authorised by the platform's queries (each reads the
 * signed-in viewer itself). Returns null when the piece does not exist or the viewer may not see it — the page
 * answers 404, so private projects never reveal that they exist.
 */
import "server-only";
import type { VersionDetail } from "@/contracts/domain";
import {
  getBrief,
  getDraft,
  getVersionDetail,
  getViewer,
  listDesignNotes,
  listDesignReviews,
  listDesignVersions,
  listProjectAssets,
} from "@/server/queries";
import type { WorkspaceBootstrap } from "../data/types";
import { DEV_FIXTURE_ID, devFixtureBootstrap } from "../dev/fixture";
import { loadLibrary } from "./library";
import { designFor, projectFor } from "@/features/project/server/visibility";

/** Version states sent with the page: enough for instant browse/compare of recent history. */
const PREFETCH_VERSIONS = 24;

export interface LoadWorkspaceArgs {
  projectId: string;
  designId: string;
  alternativeId: string | null;
  /** Dev fixture only: view through another member's roles. */
  as?: string | null;
}

export type LoadWorkspaceResult = { kind: "ok"; boot: WorkspaceBootstrap } | { kind: "not_found" } | { kind: "signin" };

export async function loadWorkspace(args: LoadWorkspaceArgs): Promise<LoadWorkspaceResult> {
  if (process.env.NODE_ENV !== "production" && args.projectId === DEV_FIXTURE_ID && args.designId === DEV_FIXTURE_ID) {
    return { kind: "ok", boot: devFixtureBootstrap(args.alternativeId, args.as ?? null) };
  }

  const [viewer, design] = await Promise.all([getViewer(), designFor(args.designId)]);
  if (!design || design.projectId !== args.projectId) return viewer ? { kind: "not_found" } : { kind: "signin" };
  if (!viewer) return { kind: "signin" };

  const [project, versions, notes, reviews, library] = await Promise.all([
    projectFor(args.projectId),
    listDesignVersions(args.designId),
    listDesignNotes(args.designId),
    listDesignReviews(args.designId),
    loadLibrary(),
  ]);
  if (!project || !versions) return { kind: "not_found" };

  const line = design.alternatives.find((a) => a.kind === "main") ?? design.alternatives[0];
  const alt = design.alternatives.find((a) => a.id === args.alternativeId) ?? line;
  if (!alt) return { kind: "not_found" };
  const headId = alt.headVersionId ?? alt.forkedFromVersionId ?? null;

  const caps = new Set(project.viewerCapabilities);
  const canDraft = caps.has("design.edit") || caps.has("look.compose") || caps.has("scene.present");
  const [head, draft, brief] = await Promise.all([
    headId ? getVersionDetail(headId) : Promise.resolve(null),
    canDraft && alt.status === "open" ? getDraft(args.designId, alt.id) : Promise.resolve(null),
    project.brief ? getBrief(project.brief.id) : Promise.resolve(null),
  ]);
  const draftBase =
    draft?.baseVersionId && draft.baseVersionId !== head?.id ? await getVersionDetail(draft.baseVersionId) : null;

  const recent = [...versions].sort((a, b) => b.number - a.number).slice(0, PREFETCH_VERSIONS);
  const versionDetails = (await Promise.all(recent.map((v) => (v.id === head?.id ? head : getVersionDetail(v.id))))).filter(
    (d): d is VersionDetail => !!d,
  );

  const { baseAsset: lineAsset, assets, viewerCapabilities: _caps, ...summary } = design;
  void _caps;
  // D-020: each lane can carry its own garment file. The studio's parts list follows the lane head's garment;
  // design.baseAsset is the Line's current garment (platform), and `assets` holds every garment any version uses.
  const laneAssetId = head?.state.base.assetId;
  const baseAsset = (laneAssetId ? assets.find((a) => a.id === laneAssetId && a.kind === "garment") : undefined) ?? lineAsset;
  // FDS (D-023): an unsaved "Edit design" lives in the draft on a newly generated base that no version uses yet.
  // Send that asset too, so a reload shows the draft's own parts.
  const garmentAssets = assets.filter((a) => a.kind === "garment");
  const draftAssetId = draft?.state.base.assetId;
  if (draftAssetId && !garmentAssets.some((a) => a.id === draftAssetId)) {
    const draftAsset = (await listProjectAssets(args.projectId))?.find((a) => a.id === draftAssetId && a.kind === "garment");
    if (draftAsset) garmentAssets.push(draftAsset);
  }
  return {
    kind: "ok",
    boot: {
      viewer,
      project,
      brief: brief ?? null,
      design: { ...summary, baseAsset: { id: baseAsset.id, name: baseAsset.name, kind: baseAsset.kind } },
      baseAsset,
      versions,
      alternativeId: alt.id,
      head: head ?? null,
      draft: draft ? { state: draft.state, baseVersionId: draft.baseVersionId, updatedAt: draft.updatedAt } : null,
      draftBase: draftBase ?? null,
      notes: notes ?? [],
      reviews: reviews ?? [],
      library,
      assetNames: Object.fromEntries(assets.map((a) => [a.id, a.name])),
      garmentAssets,
      versionDetails,
    },
  };
}
