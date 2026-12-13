/** DEV FIXTURE for the review page (dev only, never seeded). */
import "server-only";
import type { EvidenceDTO, ReviewDTO } from "@/contracts/domain";
import { capabilitiesFor } from "@/contracts/roles";
import { DEV_FIXTURE_ID, devFixture } from "@/features/workspace/dev/fixture";
import type { ReviewPageData } from "../data/types";
import { reviewedSpan } from "../logic/span";

const { at, users, versions, members, review, brief, notes, asset, fabrics, detail } = devFixture;

export function devReviewPage(reviewId: string, as: string | null): ReviewPageData | null {
  const viewerMember = members.find((m) => m.user.id === as) ?? members.find((m) => m.user.id === users.kamola.id)!;
  const criteria = brief.evaluationCriteria;
  const approved: ReviewDTO = {
    ...review,
    criteria,
    decisions: [
      {
        id: "d1",
        reviewer: users.kamola,
        reviewerRole: "art_director",
        decision: "approve",
        criteriaScores: [
          { criterionId: "c-brand", score: 4, note: "Restraint reads right." },
          { criterionId: "c-colour", score: 4, note: "" },
          { criterionId: "c-material", score: 5, note: "Gabardine holds the wrap." },
          { criterionId: "c-line", score: 3, note: "Needs the accent to tie to the dress." },
        ],
        summary: "Approved as the base for the line: the gabardine gives the wrap its structure. Next, carry the accent.",
        createdAt: at(9),
      },
    ],
  };
  const open: ReviewDTO = {
    ...review,
    id: "r-open",
    version: versions[4]!,
    baseVersion: versions[1]!,
    title: "V5 · Oxblood wrap coat",
    message: "Belt and studio light added — ready for the line review?",
    status: "open",
    requestedBy: users.aziz,
    criteria,
    decisions: [],
    createdAt: at(30.5),
    decidedAt: null,
  };
  const chosen = reviewId === open.id ? open : reviewId === approved.id ? approved : null;
  if (!chosen) return null;
  const evidence: EvidenceDTO[] =
    chosen.status === "approved"
      ? [
          {
            id: "e1",
            user: users.dilnoza,
            kind: "approved_version",
            role: "textile_specialist",
            skills: ["textile_selection", "material_realism"],
            project: { id: DEV_FIXTURE_ID, title: "Dev fixture — Evening edit", visibility: "private" },
            brief: { id: brief.id, title: brief.title, brand: brief.brand },
            version: versions[1]!,
            verifier: users.kamola,
            verifierRole: "art_director",
            statement: "Shell and lapels in wool gabardine — holds the wrap without bulk.",
            criteriaScores: [
              { criterionId: "c-material", name: "Material realism", score: 5 },
              { criterionId: "c-brand", name: "Brand alignment", score: 4 },
            ],
            weight: 0.72,
            createdAt: at(9),
            isSeed: false,
            redacted: false,
            verifierOrg: null,
          },
          {
            id: "e2",
            user: users.kamola,
            kind: "review_given",
            role: "art_director",
            skills: ["critique"],
            project: { id: DEV_FIXTURE_ID, title: "Dev fixture — Evening edit", visibility: "private" },
            brief: null,
            version: versions[1]!,
            verifier: null,
            verifierRole: null,
            statement: "Sign-off with criteria scores on V2.",
            criteriaScores: [],
            weight: 0.2,
            createdAt: at(9),
            isSeed: false,
            redacted: false,
            verifierOrg: null,
          },
        ]
      : [];
  return {
    viewer: { ...viewerMember.user, email: "dev@example.org", locale: "en", brandIds: [] },
    project: {
      id: DEV_FIXTURE_ID,
      title: "Dev fixture — Evening edit",
      members,
      viewerCapabilities: [...capabilitiesFor(viewerMember.roles, viewerMember.isOwner)],
      isSeed: false,
    },
    design: { id: DEV_FIXTURE_ID, title: "Oxblood wrap coat", category: "coat" },
    review: chosen,
    evidence,
    proposed: detail(chosen.version),
    base: chosen.baseVersion ? detail(chosen.baseVersion) : null,
    span: reviewedSpan(chosen.version.id, chosen.baseVersion?.id ?? null, versions, [devFixture.line, devFixture.inkBone]),
    baseAsset: asset,
    notes: notes.filter((n) => n.versionId === chosen.version.id),
    fabrics,
    assetNames: {},
    colourNames: Object.fromEntries(brief.identity.palette.map((hex, i) => [hex.toLowerCase(), brief.identity.paletteNames?.[i] ?? hex])),
    isFixture: true,
  };
}
