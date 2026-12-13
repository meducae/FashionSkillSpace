/** DEV FIXTURE for the project page (dev only, never seeded). See src/features/workspace/dev/fixture.ts. */
import "server-only";
import type { ActivityDTO, DesignSummary, EvidenceDTO, VersionSummary } from "@/contracts/domain";
import { capabilitiesFor } from "@/contracts/roles";
import { createInitialState } from "@/lib/design-state";
import { DEV_FIXTURE_ID, devFixture } from "@/features/workspace/dev/fixture";
import { buildMasthead } from "../logic/masthead";
import { dominantPalette } from "../logic/palette";
import type { ProjectPageData } from "../data/types";

const { at, users, manifest, fabrics, states, versions, members, review, brief, plan, line, inkBone } = devFixture;
const fabricColour = (id: string) => fabrics.find((f) => f.id === id)?.defaults.color ?? null;

function piece(id: string, title: string, category: string, head: VersionSummary | null, parts: { id: string; name: string; triangles: number; baseColor: string }[], colours: Record<string, string>): { design: DesignSummary; palette: ReturnType<typeof dominantPalette> } {
  const s = createInitialState({ assetId: `asset-${id}`, blobHash: "e".repeat(64) });
  for (const [pid, c] of Object.entries(colours)) s.parts[pid] = { color: c };
  return {
    design: {
      id,
      projectId: DEV_FIXTURE_ID,
      title,
      category,
      baseAsset: { id: `asset-${id}`, name: `${title} block`, kind: "garment" },
      line: head,
      alternatives: [],
      versionsCount: head ? head.number : 0,
      openNotesCount: 0,
      updatedAt: head?.createdAt ?? at(0),
    },
    palette: dominantPalette(s, parts, fabricColour),
  };
}

const dressHead: VersionSummary = {
  ...versions[0]!,
  id: "dv2",
  designId: "dev-dress",
  alternativeId: "alt-dress-line",
  number: 2,
  note: "Bone crepe body, oxblood bias-cut panel at the hem.",
  author: users.aziz,
  credits: [{ userId: users.aziz.id, role: "designer", contribution: "Bias-cut oxblood hem panel" }],
  origin: "manual",
  approved: false,
  createdAt: at(28),
};

export function devProjectPage(as: string | null, newPiece: string | null): ProjectPageData {
  const viewerMember = members.find((m) => m.user.id === as) ?? members[0]!;
  const coat = {
    design: {
      id: DEV_FIXTURE_ID,
      projectId: DEV_FIXTURE_ID,
      title: "Oxblood wrap coat",
      category: "coat",
      baseAsset: { id: "asset-coat", name: "Wrap coat (dev fixture)", kind: "garment" as const },
      line: versions[4]!,
      alternatives: [line, inkBone],
      versionsCount: versions.length,
      openNotesCount: 2,
      updatedAt: at(31),
    },
    palette: dominantPalette(states.v5!, manifest.parts, fabricColour),
  };
  const dress = piece(
    "dev-dress",
    "Bias slip dress",
    "dress",
    dressHead,
    [
      { id: "p0-body", name: "Body", triangles: 900, baseColor: "#cccccc" },
      { id: "p1-hem", name: "Hem panel", triangles: 220, baseColor: "#cccccc" },
      { id: "p2-straps", name: "Straps", triangles: 40, baseColor: "#cccccc" },
    ],
    { "p0-body": "#e8e1d3", "p1-hem": "#6b1e2e", "p2-straps": "#e8e1d3" },
  );
  const trouser = piece("dev-trouser", "Wide-leg trouser", "trousers", null, [{ id: "p0", name: "Legs", triangles: 800, baseColor: "#3a3a38" }], {});

  const activity: ActivityDTO[] = [
    { id: "a6", projectId: DEV_FIXTURE_ID, actor: users.timur, verb: "note.created", objectId: "n3", summary: "Fit note on Oxblood wrap coat · Belt", createdAt: at(31) },
    { id: "a5", projectId: DEV_FIXTURE_ID, actor: users.aziz, verb: "version.created", objectId: "v5", summary: "Oxblood wrap coat · V5", createdAt: at(30) },
    { id: "a4", projectId: DEV_FIXTURE_ID, actor: users.aziz, verb: "version.created", objectId: "dv2", summary: "Bias slip dress · V2", createdAt: at(28) },
    { id: "a3", projectId: DEV_FIXTURE_ID, actor: users.dilnoza, verb: "alternative.created", objectId: "alt-ink", summary: "Oxblood wrap coat · Ink & bone", createdAt: at(20) },
    { id: "a2", projectId: DEV_FIXTURE_ID, actor: users.kamola, verb: "review.decided", objectId: "r-dev", summary: "Oxblood wrap coat · V2 approved", createdAt: at(9) },
    { id: "a1", projectId: DEV_FIXTURE_ID, actor: users.aziz, verb: "project.created", objectId: DEV_FIXTURE_ID, summary: "Dev fixture — Evening edit", createdAt: at(0) },
  ];

  const mentor = { ...users.kamola, id: "u-malika", handle: "malika", name: "Malika Yo‘ldosheva".replace("‘", "ʻ"), primaryRole: "mentor" as const };
  const mentorEvidence: EvidenceDTO[] = [
    {
      id: "e-mentor",
      user: users.dilnoza,
      kind: "mentor_verification",
      role: "textile_specialist",
      skills: ["textile_selection", "material_realism"],
      project: { id: DEV_FIXTURE_ID, title: "Dev fixture — Evening edit", visibility: "private" },
      brief: null,
      version: versions[1]!,
      verifier: mentor,
      verifierRole: "mentor",
      statement: "Chose gabardine for drape and recovery, and explained the weight trade-off clearly.",
      criteriaScores: [],
      weight: 0.6,
      createdAt: at(10),
      isSeed: false,
      redacted: false,
      verifierOrg: null,
    },
  ];

  const allMembers = [...members, { user: mentor, roles: ["mentor" as const], isOwner: false, joinedAt: at(3) }];
  const viewer = allMembers.find((m) => m.user.id === as) ?? viewerMember;
  return {
    viewer: { ...viewer.user, email: "dev@example.org", locale: "en", brandIds: [] },
    project: {
      id: DEV_FIXTURE_ID,
      title: "Dev fixture — Evening edit",
      description: "Three outerwear pieces for Maison Dev's evening edit (development fixture).",
      visibility: "brief",
      status: "active",
      brief: { id: brief.id, title: brief.title, brand: brief.brand },
      coverUrl: null,
      members: allMembers,
      designsCount: 3,
      updatedAt: at(31),
      isSeed: false,
      viewerCapabilities: [...capabilitiesFor(viewer.roles, viewer.isOwner)],
      plan,
    },
    brief,
    pieces: [coat, dress, trouser],
    versions: [...versions, dressHead],
    masthead: buildMasthead([...versions, dressHead], allMembers, (id) => allMembers.find((m) => m.user.id === id)?.user),
    reviews: [
      review,
      {
        ...review,
        id: "r-open",
        version: versions[4]!,
        baseVersion: versions[1]!,
        title: "V5 · Oxblood wrap coat",
        message: "Belt and studio light added — ready for the line review?",
        status: "open",
        requestedBy: users.aziz,
        decisions: [],
        createdAt: at(30.5),
        decidedAt: null,
      },
    ],
    activity,
    mentorEvidence,
    garments: [],
    newPiece,
    isFixture: true,
  };
}
