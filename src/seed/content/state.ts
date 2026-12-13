/**
 * Builders for seeded design states. Content names parts by their role in the garment (shell, lining, collar…);
 * this module resolves them to manifest part ids through library-ids.ts. Pure. OWNER: atelier-product.
 */
import type { CameraPose, PartOverride, Presentation } from "@/contracts/design-state";
import { DEFAULT_PRESENTATION } from "@/lib/design-state";
import {
  ACCESSORY,
  ACCESSORY_PLACEMENT,
  GARMENT,
  GARMENT_FRAME,
  LINKED_PARTS,
  PART,
  type AccessorySlot,
  type GarmentSlot,
} from "./library-ids";
import type { SeedDesignState } from "./types";

export type PartKey<G extends GarmentSlot> = Extract<keyof (typeof PART)[G], string>;

export interface StateEdit<G extends GarmentSlot> {
  /** Merged into the part's overrides (like a `set_part` patch); `null` clears every override on that part. */
  parts?: Partial<Record<PartKey<G>, PartOverride | null>>;
  presentation?: Partial<Presentation>;
  addAccessories?: { slot: AccessorySlot; id: string; parts?: Record<string, PartOverride> }[];
  removeAccessories?: string[];
  hideAccessories?: string[];
}

export interface GarmentBuilder<G extends GarmentSlot> {
  slot: G;
  /** Library catalog id of the garment. */
  id: string;
  /** Manifest part id for a part role. */
  part(key: PartKey<G>): string;
  /** The garment as authored, in the default atelier presentation without the dress form (plus an optional edit). */
  start(edit?: StateEdit<G>): SeedDesignState;
  /** A new state = previous state + edit. Never mutates `prev`. */
  next(prev: SeedDesignState, edit: StateEdit<G>): SeedDesignState;
  /** A camera pose that frames this garment from the given side. */
  camera(view: CameraView): CameraPose;
}

function apply<G extends GarmentSlot>(slot: G, prev: SeedDesignState, edit: StateEdit<G>): SeedDesignState {
  const next: SeedDesignState = structuredClone(prev);
  const table = PART[slot] as Record<string, string>;
  const linked = (LINKED_PARTS[slot] ?? {}) as Record<string, string[]>;
  const edits = Object.entries(edit.parts ?? {}) as [string, PartOverride | null][];
  const explicit = new Set(edits.map(([key]) => key));
  for (const [key, override] of edits) {
    // A linked part follows its lead part unless the same edit sets it explicitly.
    for (const k of [key, ...(linked[key] ?? []).filter((l) => !explicit.has(l))]) {
      const id = table[k];
      if (!id) throw new Error(`seed state: garment "${slot}" has no part "${k}"`);
      if (override === null) delete next.parts[id];
      else next.parts[id] = { ...(next.parts[id] ?? {}), ...override };
    }
  }
  if (edit.presentation) next.presentation = { ...next.presentation, ...edit.presentation };
  for (const id of edit.removeAccessories ?? []) next.accessories = next.accessories.filter((a) => a.id !== id);
  for (const id of edit.hideAccessories ?? []) {
    const acc = next.accessories.find((a) => a.id === id);
    if (!acc) throw new Error(`seed state: no accessory "${id}" to hide`);
    acc.visible = false;
  }
  for (const acc of edit.addAccessories ?? []) {
    if (next.accessories.some((a) => a.id === acc.id)) throw new Error(`seed state: accessory "${acc.id}" exists`);
    const placement = ACCESSORY_PLACEMENT[acc.slot];
    next.accessories.push({
      id: acc.id,
      assetId: ACCESSORY[acc.slot],
      transform: { position: [...placement.position], rotation: [...placement.rotation], scale: placement.scale },
      parts: acc.parts ?? {},
      visible: true,
    });
  }
  return next;
}

export function garment<G extends GarmentSlot>(slot: G): GarmentBuilder<G> {
  const table = PART[slot] as Record<string, string>;
  const initial: SeedDesignState = {
    base: { assetId: GARMENT[slot] },
    parts: {},
    accessories: [],
    // Without the dress form: the library form does not fit the garments yet (its bust sits ~7 cm in front of every
    // garment front, so it shows through the cloth). Turn it back on here once the engine fits the form.
    presentation: { ...DEFAULT_PRESENTATION, mannequin: false },
  };
  return {
    slot,
    id: GARMENT[slot],
    part: (key) => {
      const id = table[key];
      if (!id) throw new Error(`seed state: garment "${slot}" has no part "${key}"`);
      return id;
    },
    start: (edit) => (edit ? apply(slot, initial, edit) : structuredClone(initial)),
    next: (prev, edit) => apply(slot, prev, edit),
    camera: (view) => cameraFor(slot, view),
  };
}

export type CameraView = "threeQuarterLeft" | "threeQuarterRight" | "front";
const VIEW_DIRECTION: Record<CameraView, [number, number, number]> = {
  threeQuarterLeft: [-0.59, 0.1, 0.8],
  threeQuarterRight: [0.59, 0.1, 0.8],
  front: [0, 0.08, 1],
};

/**
 * A photographer's camera pose that frames the whole garment (garment space, metres): fov 32°, 35 % margin, aimed a
 * little below the centre so the viewport toolbar never covers the hem.
 */
export function cameraFor(slot: GarmentSlot, view: CameraView): CameraPose {
  const { centreY, height } = GARMENT_FRAME[slot];
  const fov = 32;
  const distance = (height * 1.35) / 2 / Math.tan(((fov / 2) * Math.PI) / 180);
  const [dx, dy, dz] = VIEW_DIRECTION[view];
  const len = Math.hypot(dx, dy, dz);
  const targetY = centreY - 0.05 * height;
  const r = (v: number) => Math.round(v * 1000) / 1000;
  return {
    position: [r((dx / len) * distance), r(targetY + (dy / len) * distance), r((dz / len) * distance)],
    target: [0, r(targetY), 0],
    fov,
  };
}

/** The palettes the content uses, named the way the teams talk about them. */
export const COLOUR = {
  // TOLA — Tashkent Modernism (AW27)
  concreteSand: "#c9bba4",
  brickTerracotta: "#a5533b",
  mosaicTeal: "#4f8f8b",
  ochre: "#c08a2e",
  indigoNight: "#253455",
  chalk: "#ece6da",
  // TOLA — Courtyard Linen (SS26)
  courtyardWhite: "#efe9dc",
  clay: "#b9a27f",
  shade: "#7c8a6e",
  // Halde Mørk — Second Life
  aubergine: "#2b1f2e",
  oldGold: "#b8a27a",
  bottleBlack: "#1f2a2e",
  oxblood: "#6e2a33",
  eveningGround: "#1c1a19",
  // Chinor Knit — SS26
  olive: "#4a5a3c",
  milk: "#ece5d6",
  graphite: "#3d3e3b",
  // Personal projects
  pomegranate: "#7b2d43",
  saffron: "#d8a03d",
  slateBlue: "#2f4858",
  black: "#151515",
} as const;
