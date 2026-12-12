/**
 * Library references used by the seed content — the ONLY file to edit when codex-assets publishes
 * public/library/catalog.json (garment, accessory and fabric ids; manifest part ids; accessory placements).
 *
 * STATUS: provisional. Ids follow the names announced in the codex-assets brief; part ids follow
 * makePartId(materialIndex, materialName) with the material names we expect. `content.test.ts` checks every id
 * against catalog.json as soon as it exists and fails with the list of unknown ids.
 * OWNER: atelier-product.
 */
import type { Vec3 } from "@/contracts/design-state";

export const LIBRARY_IDS_PROVISIONAL = true;

/** Garment blocks (library catalog `garments[].id`). */
export const GARMENT = {
  coat: "coat-tailored",
  jacket: "jacket-tailored",
  dress: "dress-midi",
  shirt: "shirt-classic",
  trousers: "trousers-wide",
} as const;
export type GarmentSlot = keyof typeof GARMENT;

/** Accessories (library catalog `accessories[].id`). */
export const ACCESSORY = {
  shoe: "shoe-leather",
  bag: "bag-tote",
  sunglasses: "sunglasses",
} as const;
export type AccessorySlot = keyof typeof ACCESSORY;

/** Fabrics (library catalog `materials[].id`). Immutable ids: a changed fabric gets a new id. */
export const FABRIC = {
  woolGabardine: "wool-gabardine",
  woolBoucle: "wool-boucle",
  cashmereCoating: "cashmere-coating",
  silkSatin: "silk-satin",
  silkOrganza: "silk-organza",
  cottonPoplin: "cotton-poplin",
  linen: "linen",
  denim: "denim",
  leatherSmooth: "leather-smooth",
  suede: "suede",
  velvet: "velvet",
  jersey: "jersey-knit",
  nylonTechnical: "nylon-technical",
  lame: "lame-metallic",
} as const;
export type FabricSlot = keyof typeof FABRIC;

/**
 * Manifest part ids per garment, by the role the part plays in the garment. Seed content only ever names
 * parts through this table, so a garment with different material slots is a one-line change here.
 */
export const PART = {
  coat: { shell: "p0-shell", lining: "p1-lining", collar: "p2-collar", buttons: "p3-buttons" },
  jacket: { shell: "p0-shell", lining: "p1-lining", lapel: "p2-lapel", buttons: "p3-buttons" },
  dress: { body: "p0-body", trim: "p1-trim" },
  shirt: { body: "p0-body", collar: "p1-collar", buttons: "p2-buttons" },
  trousers: { body: "p0-body", waistband: "p1-waistband" },
} as const satisfies Record<GarmentSlot, Record<string, string>>;

/** Default placement of accessories next to a garment on the dress form (metres, garment space). */
export const ACCESSORY_PLACEMENT: Record<AccessorySlot, { position: Vec3; rotation: Vec3; scale: number }> = {
  shoe: { position: [0.12, 0, 0.08], rotation: [0, -15, 0], scale: 1 },
  bag: { position: [0.32, 0.86, 0.04], rotation: [0, -20, 0], scale: 1 },
  sunglasses: { position: [0, 1.62, 0.08], rotation: [0, 0, 0], scale: 1 },
};
