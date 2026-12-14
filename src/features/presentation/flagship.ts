/**
 * The stories the final presentation uses (D-021). The live demo works in a dedicated demonstration project
 * ("URBAN HERITAGE · Demo collection", prepared by scripts/presentation-prestage.mjs, id in PRESENTATION_PROJECT_ID).
 * The seeded TOLA story ("Tashkent Modernism — AW27 capsule", Concrete & Clay) is the fallback and the Q&A path;
 * public fallbacks are a public project's approved work (Chinor Knit polo), used only when the viewer cannot see either.
 */
export const FLAGSHIP = {
  briefId: "b-tashkent-modernism",
  projectId: "p-concrete-clay",
  designId: "d-cc-overshirt",
  /** A seeded approved sign-off in the same project: slide 5 before the live approval exists. */
  seedReviewId: "r-cc-trousers-1",
  publicDesignId: "d-ke-polo",
  publicReviewId: "r-ke-polo-1",
} as const;

export type DemoStepSlug = "start" | "brief" | "create" | "team" | "studio" | "signoff" | "folio" | "talent" | "back";

export interface DemoStep {
  slug: DemoStepSlug;
  /** Demo persona handle to sign in as; null keeps whoever is signed in (public pages). */
  persona: string | null;
  /** Shown in the demo rail; "start" and "back" lead to the presentation. */
  inRail: boolean;
}

/**
 * In stage order. Paths are resolved on the server (server/demo-project.ts): the live demo (slides 4–6) creates a garment
 * in the dedicated demonstration project, the art director approves it, and the designer's portfolio shows the record.
 */
export const DEMO_STEPS: readonly DemoStep[] = [
  { slug: "start", persona: "nilufar", inRail: false },
  { slug: "create", persona: "nilufar", inRail: true },
  { slug: "signoff", persona: "akmal", inRail: true },
  { slug: "folio", persona: null, inRail: true },
  // On /demo (all steps), for questions: the TOLA brief story.
  { slug: "brief", persona: "nilufar", inRail: false },
  { slug: "team", persona: "nilufar", inRail: false },
  { slug: "studio", persona: "nilufar", inRail: false },
  { slug: "talent", persona: "freja", inRail: false },
  { slug: "back", persona: "nilufar", inRail: false },
];

export const isDemoStep = (s: string): s is DemoStepSlug => DEMO_STEPS.some((d) => d.slug === s);

/** Non-HttpOnly marker cookie: the demo rail shows only on the guided path. Carries no identity. */
export const DEMO_PATH_COOKIE = "atelier_demo_path";
/** Non-HttpOnly: the demo step last taken (a slug), so the rail can tell steps that share a page apart. */
export const DEMO_STEP_COOKIE = "atelier_demo_step";
