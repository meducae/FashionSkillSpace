/**
 * The flagship story the final presentation walks through (D-021, docs/demo-script.md): TOLA's "Tashkent Modernism —
 * AW27 capsule" brief, the Concrete & Clay team, Look 01 — Overshirt. Seeded ids (src/seed); public fallbacks are a
 * public project's approved work (Chinor Knit polo), used only when the viewer cannot see the flagship.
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

export type DemoStepSlug = "start" | "brief" | "create" | "team" | "studio" | "result" | "signoff" | "folio" | "talent" | "back";

export interface DemoStep {
  slug: DemoStepSlug;
  /** Demo persona handle to sign in as; null keeps whoever is signed in (public pages). */
  persona: string | null;
  /** Shown in the demo rail; "start" and "back" lead to the presentation. */
  inRail: boolean;
}

/** In stage order. Paths are resolved on the server (the sign-off step looks up the newest open review). */
export const DEMO_STEPS: readonly DemoStep[] = [
  { slug: "start", persona: "nilufar", inRail: false },
  { slug: "brief", persona: "nilufar", inRail: true },
  // The live script (notes.s4): start the AI review on the overshirt, create a design while it runs, come back for
  // the result. "result" is the same studio page, so the presenter only ever presses Next.
  { slug: "studio", persona: "nilufar", inRail: true },
  // Create a design for the brief, in the flagship project: a garment from a type, no 3D model (D-023).
  { slug: "create", persona: "nilufar", inRail: true },
  { slug: "result", persona: "nilufar", inRail: true },
  // Kept on /demo (all steps) for questions; the 120 s script no longer stops here.
  { slug: "team", persona: "nilufar", inRail: false },
  { slug: "signoff", persona: "akmal", inRail: true },
  { slug: "folio", persona: null, inRail: true },
  { slug: "talent", persona: "freja", inRail: true },
  { slug: "back", persona: "nilufar", inRail: false },
];

export const isDemoStep = (s: string): s is DemoStepSlug => DEMO_STEPS.some((d) => d.slug === s);

/** Non-HttpOnly marker cookie: the demo rail shows only on the guided path. Carries no identity. */
export const DEMO_PATH_COOKIE = "atelier_demo_path";
/** Non-HttpOnly: the demo step last taken (a slug), so the rail can tell steps that share a page apart. */
export const DEMO_STEP_COOKIE = "atelier_demo_step";
