/** Projects without an explicit cover show their best real preview (approved first, three-quarter view first). */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { readProjectDetail } from "../read/projects";
import { uploadImage } from "../services/assets";
import { decideReview, requestReview } from "../services/collab";
import { updateProject } from "../services/projects";
import { attachPreviews, createVersion } from "../services/versions";
import { createWorld, withParts, type World } from "../test/world";

const PNG = Buffer.from(
  "89504e470d0a1a0a0000000d4948445200000040000000200806000000a0b5e3f40000000d49444154789c636001000000ffff03000006000557bfabd40000000049454e44ae426082",
  "hex",
);
// A second, different image (one extra byte after IEND changes the hash but stays a valid PNG prefix).
const PNG2 = Buffer.concat([PNG, Buffer.from([0])]);

describe("project cover imagery", () => {
  let w: World;
  beforeEach(async () => {
    w = await createWorld();
    w.person("u-des", "designer");
    w.person("u-ad", "art_director");
    w.house("h", ["u-ad"]);
  });
  afterEach(() => w.cleanup());

  it("falls back to the approved version's three-quarter preview, and an explicit cover wins", async () => {
    const p = w.project("u-des", { visibility: "public" });
    w.member(p, "u-ad", ["art_director"]);
    expect(readProjectDetail(w.ctx, null, p)?.coverUrl).toBeNull();
    const { designId, mainId, v1 } = await w.design(p, "u-des");
    const a = await uploadImage(w.ctx, { id: "u-des" }, p, PNG);
    const b = await uploadImage(w.ctx, { id: "u-des" }, p, PNG2);
    const v2 = await createVersion(w.ctx, { id: "u-des" }, {
      designId,
      alternativeId: mainId,
      parentVersionId: v1,
      state: withParts(w.initialState(), { "p0-shell": { color: "#123123" } }),
      note: "x",
      origin: "manual",
      previews: [
        { view: "front", hash: a.hash, width: 64, height: 32 },
        { view: "three_quarter", hash: b.hash, width: 64, height: 32 },
      ],
    });
    attachPreviews(w.ctx, { id: "u-des" }, v1, [{ view: "front", hash: a.hash, width: 64, height: 32 }]);
    const r = requestReview(w.ctx, { id: "u-des" }, { designId, versionId: v2.id, baseVersionId: null, title: "x", message: "", reviewerIds: ["u-ad"] });
    decideReview(w.ctx, { id: "u-ad" }, r.id, { decision: "approve", criteriaScores: [], summary: "ok" });
    expect(readProjectDetail(w.ctx, null, p)?.coverUrl).toBe(`/api/blobs/${b.hash}`);
    updateProject(w.ctx, { id: "u-des" }, p, { coverUrl: "/images/campaign/look-01.webp" });
    expect(readProjectDetail(w.ctx, null, p)?.coverUrl).toBe("/images/campaign/look-01.webp");
  });
});
