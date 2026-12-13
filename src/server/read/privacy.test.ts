/**
 * Private work stays private through every read surface; outsiders get the same "not found" as for
 * nonexistent ids; Folio evidence from invisible projects is redacted but still counts.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { canReadBlob, loadSubject } from "../authz";
import { uploadImage } from "../services/assets";
import { createBriefDraft } from "../services/briefs";
import { createNote, decideReview, requestReview } from "../services/collab";
import { publishPortfolioItem } from "../services/portfolio";
import { createVersion } from "../services/versions";
import { createWorld, withParts, type World } from "../test/world";
import { readBriefs, readBriefTeams } from "./briefs";
import { readDesign, readDesignNotes, readDesignReviews, readDesignVersions, readReview, readVersion } from "./designs";
import { readMyProjects, readProjectActivity, readProjectCredits, readProjectDetail, readVisibleProjects } from "./projects";
import { readFolio, readPublicPieces, readTalent } from "./skills";

const PNG = Buffer.from(
  "89504e470d0a1a0a0000000d4948445200000040000000200806000000a0b5e3f40000000d49444154789c636001000000ffff03000006000557bfabd40000000049454e44ae426082",
  "hex",
);

describe("privacy", () => {
  let w: World;
  let priv: string;
  let pub: string;
  let ids: { designId: string; v2: string; reviewId: string; noteId: string; imageHash: string };
  beforeEach(async () => {
    w = await createWorld();
    w.person("u-des", "designer");
    w.person("u-ad", "art_director");
    w.person("u-out", "stylist");
    w.person("u-rep", "brand_rep");
    w.house("h", ["u-rep"]);
    priv = w.project("u-des", { id: "p-private" });
    w.member(priv, "u-ad", ["art_director"]);
    pub = w.project("u-des", { id: "p-public", visibility: "public" });
    w.member(pub, "u-ad", ["art_director"]);
    const { designId, mainId, v1 } = await w.design(priv, "u-des", "Secret coat");
    const v2 = await createVersion(w.ctx, { id: "u-des" }, {
      designId,
      alternativeId: mainId,
      parentVersionId: v1,
      state: withParts(w.initialState(), { "p0-shell": { color: "#334455" } }),
      note: "Unreleased colour",
      origin: "manual",
      credits: [{ userId: "u-des", role: "designer", contribution: "Unreleased capsule colour" }],
    });
    const note = createNote(w.ctx, { id: "u-ad" }, { designId, kind: "note", body: "Confidential", anchor: null, versionId: v2.id, parentId: null });
    const review = requestReview(w.ctx, { id: "u-des" }, { designId, versionId: v2.id, baseVersionId: null, title: "Sign-off", message: "", reviewerIds: ["u-ad"] });
    decideReview(w.ctx, { id: "u-ad" }, review.id, { decision: "approve", criteriaScores: [], summary: "Unreleased capsule: approve the colour" });
    const image = await uploadImage(w.ctx, { id: "u-des" }, priv, PNG);
    ids = { designId, v2: v2.id, reviewId: review.id, noteId: note.id, imageHash: image.hash };
  });
  afterEach(() => w.cleanup());

  it("outsiders and anonymous viewers see nothing of a private project — exactly like a ghost id", () => {
    for (const actor of [null, { id: "u-out" }, { id: "u-rep" }]) {
      const label = actor?.id ?? "anonymous";
      expect(readProjectDetail(w.ctx, actor, priv), label).toBeNull();
      expect(readProjectDetail(w.ctx, actor, "p-ghost"), label).toBeNull();
      expect(readDesign(w.ctx, actor, ids.designId), label).toBeNull();
      expect(readDesignVersions(w.ctx, actor, ids.designId), label).toBeNull();
      expect(readVersion(w.ctx, actor, ids.v2), label).toBeNull();
      expect(readDesignNotes(w.ctx, actor, ids.designId), label).toBeNull();
      expect(readDesignReviews(w.ctx, actor, ids.designId), label).toBeNull();
      expect(readReview(w.ctx, actor, ids.reviewId), label).toBeNull();
      expect(readProjectActivity(w.ctx, actor, priv), label).toBeNull();
      expect(readProjectCredits(w.ctx, actor, priv), label).toBeNull();
      expect(readVisibleProjects(w.ctx, actor).map((p) => p.id), label).not.toContain(priv);
      expect(canReadBlob(w.db, loadSubject(w.db, actor), ids.imageHash), label).toBe(false);
    }
    expect(readMyProjects(w.ctx, { id: "u-out" })).toEqual([]);
    // Members do see it.
    expect(readProjectDetail(w.ctx, { id: "u-ad" }, priv)?.viewerCapabilities).toContain("review.decide");
    expect(canReadBlob(w.db, loadSubject(w.db, { id: "u-ad" }), ids.imageHash)).toBe(true);
    // Public library garments are readable by anyone.
    expect(canReadBlob(w.db, null, w.garment.blobHash)).toBe(true);
  });

  it("Folio evidence from a private project is redacted for outsiders but still counts", () => {
    const outsider = readFolio(w.ctx, { id: "u-out" }, "des")!;
    const item = outsider.evidence.find((e) => e.kind === "approved_version")!;
    expect(item.redacted).toBe(true);
    expect(item.project).toBeNull();
    expect(item.version).toBeNull();
    expect(item.statement).toBe("");
    expect(item.verifier?.id).toBe("u-ad"); // who verified stays visible (proof)
    expect(item.skills).toContain("colour_direction");
    expect(outsider.skills.find((s) => s.skillId === "colour_direction")?.topEvidenceIds).toContain(item.id);
    expect(outsider.credits.map((c) => c.project.id)).not.toContain(priv);
    expect(JSON.stringify(outsider)).not.toMatch(/Secret coat|Unreleased|Confidential/);
    // The owner sees everything.
    const own = readFolio(w.ctx, { id: "u-des" }, "des")!;
    const mine = own.evidence.find((e) => e.id === item.id)!;
    expect(mine.redacted).toBe(false);
    expect(mine.project?.id).toBe(priv);
    // The statement quotes the VERIFIER (their decision summary), never the contributor's own notes.
    expect(mine.statement).toBe("Unreleased capsule: approve the colour");
  });

  it("publishing from a private project is refused (IP rule); public work becomes public", async () => {
    expect(() => publishPortfolioItem(w.ctx, { id: "u-des" }, { versionId: ids.v2, title: "Coat", statement: "" })).toThrow(/private/);
    const { designId, mainId, v1 } = await w.design(pub, "u-des", "Open shift");
    const v2 = await createVersion(w.ctx, { id: "u-des" }, {
      designId,
      alternativeId: mainId,
      parentVersionId: v1,
      state: withParts(w.initialState(), { "p0-shell": { color: "#aa3300" } }),
      note: "Rust",
      origin: "manual",
    });
    expect(() => publishPortfolioItem(w.ctx, { id: "u-out" }, { versionId: v2.id, title: "x", statement: "" })).toThrow(/credited/);
    publishPortfolioItem(w.ctx, { id: "u-des" }, { versionId: v2.id, title: "Open shift", statement: "Rust shell" });
    const pieces = readPublicPieces(w.ctx);
    expect(pieces.map((p) => p.version.id)).toContain(v2.id);
    expect(pieces.map((p) => p.version.id)).not.toContain(ids.v2);
  });

  it("drafts of briefs stay inside the house; team lists only count hidden teams", () => {
    const { briefId } = createBriefDraft(w.ctx, { id: "u-rep" }, { brandId: "h", title: "Draft", submissionDeadline: "2027-03-01T00:00:00.000Z" });
    expect(readBriefs(w.ctx, null).map((b) => b.id)).not.toContain(briefId);
    expect(readBriefs(w.ctx, { id: "u-out" }, { status: ["draft"] }).map((b) => b.id)).not.toContain(briefId);
    expect(readBriefs(w.ctx, { id: "u-rep" }, { status: ["draft"] }).map((b) => b.id)).toContain(briefId);
    expect(readBriefTeams(w.ctx, { id: "u-out" }, briefId)).toBeNull();
  });

  it("talent ranks only by verified evidence", () => {
    const talent = readTalent(w.ctx, null, {});
    expect(talent.map((t) => t.user.id)).toContain("u-des");
    expect(talent.find((t) => t.user.id === "u-out")).toBeUndefined();
  });
});
