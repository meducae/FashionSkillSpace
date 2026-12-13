/** Regression tests for the independent security review (D-platform-10). */
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { updateProfileInput } from "@/contracts/api";
import { evidence, portfolioItems } from "../db/schema";
import { AppError } from "../errors";
import { createWorld, withParts, type World } from "../test/world";
import { uploadImage } from "./assets";
import { createBriefDraft, decideSubmission, publishBrief, submitToBrief } from "./briefs";
import { createNote, decideReview, requestReview, setNoteResolved } from "./collab";
import { publishPortfolioItem } from "./portfolio";
import { createProject, inviteToProject, respondToInvitation, updateMemberRoles, updateProject } from "./projects";
import { loadWeights } from "./evidence";
import { SCORING } from "./scoring";
import { attachPreviews, createVersion } from "./versions";

const PNG = Buffer.from(
  "89504e470d0a1a0a0000000d4948445200000040000000200806000000a0b5e3f40000000d49444154789c636001000000ffff03000006000557bfabd40000000049454e44ae426082",
  "hex",
);
const codeOf = (fn: () => unknown) => {
  try {
    fn();
  } catch (err) {
    return (err as AppError).code;
  }
  return "no error";
};
const asyncCodeOf = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (err) {
    return (err as AppError).code;
  }
  return "no error";
};

describe("security hardening", () => {
  let w: World;
  beforeEach(async () => {
    w = await createWorld();
    for (const [id, role] of [
      ["u-des", "designer"],
      ["u-friend", "art_director"],
      ["u-house-ad", "art_director"],
      ["u-rep", "brand_rep"],
      ["u-model", "model"],
      ["u-late", "art_director"],
    ] as const)
      w.person(id, role);
    w.house("h", ["u-house-ad", "u-rep"]);
  });
  afterEach(() => w.cleanup());

  async function approvedPiece(projectId: string, reviewer: string) {
    const { designId, mainId, v1 } = await w.design(projectId, "u-des");
    const v2 = await createVersion(w.ctx, { id: "u-des" }, {
      designId,
      alternativeId: mainId,
      parentVersionId: v1,
      state: withParts(w.initialState(), { "p0-shell": { color: "#225588" } }),
      note: "Colour",
      origin: "manual",
    });
    const r = requestReview(w.ctx, { id: "u-des" }, { designId, versionId: v2.id, baseVersionId: null, title: "x", message: "", reviewerIds: [reviewer] });
    return { designId, mainId, v2, review: r };
  }

  it("a throwaway 'friend' verifier without standing counts 0.15; an established one keeps the tier", async () => {
    const p = w.project("u-des");
    w.member(p, "u-friend", ["art_director"]);
    const { review } = await approvedPiece(p, "u-friend");
    decideReview(w.ctx, { id: "u-friend" }, review.id, { decision: "approve", criteriaScores: [], summary: "ok" });
    const ev = w.db.select().from(evidence).where(eq(evidence.userId, "u-des")).get()!;
    expect(ev.credibility).toBe(SCORING.credibility.unestablished);
    const p2 = w.project("u-des");
    w.member(p2, "u-house-ad", ["art_director"]); // member of a verified house → established
    const second = await approvedPiece(p2, "u-house-ad");
    decideReview(w.ctx, { id: "u-house-ad" }, second.review.id, { decision: "approve", criteriaScores: [], summary: "ok" });
    const established = w.db.select().from(evidence).where(eq(evidence.reviewId, second.review.id)).all().find((e) => e.userId === "u-des")!;
    expect(established.credibility).toBe(SCORING.credibility.teamArtDirector);
  });

  it("brand_rep / mentor roles are reserved for house / school members", () => {
    expect(codeOf(() => createProject(w.ctx, { id: "u-des" }, { title: "x", description: "", visibility: "private", briefId: null, myRoles: ["designer", "brand_rep"] }))).toBe("role_restricted");
    const p = w.project("u-des");
    expect(codeOf(() => inviteToProject(w.ctx, { id: "u-des" }, p, { userId: "u-friend", roles: ["mentor"], message: "" }))).toBe("role_restricted");
    w.member(p, "u-rep", ["designer"]);
    expect(codeOf(() => updateMemberRoles(w.ctx, { id: "u-des" }, p, "u-rep", ["brand_rep"]))).toBe("no error");
  });

  it("role changes are the owner's call; invitations expire with the inviter's rights", () => {
    const p = w.project("u-des");
    w.member(p, "u-friend", ["art_director"]);
    w.member(p, "u-model", ["model"]);
    expect(codeOf(() => updateMemberRoles(w.ctx, { id: "u-friend" }, p, "u-model", ["art_director"]))).toBe("forbidden");
    const inv = inviteToProject(w.ctx, { id: "u-friend" }, p, { userId: "u-late", roles: ["art_director"], message: "" });
    updateMemberRoles(w.ctx, { id: "u-des" }, p, "u-friend", ["designer"]); // the inviter loses member.manage
    expect(codeOf(() => respondToInvitation(w.ctx, { id: "u-late" }, inv.id, "accepted"))).toBe("invitation_closed");
  });

  it("fit notes count only when someone else resolved them", async () => {
    const p = w.project("u-des");
    w.member(p, "u-model", ["model"]);
    w.member(p, "u-house-ad", ["art_director"]);
    const { designId, mainId, v1 } = await w.design(p, "u-des");
    const own = createNote(w.ctx, { id: "u-model" }, { designId, kind: "fit", body: "self", anchor: null, versionId: v1, parentId: null });
    setNoteResolved(w.ctx, { id: "u-model" }, own.id, true); // the author may close it, but it proves nothing
    w.advance();
    const v2 = await createVersion(w.ctx, { id: "u-des" }, {
      designId,
      alternativeId: mainId,
      parentVersionId: v1,
      state: withParts(w.initialState(), { "p0-shell": { color: "#334455" } }),
      note: "x",
      origin: "manual",
    });
    const r = requestReview(w.ctx, { id: "u-des" }, { designId, versionId: v2.id, baseVersionId: null, title: "x", message: "", reviewerIds: ["u-house-ad"] });
    decideReview(w.ctx, { id: "u-house-ad" }, r.id, { decision: "approve", criteriaScores: [], summary: "ok" });
    expect(w.db.select().from(evidence).where(eq(evidence.userId, "u-model")).all()).toEqual([]);
  });

  it("one open sign-off per version; re-approval never double counts", async () => {
    const p = w.project("u-des");
    w.member(p, "u-house-ad", ["art_director"]);
    w.member(p, "u-friend", ["art_director"]);
    const { designId, v2, review } = await approvedPiece(p, "u-house-ad");
    expect(codeOf(() => requestReview(w.ctx, { id: "u-des" }, { designId, versionId: v2.id, baseVersionId: null, title: "y", message: "", reviewerIds: ["u-friend"] }))).toBe("review_exists");
    decideReview(w.ctx, { id: "u-house-ad" }, review.id, { decision: "approve", criteriaScores: [], summary: "ok" });
    const again = requestReview(w.ctx, { id: "u-des" }, { designId, versionId: v2.id, baseVersionId: null, title: "again", message: "", reviewerIds: ["u-friend"] });
    decideReview(w.ctx, { id: "u-friend" }, again.id, { decision: "approve", criteriaScores: [], summary: "ok" });
    const keys = w.db.select().from(evidence).where(eq(evidence.userId, "u-des")).all().map((e) => e.sourceKey);
    expect(new Set(keys).size).toBe(1); // both approvals share one source: scoring keeps the strongest
  });

  it("selection evidence only for real contributors; no deciding on your own work", async () => {
    const { briefId } = createBriefDraft(w.ctx, { id: "u-rep" }, { brandId: "h", title: "B", summary: "S", submissionDeadline: "2027-05-01T00:00:00.000Z" });
    publishBrief(w.ctx, { id: "u-rep" }, briefId, {
      aiPlanRunId: null,
      plan: {
        title: "P",
        summary: "",
        roles: [{ role: "designer", count: 1, responsibility: "", why: "" }],
        milestones: [{ key: "m", title: "M", dueInDays: 5, deliverables: [] }],
        tasks: [{ key: "t", title: "T", description: "", role: "designer", milestoneKey: "m", dependsOn: [] }],
        evaluationCriteria: [{ key: "c", name: "C", description: "", weight: 100 }],
        deliverables: [],
        risks: [],
        questionsForBrand: [],
      },
    });
    expect(
      codeOf(() =>
        publishBrief(w.ctx, { id: "u-rep" }, briefId, { aiPlanRunId: "run-made-up", plan: {} as never }),
      ),
    ).toBe("brief_not_editable");
    const p = w.project("u-des", { briefId, visibility: "brief" });
    w.member(p, "u-late", ["art_director"]); // a passenger: no work in the submission
    const { designId, mainId, v1 } = await w.design(p, "u-des");
    const v2 = await createVersion(w.ctx, { id: "u-des" }, {
      designId,
      alternativeId: mainId,
      parentVersionId: v1,
      state: withParts(w.initialState(), { "p0-shell": { color: "#550000" } }),
      note: "x",
      origin: "manual",
    });
    const sub = submitToBrief(w.ctx, { id: "u-des" }, briefId, { projectId: p, statement: "", versionIds: [v2.id] });
    decideSubmission(w.ctx, { id: "u-rep" }, sub.id, { status: "shortlisted", feedback: "" });
    const selection = w.db.select().from(evidence).where(eq(evidence.kind, "brief_selection")).all();
    expect(selection.map((e) => e.userId)).toEqual(["u-des"]);
  });

  it("a house never verifies its own people: no selection evidence, no self-confirmed critique", async () => {
    const { briefId } = createBriefDraft(w.ctx, { id: "u-rep" }, { brandId: "h", title: "B2", summary: "S", submissionDeadline: "2027-05-01T00:00:00.000Z" });
    publishBrief(w.ctx, { id: "u-rep" }, briefId, {
      aiPlanRunId: null,
      plan: {
        title: "P",
        summary: "",
        roles: [{ role: "designer", count: 1, responsibility: "", why: "" }],
        milestones: [{ key: "m", title: "M", dueInDays: 5, deliverables: [] }],
        tasks: [{ key: "t", title: "T", description: "", role: "designer", milestoneKey: "m", dependsOn: [] }],
        evaluationCriteria: [{ key: "c", name: "C", description: "", weight: 100 }],
        deliverables: [],
        risks: [],
        questionsForBrand: [],
      },
    });
    const p = w.project("u-des", { briefId, visibility: "brief" });
    w.member(p, "u-house-ad", ["art_director"]); // the house's own AD on the team
    const { designId, mainId, v1 } = await w.design(p, "u-des");
    const v2 = await createVersion(w.ctx, { id: "u-des" }, {
      designId,
      alternativeId: mainId,
      parentVersionId: v1,
      state: withParts(w.initialState(), { "p0-shell": { color: "#665544" } }),
      note: "x",
      origin: "manual",
    });
    const r = requestReview(w.ctx, { id: "u-des" }, { designId, versionId: v2.id, baseVersionId: null, title: "x", message: "", reviewerIds: ["u-house-ad"] });
    decideReview(w.ctx, { id: "u-house-ad" }, r.id, { decision: "approve", criteriaScores: [{ criterionId: "c", score: 4, note: "" }], summary: "ok" });
    const sub = submitToBrief(w.ctx, { id: "u-des" }, briefId, { projectId: p, statement: "", versionIds: [v2.id] });
    decideSubmission(w.ctx, { id: "u-rep" }, sub.id, { status: "selected", feedback: "" });
    const all = w.db.select().from(evidence).all();
    // The external designer is verified by the house; the house's own AD earns nothing from its house's decision.
    expect(all.filter((e) => e.kind === "brief_selection").map((e) => e.userId)).toEqual(["u-des"]);
    // Her critique is not "confirmed" by her own house selecting the work.
    const critique = all.find((e) => e.kind === "review_given" && e.userId === "u-house-ad")!;
    const weight = loadWeights(w.db, [critique], w.ctx.now()).get(critique.id)!;
    expect(weight).toBeLessThan(0.15);
  });

  it("previews are append-only; a private project withdraws its Folio pieces", async () => {
    const p = w.project("u-des", { visibility: "public" });
    const { designId, mainId, v1 } = await w.design(p, "u-des");
    const v2 = await createVersion(w.ctx, { id: "u-des" }, {
      designId,
      alternativeId: mainId,
      parentVersionId: v1,
      state: withParts(w.initialState(), { "p0-shell": { color: "#aa0000" } }),
      note: "x",
      origin: "manual",
    });
    const img = await uploadImage(w.ctx, { id: "u-des" }, p, PNG);
    attachPreviews(w.ctx, { id: "u-des" }, v2.id, [{ view: "front", hash: img.hash, width: img.width, height: img.height }]);
    expect(codeOf(() => attachPreviews(w.ctx, { id: "u-des" }, v2.id, [{ view: "front", hash: img.hash, width: 64, height: 32 }]))).toBe("preview_exists");
    expect(() => w.db.$client.prepare("UPDATE version_previews SET width = 1").run()).toThrow(/immutable/);
    publishPortfolioItem(w.ctx, { id: "u-des" }, { versionId: v2.id, title: "Piece", statement: "" });
    updateProject(w.ctx, { id: "u-des" }, p, { visibility: "private" });
    expect(w.db.select().from(portfolioItems).all()).toEqual([]);
    expect(await asyncCodeOf(Promise.resolve().then(() => publishPortfolioItem(w.ctx, { id: "u-des" }, { versionId: v2.id, title: "x", statement: "" })))).toBe(
      "portfolio_project_private",
    );
  });

  it("profile links must be http(s)", () => {
    expect(updateProfileInput.safeParse({ links: [{ label: "x", url: "javascript:alert(1)" }] }).success).toBe(false);
    expect(updateProfileInput.safeParse({ links: [{ label: "x", url: "data:text/html,hi" }] }).success).toBe(false);
    expect(updateProfileInput.safeParse({ links: [{ label: "x", url: "https://example.com/me" }] }).success).toBe(true);
  });
});
