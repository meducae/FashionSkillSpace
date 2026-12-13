/**
 * Pure data logic of the project InviteDialog (no React, unit-tested). OWNER: atelier-platform.
 * The server stays the authority (POST /api/projects/:id/invitations answers member_exists / role_restricted);
 * this only lets the dialog say so before anyone presses Send.
 */
import type { InvitationDTO, ProjectMemberDTO } from "@/contracts/domain";
import { ROLE_CAPABILITIES, type ProjectRole } from "@/contracts/roles";

/**
 * Roles people are invited into, in the order a designer usually needs them. brand_rep is absent on purpose: a
 * brief's house reviews brief projects without joining them (GET /api/projects/:id/reviewers).
 */
export const INVITE_ROLES = [
  "art_director",
  "textile_specialist",
  "model",
  "stylist",
  "3d_artist",
  "photographer",
  "designer",
  "mentor",
] as const satisfies readonly ProjectRole[];
export type InviteRole = (typeof INVITE_ROLES)[number];

export const MIN_QUERY = 2;
export const SEARCH_DELAY_MS = 250;
export const MESSAGE_MAX = 600;

/** The trimmed query when it is long enough to search, else null. */
export function searchableQuery(query: string): string | null {
  const q = query.trim();
  return q.length >= MIN_QUERY ? q : null;
}

export function initialRole(role: ProjectRole | undefined): InviteRole {
  return (INVITE_ROLES as readonly ProjectRole[]).includes(role as ProjectRole) ? (role as InviteRole) : "art_director";
}

/** Whether people in this role can approve work, which is what the review flow is waiting for. */
export function roleApproves(role: ProjectRole): boolean {
  return ROLE_CAPABILITIES[role].includes("review.decide");
}

export type PersonStatus = "you" | "member" | "invited" | "available";

export interface TeamSnapshot {
  viewerId: string | null;
  memberIds: ReadonlySet<string>;
  invitedIds: ReadonlySet<string>;
}

export function teamSnapshot(viewerId: string | null, members: ProjectMemberDTO[], invitations: InvitationDTO[]): TeamSnapshot {
  return {
    viewerId,
    memberIds: new Set(members.map((m) => m.user.id)),
    invitedIds: new Set(pendingInvitations(invitations).map((i) => i.invitee.id)),
  };
}

export function personStatus(userId: string, team: TeamSnapshot): PersonStatus {
  if (userId === team.viewerId) return "you";
  if (team.memberIds.has(userId)) return "member";
  if (team.invitedIds.has(userId)) return "invited";
  return "available";
}

/** Pending project invitations, newest first. */
export function pendingInvitations(list: InvitationDTO[]): InvitationDTO[] {
  return list
    .filter((i) => i.status === "pending" && i.kind === "project")
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0));
}

/** API error codes an invitation can answer that have their own sentence in messages/<locale>/errors.json. */
const KNOWN_CODES = new Set([
  "member_exists",
  "role_restricted",
  "rate_limited",
  "forbidden",
  "not_found",
  "invitation_closed",
  "unauthenticated",
  "invalid_input",
]);

export type ErrorMessageKey = { ns: "errors"; key: string } | { ns: "invite"; key: "errors.network" | "errors.generic" | "errors.withdraw" };

/** Which sentence explains a failed invite or withdraw: the server's code when we have words for it. */
export function inviteErrorKey(error: unknown, action: "send" | "withdraw" = "send"): ErrorMessageKey {
  const e = error as { status?: unknown; code?: unknown } | null;
  if (e && (e.status === 0 || e.code === "network")) return { ns: "invite", key: "errors.network" };
  if (e && typeof e.code === "string" && KNOWN_CODES.has(e.code)) return { ns: "errors", key: e.code };
  return { ns: "invite", key: action === "send" ? "errors.generic" : "errors.withdraw" };
}
