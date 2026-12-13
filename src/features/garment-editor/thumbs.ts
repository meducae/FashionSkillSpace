/**
 * Mini flats for option tiles (docs/design/flats.md §6): each tile draws the current design WITH that option. ONE crop
 * per group (the union of every option's focus box, +35 % per side) and ONE solid/ghost choice per group, so a row
 * reads as one kind of thing at one zoom: groups that change the body's own outline (necklines, fastenings, hems)
 * draw the body solid in every tile with the option's parts on top; the others (pockets, cuffs, panels) ghost the
 * context in every tile and draw only the option's parts solid.
 * Mirrored pairs (cuffs, sleeve stripes, a pair of hip pockets) crop to ONE side, the viewer's left piece: the union of
 * a left and a right cuff spans the whole garment, and one cuff at tile size says it all. Single or centred options
 * (a chest pocket, a kangaroo pocket, necklines) keep the union.
 * The hem row frames the viewer's left lower corner (side seam and hem, the bottom 30 % of the body; hems and vents are
 * symmetric) and draws each option's own construction lines, so straight, curved and vented hems differ at a glance.
 */
import type { GarmentRegion, GarmentSpec, PanelKey } from "@/contracts/garment";
import { regionsFor } from "@/contracts/garment";
import type { FlatDrawing } from "./FlatSvg";
import { pathBox } from "./FlatSvg";
import type { ChoicePath } from "./model";

type Box = [number, number, number, number];

/**
 * What an option changes: its regions, else the part of the body that carries it (a crew neckline is the body's top).
 * `outline`: the group can change the body's own outline, so its tiles draw the body solid.
 */
const FOCUS: Record<
  ChoicePath | `panels.${PanelKey}`,
  { regions: GarmentRegion[]; body: "top" | "middle" | "bottom" | "all"; outline: boolean }
> = {
  neckline: { regions: ["collar", "hood", "lapels"], body: "top", outline: true },
  closure: { regions: ["placket", "hardware"], body: "middle", outline: true },
  hem: { regions: ["hem-band"], body: "bottom", outline: true },
  "sleeve.cuff": { regions: ["cuffs"], body: "all", outline: false },
  "pockets.chest": { regions: ["pockets"], body: "middle", outline: false },
  "pockets.hip": { regions: ["pockets"], body: "bottom", outline: false },
  "panels.yoke": { regions: ["yoke"], body: "top", outline: false },
  "panels.side": { regions: ["side-panels"], body: "middle", outline: false },
  "panels.sleeveStripe": { regions: ["sleeve-stripes"], body: "all", outline: false },
  "panels.edgeTrim": { regions: ["trim"], body: "all", outline: false },
};

function union(boxes: (Box | null)[]): Box | null {
  const bs = boxes.filter((b): b is Box => !!b);
  if (bs.length === 0) return null;
  const x0 = Math.min(...bs.map((b) => b[0])), y0 = Math.min(...bs.map((b) => b[1]));
  const x1 = Math.max(...bs.map((b) => b[0] + b[2])), y1 = Math.max(...bs.map((b) => b[1] + b[3]));
  return [x0, y0, x1 - x0, y1 - y0];
}

/**
 * Rows cropped to the option's own pieces as drawn: the viewer's left one of a mirrored pair (cuffs, sleeve stripes, hip
 * pockets), else all of them (a chest pocket). An option without the part shows the same spot, empty.
 */
const PIECE_ROWS = new Set<ChoicePath | `panels.${PanelKey}`>(["sleeve.cuff", "panels.sleeveStripe", "pockets.hip", "pockets.chest"]);

/** The closed subpaths of a path: drawFlat writes absolute M…Z, and each piece of a pair is its own subpath. */
function subpaths(d: string): string[] {
  return d.split(/(?=M)/).map((x) => x.trim()).filter(Boolean);
}

/** One side of a mirrored pair (the viewer's left of `mid`), else everything: the box of these pieces. */
function leftOfPair(pieces: string[], mid: number): Box | null {
  const boxes = pieces.map(pathBox).filter((b): b is Box => !!b);
  const left = boxes.filter((b) => b[0] + b[2] / 2 < mid);
  const right = boxes.filter((b) => b[0] + b[2] / 2 > mid);
  return union(left.length > 0 && right.length > 0 ? left : boxes);
}

function bodySlice(box: Box, part: "top" | "middle" | "bottom" | "all"): Box {
  const [x, y, w, h] = box;
  if (part === "top") return [x, y, w, h * 0.38];
  if (part === "bottom") return [x, y + h * 0.62, w, h * 0.38];
  if (part === "middle") return [x, y + h * 0.3, w, h * 0.42];
  return box;
}

export interface OptionThumb {
  drawing: FlatDrawing;
  /** Solid regions, in paint order (the body first when the group draws it solid). */
  focus: GarmentRegion[];
  /** The option's own construction lines (what not every option draws: a vent, its bar tack), drawn at outline weight. */
  marks?: FlatDrawing["details"];
}

/** Rows whose tiles draw the option's own construction lines (identity: a vent drawn at seam weight vanished). */
const MARK_ROWS = new Set<ChoicePath | `panels.${PanelKey}`>(["hem"]);

/** The tiles of one option group with their shared crop (drawing units, before the +35 % margin). */
export function groupThumbs(
  path: ChoicePath | `panels.${PanelKey}`,
  specs: GarmentSpec[],
  draw: (spec: GarmentSpec) => FlatDrawing,
): { crop: Box | null; thumbs: OptionThumb[] } {
  const rule = FOCUS[path];
  const drawn = specs.map((spec) => {
    const drawing = draw(spec);
    const present = new Set(regionsFor(spec));
    return { drawing, own: rule.regions.filter((r) => present.has(r)) };
  });
  const boxOf = (drawing: FlatDrawing, r: GarmentRegion): Box | null => {
    const b = drawing.bbox?.[r];
    if (b) return [b[0], b[1], b[2], b[3]];
    const entry = drawing.regions.find((x) => x.region === r);
    return entry ? pathBox(entry.d) : null;
  };
  // One decision for the row: if any option is carried by the body's outline, every tile shows the body solid.
  const bodySolid = rule.outline && drawn.some((d) => d.own.length === 0);
  const pieceSets = drawn.map(({ drawing, own }) =>
    own.flatMap((r) => subpaths(drawing.regions.find((x) => x.region === r)?.d ?? "")),
  );
  // What the options change: a piece every option draws the same (the chest pocket in the hip row and the other way
  // round; the region is shared) is context, not the option.
  // Row-wide fallback only: an option whose pieces are all shared (no hip pockets, a chest pocket kept) draws nothing of
  // its own and must not pull the crop up to the chest.
  const changed = pieceSets.map((set) => set.filter((d) => !pieceSets.every((other) => other.includes(d))));
  const varying = changed.some((set) => set.length > 0) ? changed : pieceSets;
  const boxes: (Box | null)[] = drawn.map(({ drawing, own }, i) => {
    if (path === "hem") {
      // The viewer's left lower corner: a square of the bottom 30 % at the side seam; a hem band extends it down.
      const body = boxOf(drawing, "body");
      if (!body) return null;
      const [x, y, w, h] = body;
      const corner: Box = [x, y + h * 0.7, Math.min(w / 2, h * 0.3), h * 0.3];
      const band = own.length > 0 ? union(varying[i]!.map(pathBox)) : null;
      if (!band) return corner;
      const right = Math.min(band[0] + band[2], corner[0] + corner[2]);
      return union([corner, [band[0], band[1], Math.max(0, right - band[0]), band[3]]]);
    }
    if (PIECE_ROWS.has(path)) {
      // An option without the part (no cuff, no pockets) doesn't widen the crop: it shows the same spot, empty.
      const body = boxOf(drawing, "body");
      return own.length > 0 && body ? leftOfPair(varying[i]!, body[0] + body[2] / 2) : null;
    }
    if (own.length > 0) return union(own.map((r) => boxOf(drawing, r)));
    // Nothing separate to show (a crew neck, no chest pocket): crop to the part of the body that would change.
    const body = boxOf(drawing, "body");
    return body ? bodySlice(body, rule.body) : null;
  });
  // Marks: the construction lines of the regions the option changes that not every option draws.
  const markRegions: (GarmentRegion | undefined)[] = rule.outline ? ["body", ...rule.regions] : rule.regions;
  const markKey = (x: FlatDrawing["details"][number]) => `${x.kind}|${x.d}`;
  const markSets = MARK_ROWS.has(path)
    ? drawn.map(({ drawing }) => drawing.details.filter((x) => markRegions.includes(x.region)))
    : null;
  const thumbs: OptionThumb[] = drawn.map(({ drawing, own }, i) => ({
    drawing,
    focus: bodySolid ? ["body", ...own] : own,
    ...(markSets
      ? { marks: markSets[i]!.filter((x) => !markSets.every((set) => set.some((o) => markKey(o) === markKey(x)))) }
      : {}),
  }));
  let crop = union(boxes);
  if (!crop && PIECE_ROWS.has(path) && drawn[0]) {
    // No option has the part: frame where it would sit (the chest, the hip on the viewer's left, the left sleeve; with
    // the sleeves taken off, the armhole a sleeve and its cuff would start from).
    const { drawing } = drawn[0];
    const body = boxOf(drawing, "body");
    const sleeves = drawing.regions.find((r) => r.region === "sleeves");
    if (body) {
      const [x, y, w, h] = body;
      if (path === "pockets.chest") crop = [x, y + h * 0.1, w, h * 0.4];
      else if (path === "pockets.hip") crop = [x, y + h * 0.52, w / 2, h * 0.48];
      else if (sleeves) crop = leftOfPair(subpaths(sleeves.d), x + w / 2);
      else crop = [x, y, w / 2, h * 0.4];
    }
  }
  return { crop, thumbs };
}
