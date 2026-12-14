/** Server loader for the project page (authorised by the platform's queries). Null = 404. */
import "server-only";
import type { VersionSummary } from "@/contracts/domain";
import { loadCatalog } from "@/server/library";
import {
  getBrief,
  getDesign,
  getViewer,
  listDesignVersions,
  listEvidenceForUsers,
  listLibraryAssets,
  listProjectActivity,
  listProjectCredits,
  listProjectDesigns,
  listProjectLineHeads,
  listProjectReviews,
} from "@/server/queries";
import { DEV_FIXTURE_ID } from "@/features/workspace/dev/fixture";
import { libraryItemOf } from "@/features/workspace/server/library";
import type { ProjectPageData } from "../data/types";
import { devProjectPage } from "../dev/fixture";
import { mastheadFromCredits } from "../logic/masthead";
import { projectFor } from "./visibility";
import { dominantPalette } from "../logic/palette";
import { getMessages } from "next-intl/server";
import { partNamesFor } from "@/features/workspace/data/part-name";

export async function loadProjectPage(args: { projectId: string; as?: string | null; newPiece?: string | null }): Promise<ProjectPageData | null> {
  if (process.env.NODE_ENV !== "production" && args.projectId === DEV_FIXTURE_ID) {
    return devProjectPage(args.as ?? null, args.newPiece ?? null);
  }

  const [viewer, project] = await Promise.all([getViewer(), projectFor(args.projectId)]);
  if (!project) return null;

  const [designs, lineHeads, reviews, activity, credits, brief, garments] = await Promise.all([
    listProjectDesigns(project.id),
    listProjectLineHeads(project.id),
    listProjectReviews(project.id),
    listProjectActivity(project.id, 30),
    listProjectCredits(project.id),
    project.brief ? getBrief(project.brief.id) : Promise.resolve(null),
    project.viewerCapabilities.includes("design.create") ? listLibraryAssets("garment") : Promise.resolve([]),
  ]);

  // Palette strips need each piece's parts (manifest) and the fabric colours of the library.
  const catalog = loadCatalog();
  const messages = await getMessages();
  const fabricColour = (id: string) => catalog?.materials.find((m) => m.id === id)?.defaults.color ?? null;
  const heads = new Map((lineHeads ?? []).map((v) => [v.designId, v]));
  const details = await Promise.all((designs ?? []).map((d) => getDesign(d.id)));
  const versionLists = await Promise.all((designs ?? []).map((d) => listDesignVersions(d.id)));
  const pieces = (designs ?? []).map((design, i) => {
    const head = heads.get(design.id);
    const parts = details[i]?.baseAsset.manifest.parts ?? [];
    const partNames = partNamesFor(messages, !!head?.state.garment); // a created garment speaks the builder's words
    return { design, palette: head ? dominantPalette(head.state, parts, fabricColour, { partNames }) : [] };
  });

  // Mentor verifications recorded in this project (the Folio shows them too; here they are the project's record).
  const memberIds = project.members.map((m) => m.user.id);
  // Optional section: a failing evidence lookup must not take the whole project page down.
  const byUser = memberIds.length
    ? await listEvidenceForUsers(memberIds).catch((err: unknown) => {
        console.error("[project] mentor evidence unavailable", err);
        return null;
      })
    : null;
  const evidence = byUser ? [...byUser.values()].flat() : [];
  const mentorEvidence = evidence.filter((e) => e.kind === "mentor_verification" && e.project?.id === project.id && !e.redacted);

  return {
    viewer,
    project,
    brief: brief ?? null,
    pieces,
    versions: versionLists.flatMap((l): VersionSummary[] => l ?? []),
    masthead: mastheadFromCredits(credits ?? [], project.members),
    reviews: reviews ?? [],
    activity: activity ?? [],
    mentorEvidence,
    garments: (garments ?? []).map(libraryItemOf),
    newPiece: args.newPiece ?? null,
  };
}
