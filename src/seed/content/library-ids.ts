/**
 * Library references used by the seed content (garments the real library has: shirt, trousers, dress; no outerwear
 * yet, so the story is cast on these — D-product-4) — the ONLY file to edit when codex-assets publishes
 * public/library/catalog.json (garment, accessory and fabric ids; manifest part ids; accessory placements).
 *
 * Two profiles:
 * - "catalog" (default): ids of the curated library in public/library/catalog.json. STATUS: provisional until
 *   codex-assets publishes the full catalog; `content.test.ts` reports every difference.
 * - "fixture" (opt-in, `ATELIER_SEED=product-fixture`): rehearsal/backup profile that runs the whole story on the
 *   platform's development fixture garment (src/server/seed/dev-fixture.ts: material slots Shell, Lining, Waistband).
 *   Every garment becomes that fixture, accessories become a small copy of it ("dev-fixture-accessory"), fabric ids stay. Never the default.
 * OWNER: atelier-product.
 */
import type { Vec3 } from "@/contracts/design-state";

export type LibraryProfile = "catalog" | "fixture";
export const LIBRARY_PROFILE: LibraryProfile =
  typeof process !== "undefined" && process.env?.ATELIER_SEED === "product-fixture" ? "fixture" : "catalog";
const FIXTURE = LIBRARY_PROFILE === "fixture";

export const LIBRARY_IDS_PROVISIONAL = true;

/** The platform's development fixture garment and its part ids (makePartId over Shell, Lining, Waistband). */
const FIXTURE_GARMENT = "dev-fixture-dress";
/** The same fixture GLB registered by the platform as an accessory asset (reference validation needs one). */
const FIXTURE_ACCESSORY = "dev-fixture-accessory";
const FX = { shell: "p0-shell", lining: "p1-lining", band: "p2-waistband" } as const;

/** Garment blocks (library catalog `garments[].id`). */
export const GARMENT: Record<"dress" | "shirt" | "trousers", string> = FIXTURE
  ? { dress: FIXTURE_GARMENT, shirt: FIXTURE_GARMENT, trousers: FIXTURE_GARMENT }
  : { dress: "dress-midi", shirt: "shirt-classic", trousers: "trousers-wide" };
export type GarmentSlot = keyof typeof GARMENT;

/** Accessories (library catalog `accessories[].id`). */
export const ACCESSORY: Record<"shoe" | "bag" | "sunglasses", string> = FIXTURE
  ? { shoe: FIXTURE_ACCESSORY, bag: FIXTURE_ACCESSORY, sunglasses: FIXTURE_ACCESSORY }
  : { shoe: "shoe-leather", bag: "bag-tote", sunglasses: "sunglasses" };
export type AccessorySlot = keyof typeof ACCESSORY;

/** Fabrics (library catalog `materials[].id`). Immutable ids: a changed fabric gets a new id. */
export const FABRIC = {
  woolCoating: "wool-coating",
  woolHerringbone: "wool-herringbone",
  woolBoucle: "wool-boucle",
  crepeSatin: "crepe-satin",
  crepeGeorgette: "crepe-georgette",
  cottonPoplin: "cotton-poplin",
  linen: "linen",
  denim: "denim",
  leatherSmooth: "leather-smooth",
  suede: "suede",
  velvet: "velvet",
  jersey: "jersey-knit",
  stretchPolyester: "polyester-stretch",
  floralJacquard: "floral-jacquard",
} as const;
export type FabricSlot = keyof typeof FABRIC;

/**
 * Manifest part ids per garment, by the role the part plays in the garment. Seed content only ever names
 * parts through this table, so a garment with different material slots is a one-line change here.
 * Mapped by geometry, checked in the real engine (13 Dec): in dress-midi the dress itself is `p1-trim` (12 414
 * triangles) and the narrow binding is `p0-body` (4 640), so the two roles are crossed on purpose.
 */
const CATALOG_PART = {
  dress: { body: "p1-trim", trim: "p0-body" },
  shirt: {
    body: "p0-body",
    collar: "p1-collar",
    buttons: "p2-buttons",
    frontPanel: "p3-front-panel",
    buttonDetail: "p4-button-detail",
  },
  trousers: { body: "p0-body", button: "p1-button" },
};
const FIXTURE_PART: typeof CATALOG_PART = {
  dress: { body: FX.shell, trim: FX.band },
  shirt: { body: FX.shell, collar: FX.band, buttons: FX.lining, frontPanel: FX.shell, buttonDetail: FX.shell },
  trousers: { body: FX.shell, button: FX.band },
};
export const PART: typeof CATALOG_PART = FIXTURE ? FIXTURE_PART : CATALOG_PART;

/**
 * Parts cut from the same cloth as a lead part: the seed writes them together with it, so the garment reads as one
 * cloth. The shirt's right front panel and its covered hem button follow the body; left alone they keep the authored
 * check and the overshirt shows two fabrics.
 */
export const LINKED_PARTS: { [G in GarmentSlot]?: Record<string, (keyof (typeof CATALOG_PART)[G])[]> } = {
  shirt: { body: ["frontPanel", "buttonDetail"] },
};

/**
 * Vertical extent of each garment (metres, garment space, from the catalog bounds) so seeded camera poses frame the
 * garment itself: trousers sit far lower than a shirt, and no dress form sets the height any more.
 */
export const GARMENT_FRAME: Record<GarmentSlot, { centreY: number; height: number }> = {
  dress: { centreY: 0.995, height: 1.11 },
  shirt: { centreY: 1.19, height: 0.72 },
  trousers: { centreY: 0.623, height: 1.135 },
};

/** Default placement of accessories next to a garment on the dress form (metres, garment space). */
export const ACCESSORY_PLACEMENT: Record<AccessorySlot, { position: Vec3; rotation: Vec3; scale: number }> = {
  shoe: { position: [0.12, 0, 0.08], rotation: [0, -15, 0], scale: FIXTURE ? 0.25 : 1 },
  bag: { position: [0.32, 0.86, 0.04], rotation: [0, -20, 0], scale: FIXTURE ? 0.25 : 1 },
  sunglasses: { position: [0, 1.62, 0.08], rotation: [0, 0, 0], scale: FIXTURE ? 0.25 : 1 },
};
