/**
 * Professional roles and the capabilities they carry inside a project.
 * This is the single source of truth for authorisation (server) and for showing/hiding actions (UI).
 * Labels live in messages/<locale>/roles.json (product session). OWNER: lead.
 */
export const PROJECT_ROLES = [
  "designer",
  "art_director",
  "textile_specialist",
  "3d_artist",
  "stylist",
  "photographer",
  "model",
  "brand_rep",
  "mentor",
] as const;
export type ProjectRole = (typeof PROJECT_ROLES)[number];

export const CAPABILITIES = [
  "project.view",
  "project.manage", // edit project details, visibility
  "member.manage", // invite / change roles
  "design.create", // create a new piece
  "design.edit", // change the working design state in the atelier
  "design.version", // save a version
  "design.alternative", // create an alternative from a version
  "asset.import", // upload / replace 3D assets
  "material.manage", // curate the project fabric library
  "look.compose", // add/arrange accessories
  "scene.present", // cameras, environment, presentation renders
  "note.create",
  "note.fit", // fit notes (model)
  "note.resolve",
  "review.request", // request sign-off
  "review.decide", // approve / request changes with criteria scores
  "alternative.adopt", // adopt an alternative into the line
  "ai.use", // run AI tasks in this project
  "brief.manage", // brand: create/edit/publish briefs
  "submission.decide", // brand: shortlist/select submissions
  "talent.search", // brand: talent discovery
  "evidence.verify", // mentor: verify evidence
] as const;
export type Capability = (typeof CAPABILITIES)[number];

const BASE: Capability[] = ["project.view", "note.create", "ai.use"];

export const ROLE_CAPABILITIES: Record<ProjectRole, readonly Capability[]> = {
  designer: [
    ...BASE,
    "design.create",
    "design.edit",
    "design.version",
    "design.alternative",
    "asset.import",
    "note.resolve",
    "review.request",
  ],
  textile_specialist: [...BASE, "design.edit", "design.version", "design.alternative", "material.manage", "note.resolve"],
  "3d_artist": [...BASE, "design.create", "design.edit", "design.version", "asset.import", "scene.present", "note.resolve"],
  stylist: [...BASE, "design.edit", "design.version", "design.alternative", "look.compose"],
  photographer: [...BASE, "design.version", "scene.present"],
  model: [...BASE, "note.fit"],
  art_director: [
    ...BASE,
    "design.alternative",
    "note.resolve",
    "review.decide",
    "alternative.adopt",
    "project.manage",
    "member.manage",
  ],
  brand_rep: [...BASE, "review.decide", "brief.manage", "submission.decide", "talent.search"],
  mentor: [...BASE, "evidence.verify"],
};

/** Project owners get every project-scoped capability in addition to their role's. */
export const OWNER_CAPABILITIES: readonly Capability[] = [
  "project.view",
  "project.manage",
  "member.manage",
  "design.create",
  "note.create",
  "note.resolve",
  "ai.use",
];

export function capabilitiesFor(roles: readonly ProjectRole[], isOwner: boolean): Set<Capability> {
  const set = new Set<Capability>(isOwner ? OWNER_CAPABILITIES : []);
  for (const role of roles) for (const cap of ROLE_CAPABILITIES[role]) set.add(cap);
  return set;
}
