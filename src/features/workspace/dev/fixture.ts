/**
 * DEV FIXTURE — a self-contained WorkspaceBootstrap used only when NODE_ENV !== "production" and the URL is
 * /projects/dev-fixture/atelier/dev-fixture. It lets the workspace UI be built and screenshotted before the
 * platform queries exist. Never seeded, never shown in production; the project title says "Dev fixture".
 */
import "server-only";
import type { AssetManifest } from "@/contracts/asset";
import type { DesignState } from "@/contracts/design-state";
import type {
  AlternativeSummary,
  AssetDTO,
  BriefDTO,
  NoteDTO,
  ProjectDetail,
  ReviewDTO,
  UserSummary,
  VersionDetail,
  VersionSummary,
} from "@/contracts/domain";
import { capabilitiesFor, type ProjectRole } from "@/contracts/roles";
import { applyPatch, createInitialState, diffStates } from "@/lib/design-state";
import { presetFor } from "@/contracts/garment";
import type { LibraryFabric, WorkspaceBootstrap } from "../data/types";

export const DEV_FIXTURE_ID = "dev-fixture";

const H = (c: string) => c.repeat(64).slice(0, 64);
const T0 = Date.parse("2026-12-10T09:00:00.000Z");
const at = (h: number) => new Date(T0 + h * 3_600_000).toISOString();

function user(id: string, name: string, role: ProjectRole): UserSummary {
  return { id, handle: id, name, avatarUrl: null, primaryRole: role, headline: null, location: "Tashkent", isSeed: false };
}
const aziz = user("u-aziz", "Aziz Karimov", "designer");
const dilnoza = user("u-dilnoza", "Dilnoza Yusupova", "textile_specialist");
const kamola = user("u-kamola", "Kamola Rashidova", "art_director");
const timur = user("u-timur", "Timur Aliev", "model");
const nodira = user("u-nodira", "Nodira Saidova", "stylist");

const PARTS: [string, string, string | null, number][] = [
  ["p0-shell", "Shell", "#3a3a38", 182_000],
  ["p1-lapels", "Lapels", "#3a3a38", 14_200],
  ["p2-lining", "Lining", "#b9b2a6", 96_400],
  ["p3-buttons", "Buttons", "#2a2622", 3_100],
  ["p4-belt", "Belt", "#3a3a38", 8_800],
  ["p5-pockets", "Pocket flaps", "#3a3a38", 6_300],
];

const manifest: AssetManifest = {
  schema: "atelier/asset-manifest@1",
  kind: "garment",
  bytes: 4_812_000,
  originalBytes: 11_204_000,
  generator: "glTF-Transform",
  bounds: { min: [-0.31, 0, -0.18], max: [0.31, 1.32, 0.18] },
  dimensionsCm: [62, 132, 36],
  triangles: PARTS.reduce((n, p) => n + p[3], 0),
  vertices: 160_000,
  meshes: 6,
  materials: 6,
  textures: 8,
  maxTextureSize: 2048,
  hasUVs: true,
  parts: PARTS.map(([id, name, color, triangles], i) => ({
    id,
    name,
    materialIndex: i,
    meshNames: [name.toLowerCase()],
    triangles,
    hasUVs: true,
    baseColor: color,
    textures: ["baseColor", "normal"],
    bounds: { min: [-0.3, 0, -0.17], max: [0.3, 1.3, 0.17] },
  })),
  variants: [],
  extensionsUsed: ["KHR_materials_sheen"],
  validation: { errors: 0, warnings: 2, infos: 4, messages: [] },
  optimizations: ["dedup", "prune", "textures→webp 2048"],
};

const asset: AssetDTO = {
  id: "asset-coat",
  kind: "garment",
  name: "Wrap coat (dev fixture)",
  blobHash: H("c"),
  originalBlobHash: H("d"),
  manifest,
  license: null,
  uploadedBy: aziz,
  createdAt: at(0),
};

const fabric = (id: string, name: string, category: LibraryFabric["category"], color: string, roughness: number, sheen: number, tintable = true): LibraryFabric => ({
  id,
  name: { en: name, uz: name, ru: name },
  description: { en: `${name} — dev fixture entry.`, uz: name, ru: name },
  category,
  thumbnail: "",
  tintable,
  tileSizeCm: 8,
  defaults: { color, roughness, metalness: 0, sheen, sheenColor: "#ffffff" },
  license: { license: "CC0-1.0", author: "Dev fixture", title: name, sourceUrl: "https://example.org", attribution: null },
});

const fabrics: LibraryFabric[] = [
  fabric("wool-gabardine", "Wool gabardine", "wool", "#2f2f2d", 0.82, 0.2),
  fabric("wool-boucle", "Wool bouclé", "wool", "#d8d0c2", 0.95, 0.35),
  fabric("silk-satin", "Silk satin", "silk", "#e9e2d4", 0.32, 0.7),
  fabric("cotton-poplin", "Cotton poplin", "cotton", "#f2efe8", 0.7, 0.15),
  fabric("smooth-leather", "Smooth leather", "leather", "#2a1d17", 0.45, 0.1),
  fabric("cotton-velvet", "Cotton velvet", "velvet", "#3d1420", 0.9, 0.9),
  fabric("metallic-lame", "Metallic lamé", "metal", "#b89b5e", 0.3, 0.2, false),
];

const s1: DesignState = createInitialState({ assetId: asset.id, blobHash: asset.blobHash });
const s2 = applyPatch(s1, [{ op: "set_part", partId: "p0-shell", set: { material: "wool-gabardine", color: "#1c1c1c" } }, { op: "set_part", partId: "p1-lapels", set: { material: "wool-gabardine", color: "#1c1c1c" } }]);
const s3 = applyPatch(s2, [
  { op: "set_part", partId: "p0-shell", set: { color: "#6b1e2e" } },
  { op: "set_part", partId: "p1-lapels", set: { color: "#6b1e2e" } },
  { op: "set_part", partId: "p2-lining", set: { material: "silk-satin", color: "#e7d6c4" } },
]);
const s4 = applyPatch(s2, [
  { op: "set_part", partId: "p0-shell", set: { color: "#1f2a44" } },
  { op: "set_part", partId: "p1-lapels", set: { color: "#e8e1d3" } },
]);
const s5: DesignState = {
  ...applyPatch(s3, [
    { op: "set_part", partId: "p4-belt", set: { material: "smooth-leather", color: "#2a1d17" } },
    { op: "set_presentation", set: { environment: "studio" } },
  ]),
  // The head carries a design spec, so the fixture also exercises Edit design (D-023) without a backend.
  garment: presetFor("coat"),
};

const line: AlternativeSummary = {
  id: "alt-line",
  name: "Line",
  kind: "main",
  status: "open",
  headVersionId: "v5",
  forkedFromVersionId: null,
  createdBy: aziz,
  createdAt: at(0),
};
const inkBone: AlternativeSummary = {
  id: "alt-ink",
  name: "Ink & bone",
  kind: "colourway",
  status: "open",
  headVersionId: "v4",
  forkedFromVersionId: "v2",
  createdBy: dilnoza,
  createdAt: at(20),
};

function version(id: string, number: number, alt: string, parentId: string | null, author: UserSummary, role: ProjectRole, note: string, h: number, extra: Partial<VersionSummary> = {}): VersionSummary {
  return {
    id,
    designId: "dev-fixture",
    alternativeId: alt,
    number,
    hash: H(String(number)),
    stateHash: H(String(number + 1)),
    note,
    author,
    credits: [{ userId: author.id, role, contribution: note.slice(0, 80) }],
    origin: "manual",
    aiRunId: null,
    restoredFromVersionId: null,
    adoptedFromVersionId: null,
    parentId,
    previews: [],
    approved: false,
    createdAt: at(h),
    ...extra,
  };
}

const versions: VersionSummary[] = [
  version("v1", 1, "alt-line", null, aziz, "designer", "Imported the wrap coat block from the pattern room.", 0, { origin: "import" }),
  version("v2", 2, "alt-line", "v1", dilnoza, "textile_specialist", "Shell and lapels in wool gabardine — holds the wrap without bulk.", 6, { approved: true }),
  version("v3", 3, "alt-line", "v2", aziz, "designer", "Oxblood shell; silk satin lining for the reveal when the coat opens.", 24),
  version("v4", 4, "alt-ink", "v2", dilnoza, "textile_specialist", "Ink shell with bone lapels — a cooler reading for the evening edit.", 26, { approved: true }),
  version("v5", 5, "alt-line", "v3", aziz, "designer", "Leather belt to anchor the waist; studio light for the lookbook.", 30, { origin: "ai_proposal", aiRunId: "run-dev" }),
];

const states: Record<string, DesignState> = { v1: s1, v2: s2, v3: s3, v4: s4, v5: s5 };
function detail(v: VersionSummary): VersionDetail {
  const parent = v.parentId ? states[v.parentId]! : null;
  return { ...v, state: states[v.id]!, changes: parent ? diffStates(parent, states[v.id]!) : [], integrity: "verified" };
}

const notes: NoteDTO[] = [
  {
    id: "n1",
    projectId: "dev-fixture",
    designId: "dev-fixture",
    versionId: "v3",
    reviewId: null,
    kind: "note",
    author: kamola,
    aiRunId: null,
    body: "The oxblood reads heavy at the shoulder in daylight. Try lifting it a step towards brick.",
    anchor: { partId: "p0-shell", position: [-0.2, 1.6, 0], normal: [0, 0, 1], view: null },
    number: 1,
    parentId: null,
    resolvedAt: null,
    resolvedBy: null,
    createdAt: at(25),
    replies: [
      {
        id: "n1r",
        projectId: "dev-fixture",
        designId: "dev-fixture",
        versionId: "v3",
        reviewId: null,
        kind: "note",
        author: aziz,
        aiRunId: null,
        body: "Agreed — I'll try #7a2a2a on the next version.",
        anchor: null,
        number: 2,
        parentId: "n1",
        resolvedAt: null,
        resolvedBy: null,
        createdAt: at(26),
        replies: [],
      },
    ],
  },
  {
    id: "n3",
    projectId: "dev-fixture",
    designId: "dev-fixture",
    versionId: "v5",
    reviewId: null,
    kind: "fit",
    author: timur,
    aiRunId: null,
    body: "Belt sits 3 cm above the natural waist when the coat is closed.",
    anchor: { partId: "p4-belt", position: [0.4, 1.0, 0], normal: [0, 0, 1], view: null },
    number: 3,
    parentId: null,
    resolvedAt: null,
    resolvedBy: null,
    createdAt: at(31),
    replies: [],
  },
  {
    id: "n4",
    projectId: "dev-fixture",
    designId: "dev-fixture",
    versionId: "v2",
    reviewId: null,
    kind: "note",
    author: nodira,
    aiRunId: null,
    body: "Pairs well with the bone loafers for the line review.",
    anchor: null,
    number: 4,
    parentId: null,
    resolvedAt: at(12),
    resolvedBy: aziz,
    createdAt: at(8),
    replies: [],
  },
];

const members: ProjectDetail["members"] = [
  { user: aziz, roles: ["designer"], isOwner: true, joinedAt: at(0) },
  { user: dilnoza, roles: ["textile_specialist", "designer"], isOwner: false, joinedAt: at(1) },
  { user: kamola, roles: ["art_director"], isOwner: false, joinedAt: at(1) },
  { user: nodira, roles: ["stylist"], isOwner: false, joinedAt: at(2) },
  { user: timur, roles: ["model"], isOwner: false, joinedAt: at(2) },
];

const review: ReviewDTO = {
  id: "r-dev",
  projectId: "dev-fixture",
  designId: "dev-fixture",
  version: versions[1]!,
  baseVersion: versions[0]!,
  title: "V2 · Wrap coat",
  message: "Gabardine shell — check the drape at the lapel roll.",
  status: "approved",
  requestedBy: dilnoza,
  reviewers: [kamola],
  criteria: [],
  decisions: [],
  createdAt: at(7),
  decidedAt: at(9),
};

const house = { id: "b-dev", slug: "maison-dev", name: "Maison Dev (fixture)", logoUrl: null, city: "Tashkent", isSeed: false };

const brief: BriefDTO = {
  id: "brief-dev",
  brand: house,
  title: "Evening edit — outerwear for the AW27 line",
  summary: "Three outerwear pieces for a night-time city wardrobe, in a restrained palette with one deep accent.",
  creativeDirection: "Quiet tailoring, a deep red accent, fabrics that read rich under low light.",
  targetAudience: "Urban professionals, 28–45, who dress for evening events straight from work.",
  identity: {
    palette: ["#1c1c1c", "#6b1e2e", "#7a2a2a", "#e8e1d3", "#1f2a44", "#b89b5e"],
    paletteNames: ["Night black", "Oxblood", "Brick", "Bone", "Ink", "Brass"],
    values: ["restraint", "craft", "longevity"],
    voice: "Precise, warm, unhurried.",
    references: ["1990s Milanese tailoring", "Suzani embroidery colour", "night markets"],
  },
  requirements: ["One coat, one dress, one trouser", "Visual review in 3D before sampling"],
  deliverables: ["Approved line heads for 3 pieces", "Lookbook renders (front, back, ¾)"],
  timeline: { opensAt: at(-48), submissionDeadline: at(24 * 9), reviewDate: at(24 * 10) },
  requiredRoles: [
    { role: "designer", count: 1 },
    { role: "textile_specialist", count: 1 },
    { role: "stylist", count: 1 },
    { role: "art_director", count: 1 },
  ],
  evaluationCriteria: [
    { id: "c-brand", name: "Brand alignment", description: "Reads as Maison Dev: restraint, one deep accent.", weight: 35 },
    { id: "c-colour", name: "Colour harmony", description: "Palette works across the three pieces.", weight: 25 },
    { id: "c-material", name: "Material realism", description: "Fabrics read true in 3D under evening light.", weight: 20 },
    { id: "c-line", name: "Line coherence", description: "The pieces belong together as one line.", weight: 20 },
  ],
  compensation: { kind: "internship", detail: "Three-month atelier internship for the selected team." },
  ipTerms: "Designs remain the team's; Maison Dev gets first option to produce.",
  portfolioPolicy: "after_decision",
  decisionAt: null,
  status: "open",
  coverUrl: null,
  teamsCount: 4,
  aiPlanRunId: null,
  plan: null,
  planApprovedBy: null,
  createdAt: at(-72),
  isSeed: false,
};

const plan: ProjectDetail["plan"] = {
  milestones: [
    { id: "m1", title: "Direction & fabrics", dueAt: at(24 * 2), order: 1 },
    { id: "m2", title: "Pieces in 3D", dueAt: at(24 * 6), order: 2 },
    { id: "m3", title: "Line review & sign-off", dueAt: at(24 * 9), order: 3 },
  ],
  tasks: [
    { id: "t1", milestoneId: "m1", title: "Fabric shortlist for evening light", description: "", role: "textile_specialist", assignee: dilnoza, status: "done", dependsOn: [], sourceAiRunId: null },
    { id: "t2", milestoneId: "m1", title: "Palette and accent rule", description: "", role: "designer", assignee: aziz, status: "done", dependsOn: [], sourceAiRunId: null },
    { id: "t3", milestoneId: "m2", title: "Wrap coat: shell, lining, belt", description: "", role: "designer", assignee: aziz, status: "review", dependsOn: ["t1", "t2"], sourceAiRunId: null },
    { id: "t4", milestoneId: "m2", title: "Colourway alternative for the coat", description: "", role: "textile_specialist", assignee: dilnoza, status: "done", dependsOn: ["t1"], sourceAiRunId: null },
    { id: "t5", milestoneId: "m2", title: "Accessories for the look", description: "", role: "stylist", assignee: nodira, status: "doing", dependsOn: ["t3"], sourceAiRunId: null },
    { id: "t6", milestoneId: "m2", title: "Fit notes on the dress form", description: "", role: "model", assignee: timur, status: "doing", dependsOn: ["t3"], sourceAiRunId: null },
    { id: "t7", milestoneId: "m3", title: "Line review against the brief", description: "", role: "art_director", assignee: kamola, status: "todo", dependsOn: ["t3", "t5"], sourceAiRunId: null },
  ],
};

/** Internals shared with the project and review page fixtures (dev only). */
export const devFixture = { at, H, users: { aziz, dilnoza, kamola, timur, nodira }, manifest, asset, fabrics, states, versions, notes, members, review, brief, plan, line, inkBone, detail };

/** Optional `as` lets the fixture be viewed through another member's roles (?as=u-kamola). */
export function devFixtureBootstrap(alternativeId: string | null, as: string | null): WorkspaceBootstrap {
  const viewerMember = members.find((m) => m.user.id === as) ?? members[0]!;
  const caps = [...capabilitiesFor(viewerMember.roles, viewerMember.isOwner)];
  const altId = alternativeId === inkBone.id ? inkBone.id : line.id;
  const headId = altId === line.id ? "v5" : "v4";
  return {
    viewer: { ...viewerMember.user, email: "dev@example.org", locale: "en", brandIds: [] },
    project: {
      id: DEV_FIXTURE_ID,
      title: "Dev fixture — Evening edit",
      description: "Workspace development fixture.",
      visibility: "private",
      status: "active",
      brief: { id: brief.id, title: brief.title, brand: house },
      coverUrl: null,
      members,
      designsCount: 1,
      updatedAt: at(31),
      isSeed: false,
      viewerCapabilities: caps,
      plan,
    },
    brief,
    design: {
      id: DEV_FIXTURE_ID,
      projectId: DEV_FIXTURE_ID,
      title: "Oxblood wrap coat",
      category: "coat",
      baseAsset: { id: asset.id, name: asset.name, kind: "garment" },
      line: versions[4]!,
      alternatives: [line, inkBone],
      versionsCount: versions.length,
      openNotesCount: 2,
      updatedAt: at(31),
    },
    baseAsset: asset,
    versions,
    alternativeId: altId,
    head: detail(versions.find((v) => v.id === headId)!),
    draft: null,
    draftBase: null,
    notes,
    reviews: [review],
    library: { fabrics, garments: [], accessories: [], error: null },
    assetNames: {},
    versionDetails: versions.map(detail),
    isFixture: true,
  };
}

