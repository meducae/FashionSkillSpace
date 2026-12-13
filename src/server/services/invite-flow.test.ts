/**
 * The API paths behind the project InviteDialog (UX v3 P0): a designer who started a project alone invites an art
 * director, who accepts and can then be asked for a review.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { AppError } from "../errors";
import { readProjectInvitations, readReviewerOptions } from "../read/projects";
import { readUserSearch } from "../read/skills";
import { createWorld, type World } from "../test/world";
import { requestReview } from "./collab";
import { inviteToProject, respondToInvitation } from "./projects";

let w: World;
let projectId: string;
beforeEach(async () => {
  w = await createWorld();
  w.person("u-des", "designer");
  w.person("u-ad", "art_director");
  w.person("u-tex", "textile_specialist");
  projectId = w.project("u-des");
});
afterEach(() => w.cleanup());

const code = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return (e as AppError).code;
  }
  return "ok";
};

describe("invite → accept → request review", () => {
  it("finds people by name or handle for the invite search", () => {
    expect(readUserSearch(w.ctx, { id: "u-des" }, { q: "ad" }).map((u) => u.id)).toContain("u-ad");
    expect(readUserSearch(w.ctx, null, { q: "ad" })).toEqual([]);
  });

  it("runs the whole path a self-started project needs", async () => {
    expect(readReviewerOptions(w.ctx, { id: "u-des" }, projectId)).toEqual([]);

    const sent = inviteToProject(w.ctx, { id: "u-des" }, projectId, { userId: "u-ad", roles: ["art_director"], message: "Would you review the first look?" });
    expect(sent).toMatchObject({ status: "pending", roles: ["art_director"], invitee: { id: "u-ad" } });
    expect(readProjectInvitations(w.ctx, { id: "u-des" }, projectId)?.map((i) => [i.invitee.id, i.status])).toEqual([["u-ad", "pending"]]);
    // Pending: not a reviewer yet, and a second invitation is refused.
    expect(readReviewerOptions(w.ctx, { id: "u-des" }, projectId)).toEqual([]);
    expect(code(() => inviteToProject(w.ctx, { id: "u-des" }, projectId, { userId: "u-ad", roles: ["art_director"], message: "" }))).toBe("member_exists");

    // Withdraw, then invite again.
    expect(code(() => respondToInvitation(w.ctx, { id: "u-ad" }, sent.id, "withdrawn"))).toBe("not_found");
    expect(respondToInvitation(w.ctx, { id: "u-des" }, sent.id, "withdrawn").status).toBe("withdrawn");
    w.advance();
    const again = inviteToProject(w.ctx, { id: "u-des" }, projectId, { userId: "u-ad", roles: ["art_director"], message: "" });

    // Accept: now a member who can approve, offered as a reviewer, and the request goes through.
    expect(respondToInvitation(w.ctx, { id: "u-ad" }, again.id, "accepted").status).toBe("accepted");
    expect(readReviewerOptions(w.ctx, { id: "u-des" }, projectId)?.map((o) => [o.via, o.user.id, o.roles])).toEqual([["member", "u-ad", ["art_director"]]]);
    expect(code(() => inviteToProject(w.ctx, { id: "u-des" }, projectId, { userId: "u-ad", roles: ["art_director"], message: "" }))).toBe("member_exists");
    const { designId, v1 } = await w.design(projectId, "u-des");
    const review = requestReview(w.ctx, { id: "u-des" }, { designId, versionId: v1, baseVersionId: null, title: "First look", message: "", reviewerIds: ["u-ad"] });
    expect(review.status).toBe("open");
  });

  it("only people who manage the team invite, and reserved roles stay reserved", () => {
    w.member(projectId, "u-tex", ["textile_specialist"]);
    expect(code(() => inviteToProject(w.ctx, { id: "u-tex" }, projectId, { userId: "u-ad", roles: ["art_director"], message: "" }))).toBe("forbidden");
    expect(readProjectInvitations(w.ctx, { id: "u-tex" }, projectId)).toEqual([]);
    expect(code(() => inviteToProject(w.ctx, { id: "u-des" }, projectId, { userId: "u-ad", roles: ["brand_rep"], message: "" }))).toBe("role_restricted");
    expect(code(() => inviteToProject(w.ctx, { id: "u-des" }, projectId, { userId: "u-nobody", roles: ["art_director"], message: "" }))).toBe("not_found");
  });
});
