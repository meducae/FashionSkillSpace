/**
 * ATELIER 3D seed content — fictional houses, people, briefs and projects for the demo, all flagged isSeed and
 * labelled "Demo data". Imported by the platform seed (`npm run db:seed`); contract in ./types.ts.
 * OWNER: atelier-product.
 */
import { briefs } from "./briefs";
import { invitations, mentorVerifications, shortlists } from "./events";
import { houses } from "./houses";
import { people } from "./people";
import { activityProjects } from "./projects/activity";
import { concreteClay } from "./projects/concrete-clay";
import { historyProjects } from "./projects/history";
import { SEED_CONTENT_SCHEMA, type SeedContent } from "./types";

export { anchorFromHint } from "./anchors";
export { LIBRARY_IDS_PROVISIONAL } from "./library-ids";
export type * from "./types";

/** Keys the demo script and UI checks refer to. */
export const DEMO = {
  project: "p-concrete-clay",
  coat: "d-cc-coat",
  coatOpenNote: "n-cc-coat-collar",
  brief: "b-tashkent-modernism",
  talentBrief: "b-archive-tailoring",
  architectDraftBrief: "b-resort-2028",
  designer: "u-nilufar",
  artDirector: "u-akmal",
  talentLead: "u-freja",
  founder: "u-dildora",
  verifiedDesigner: "u-sevara",
  activityOnly: "u-jasur",
} as const;

export const seedContent: SeedContent = {
  schema: SEED_CONTENT_SCHEMA,
  people,
  houses,
  briefs,
  // Chronological by creation, so an importer that walks projects in order also builds activity in order.
  projects: [...historyProjects, ...activityProjects, concreteClay].sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
  mentorVerifications,
  shortlists,
  invitations,
};
