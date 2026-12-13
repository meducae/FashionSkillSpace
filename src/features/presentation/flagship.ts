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

export type DemoStepSlug = "start" | "brief" | "create" | "team" | "studio" | "signoff" | "folio" | "talent" | "back";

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
  // Create a design for the brief, in the flagship project: a garment from a type, no 3D model (D-023).
  { slug: "create", persona: "nilufar", inRail: true },
  { slug: "team", persona: "nilufar", inRail: true },
  { slug: "studio", persona: "nilufar", inRail: true },
  { slug: "signoff", persona: "akmal", inRail: true },
  { slug: "folio", persona: null, inRail: true },
  { slug: "talent", persona: "freja", inRail: true },
  { slug: "back", persona: "nilufar", inRail: false },
];

export const isDemoStep = (s: string): s is DemoStepSlug => DEMO_STEPS.some((d) => d.slug === s);

/** Non-HttpOnly marker cookie: the demo rail shows only on the guided path. Carries no identity. */
export const DEMO_PATH_COOKIE = "atelier_demo_path";
