/**
 * Server queries for React Server Components (and route handlers). OWNER: atelier-platform.
 * Every function reads the signed-in viewer itself and returns only what that viewer may see:
 * `null` means "not found or not visible" (render notFound()), never "forbidden" — there is no existence oracle.
 *
 *   import { getProjectDetail } from "@/server/queries";
 *
 * All shapes are contract DTOs from src/contracts/domain.ts unless a type is exported here.
 */
import "server-only";
import { getLocale } from "next-intl/server";
import type { AssetKind } from "@/contracts/asset";
import type { Locale, ReviewStatus, BriefStatus, InvitationDTO } from "@/contracts/domain";
import type { ProjectRole } from "@/contracts/roles";
import type { SkillBand, SkillId } from "@/contracts/skills";
import { getViewer } from "../auth/viewer";
import { getContext } from "../context";
import { demoLoginEnabled } from "../env";
import * as briefsRead from "../read/briefs";
import * as designsRead from "../read/designs";
import * as projectsRead from "../read/projects";
import * as skillsRead from "../read/skills";
import { demoPersonas } from "../services/auth";

export { getViewer };
export type { DesignDetail, LibraryAssetDTO } from "../read/designs";
export type { AttentionDTO, ProjectCredit } from "../read/projects";
export type { BrandListItem } from "../read/briefs";
export type { DraftDTO } from "../services/versions";

const ctxAndActor = async () => ({ ctx: getContext(), actor: await getViewer() });

/* People & access ---------------------------------------------------- */

export async function isDemoLoginEnabled() {
  return demoLoginEnabled();
}
export async function listDemoPersonas() {
  const locale = (await getLocale()) as Locale;
  return demoPersonas(getContext(), locale);
}
export async function searchUsers(opts: { q?: string; role?: ProjectRole; limit?: number } = {}) {
  const { ctx, actor } = await ctxAndActor();
  return skillsRead.readUserSearch(ctx, actor, opts);
}
export async function getUserByHandle(handle: string) {
  return skillsRead.readUserByHandle(getContext(), handle);
}

/* Projects ------------------------------------------------------------ */

export async function getProjectDetail(projectId: string) {
  const { ctx, actor } = await ctxAndActor();
  return projectsRead.readProjectDetail(ctx, actor, projectId);
}
export async function listMyProjects() {
  const { ctx, actor } = await ctxAndActor();
  return projectsRead.readMyProjects(ctx, actor);
}
export async function listVisibleProjects(opts: { limit?: number; publicOnly?: boolean } = {}) {
  const { ctx, actor } = await ctxAndActor();
  return projectsRead.readVisibleProjects(ctx, actor, opts);
}
export async function listProjectDesigns(projectId: string) {
  const { ctx, actor } = await ctxAndActor();
  return designsRead.readProjectDesigns(ctx, actor, projectId);
}
export async function listProjectActivity(projectId: string, limit = 50) {
  const { ctx, actor } = await ctxAndActor();
  return projectsRead.readProjectActivity(ctx, actor, projectId, limit);
}
export async function listProjectCredits(projectId: string) {
  const { ctx, actor } = await ctxAndActor();
  return projectsRead.readProjectCredits(ctx, actor, projectId);
}
export async function listProjectReviews(projectId: string, opts: { status?: ReviewStatus[] } = {}) {
  const { ctx, actor } = await ctxAndActor();
  return designsRead.readProjectReviews(ctx, actor, projectId, opts);
}
/** The line board (D-013): every piece's line head with its state. */
export async function listProjectLineHeads(projectId: string) {
  const { ctx, actor } = await ctxAndActor();
  return designsRead.readLineHeads(ctx, actor, projectId);
}
export async function listProjectAssets(projectId: string) {
  const { ctx, actor } = await ctxAndActor();
  return designsRead.readProjectAssets(ctx, actor, projectId);
}
export async function listProjectInvitations(projectId: string) {
  const { ctx, actor } = await ctxAndActor();
  return projectsRead.readProjectInvitations(ctx, actor, projectId);
}

/* Designs, versions, notes, reviews ----------------------------------- */

export async function getDesign(designId: string) {
  const { ctx, actor } = await ctxAndActor();
  return designsRead.readDesign(ctx, actor, designId);
}
export async function listDesignVersions(designId: string) {
  const { ctx, actor } = await ctxAndActor();
  return designsRead.readDesignVersions(ctx, actor, designId);
}
export async function getVersionDetail(versionId: string) {
  const { ctx, actor } = await ctxAndActor();
  return designsRead.readVersion(ctx, actor, versionId);
}
export async function compareVersions(fromVersionId: string, toVersionId: string) {
  const { ctx, actor } = await ctxAndActor();
  return designsRead.readCompare(ctx, actor, fromVersionId, toVersionId);
}
/** The viewer's private working draft for one lane, or null. */
export async function getDraft(designId: string, alternativeId: string) {
  const { ctx, actor } = await ctxAndActor();
  return designsRead.readDraft(ctx, actor, designId, alternativeId);
}
export async function listDesignNotes(designId: string) {
  const { ctx, actor } = await ctxAndActor();
  return designsRead.readDesignNotes(ctx, actor, designId);
}
export async function listDesignReviews(designId: string) {
  const { ctx, actor } = await ctxAndActor();
  return designsRead.readDesignReviews(ctx, actor, designId);
}
/** A sign-off and the evidence its approval recorded (for whom, which skills, which weight). */
export async function getReview(reviewId: string) {
  const { ctx, actor } = await ctxAndActor();
  return designsRead.readReview(ctx, actor, reviewId);
}
export async function listLibraryAssets(kind?: AssetKind) {
  return designsRead.readLibraryAssets(getContext(), kind);
}

/* Briefs & houses ------------------------------------------------------ */

export async function listBriefs(opts: { status?: BriefStatus[]; brandIds?: string[]; role?: ProjectRole; limit?: number } = {}) {
  const { ctx, actor } = await ctxAndActor();
  return briefsRead.readBriefs(ctx, actor, opts);
}
export async function getBrief(briefId: string) {
  const { ctx, actor } = await ctxAndActor();
  return briefsRead.readBrief(ctx, actor, briefId);
}
export async function listBriefTeams(briefId: string) {
  const { ctx, actor } = await ctxAndActor();
  return briefsRead.readBriefTeams(ctx, actor, briefId);
}
/** Houses see every submission; a team sees only its own. */
export async function listSubmissions(briefId: string) {
  const { ctx, actor } = await ctxAndActor();
  return briefsRead.readSubmissions(ctx, actor, briefId);
}
export async function listShortlist(briefId: string) {
  const { ctx, actor } = await ctxAndActor();
  return briefsRead.readShortlist(ctx, actor, briefId);
}
export async function listBrands() {
  return briefsRead.readBrands(getContext());
}
export async function getBrandBySlug(slug: string) {
  return briefsRead.readBrandBySlug(getContext(), slug);
}
export async function listMyHouseBriefs() {
  const { ctx, actor } = await ctxAndActor();
  return briefsRead.readMyHouseBriefs(ctx, actor);
}

/* Proof of Skill ------------------------------------------------------- */

export async function getFolio(handle: string) {
  const { ctx, actor } = await ctxAndActor();
  return skillsRead.readFolio(ctx, actor, handle);
}
export async function getEvidence(evidenceId: string) {
  const { ctx, actor } = await ctxAndActor();
  return skillsRead.readEvidence(ctx, actor, evidenceId);
}
/** Visible (or redacted) evidence per person — grounding for AI talent matching. */
export async function listEvidenceForUsers(userIds: string[]) {
  const { ctx, actor } = await ctxAndActor();
  return skillsRead.readUserEvidence(ctx, actor, userIds);
}
export async function listTalent(q: { role?: ProjectRole; skill?: SkillId; minBand?: SkillBand; q?: string; limit?: number } = {}) {
  const { ctx, actor } = await ctxAndActor();
  return skillsRead.readTalent(ctx, actor, q);
}
export async function listPublicPieces(opts: { category?: string; brandId?: string; userId?: string; limit?: number } = {}) {
  return skillsRead.readPublicPieces(getContext(), opts);
}

/* Studio --------------------------------------------------------------- */

export async function listMyReviews(opts: { as: "reviewer" | "requester"; status?: ReviewStatus[] }) {
  const { ctx, actor } = await ctxAndActor();
  return projectsRead.readMyReviews(ctx, actor, opts);
}
/** Open feedback on my work: request_changes sign-offs on versions I authored or am credited on + open reviewer and fit notes on my pieces. */
export async function listMyOpenFeedback(limit = 20) {
  const { ctx, actor } = await ctxAndActor();
  const a = projectsRead.readAttention(ctx, actor, limit);
  return { reviews: a.changesRequested, notes: [...a.openNotes, ...a.openFitNotes].sort((x, y) => (x.createdAt < y.createdAt ? 1 : -1)) };
}
/** Studio "Needs your attention": changes requested on my work, my sign-off queue, open notes / fit notes on my pieces, invitations. */
export async function getAttention(limit = 20) {
  const { ctx, actor } = await ctxAndActor();
  return projectsRead.readAttention(ctx, actor, limit);
}
export async function listMyInvitations(status?: InvitationDTO["status"]) {
  const { ctx, actor } = await ctxAndActor();
  return projectsRead.readMyInvitations(ctx, actor, status);
}
