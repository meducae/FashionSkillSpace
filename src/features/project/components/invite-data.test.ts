import { describe, expect, it } from "vitest";
import type { InvitationDTO, ProjectMemberDTO, UserSummary } from "@/contracts/domain";
import {
  INVITE_ROLES,
  initialRole,
  inviteErrorKey,
  pendingInvitations,
  personStatus,
  roleApproves,
  searchableQuery,
  teamSnapshot,
} from "./invite-data";

const user = (id: string): UserSummary => ({ id, handle: id, name: id, avatarUrl: null, primaryRole: "designer" }) as UserSummary;
const member = (id: string): ProjectMemberDTO => ({ user: user(id), roles: ["designer"], isOwner: false }) as unknown as ProjectMemberDTO;
const invitation = (id: string, invitee: string, status: InvitationDTO["status"], createdAt: string): InvitationDTO =>
  ({
    id,
    kind: "project",
    project: { id: "p", title: "P" },
    brief: null,
    roles: ["art_director"],
    message: "",
    invitedBy: user("u-me"),
    invitee: user(invitee),
    status,
    createdAt,
    respondedAt: null,
    isSeed: false,
  }) as InvitationDTO;

describe("invite dialog data", () => {
  it("searches from two letters, trimmed", () => {
    expect(searchableQuery(" a ")).toBeNull();
    expect(searchableQuery(" ak ")).toBe("ak");
  });

  it("starts on the art director unless the mount asks for another invitable role", () => {
    expect(initialRole(undefined)).toBe("art_director");
    expect(initialRole("textile_specialist")).toBe("textile_specialist");
    expect(initialRole("brand_rep")).toBe("art_director");
    expect(INVITE_ROLES).not.toContain("brand_rep");
  });

  it("knows which roles can approve work", () => {
    expect(roleApproves("art_director")).toBe(true);
    expect(roleApproves("textile_specialist")).toBe(false);
    expect(roleApproves("model")).toBe(false);
  });

  it("marks you, members and people already invited; withdrawn invitations free the person again", () => {
    const team = teamSnapshot("u-me", [member("u-me"), member("u-tex")], [
      invitation("i1", "u-ad", "pending", "2026-12-13T10:00:00Z"),
      invitation("i2", "u-old", "withdrawn", "2026-12-12T10:00:00Z"),
    ]);
    expect(personStatus("u-me", team)).toBe("you");
    expect(personStatus("u-tex", team)).toBe("member");
    expect(personStatus("u-ad", team)).toBe("invited");
    expect(personStatus("u-old", team)).toBe("available");
    expect(personStatus("u-new", team)).toBe("available");
  });

  it("lists pending project invitations newest first", () => {
    const list = pendingInvitations([
      invitation("a", "u-1", "pending", "2026-12-12T10:00:00Z"),
      invitation("b", "u-2", "accepted", "2026-12-13T09:00:00Z"),
      invitation("c", "u-3", "pending", "2026-12-13T10:00:00Z"),
    ]);
    expect(list.map((i) => i.id)).toEqual(["c", "a"]);
  });

  it("explains failures with the server's code when there are words for it", () => {
    expect(inviteErrorKey({ status: 409, code: "member_exists" })).toEqual({ ns: "errors", key: "member_exists" });
    expect(inviteErrorKey({ status: 422, code: "role_restricted" })).toEqual({ ns: "errors", key: "role_restricted" });
    expect(inviteErrorKey({ status: 0, code: "network" })).toEqual({ ns: "invite", key: "errors.network" });
    expect(inviteErrorKey({ status: 500, code: "internal" })).toEqual({ ns: "invite", key: "errors.generic" });
    expect(inviteErrorKey(new Error("boom"), "withdraw")).toEqual({ ns: "invite", key: "errors.withdraw" });
  });
});
