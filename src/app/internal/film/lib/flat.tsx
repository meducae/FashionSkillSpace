"use client";
/**
 * Technical flats in the film are the PRODUCT's flats: drawFlat(spec) (src/garment, via flatOf) rendered by the
 * product's own FlatSvg (src/features/garment-editor), dressed with the builder's own fabric mapping (copied from
 * src/features/create/design/builder.tsx `regionLook`: the fabric's real albedo at its real tile size, tinted only when
 * the fabric takes dye). They are technical flats drawn from the same GarmentSpec that builds the 3D, not sewing
 * patterns. Line weights are scaled up for video legibility; geometry is untouched.
 */
import type { CSSProperties } from "react";
import type { PartOverride } from "@/contracts/design-state";
import type { GarmentRegion, GarmentSpec } from "@/contracts/garment";
import { flatOf } from "@/features/garment-editor/draw";
import { FlatSvg, type RegionLook } from "@/features/garment-editor/FlatSvg";

export interface Fabric {
  id: string;
  thumbnail: string;
  tileSizeCm: number;
  tintable?: boolean;
  defaults?: { color?: string };
}

/** The builder's regionLook, keyed by region name from saved part ids (`p<index>-<region>`). */
export function regionLook(parts: Record<string, PartOverride>, fabrics: Fabric[]): Partial<Record<GarmentRegion, RegionLook>> {
  const out: Partial<Record<GarmentRegion, RegionLook>> = {};
  for (const [id, o] of Object.entries(parts)) {
    const region = id.replace(/^p\d+-/, "") as GarmentRegion;
    const fabric = o?.material ? fabrics.find((f) => f.id === o.material) : null;
    const color = o?.color ?? fabric?.defaults?.color ?? null;
    const albedo = fabric?.thumbnail.endsWith("/thumbnail.webp") ? fabric.thumbnail.replace(/thumbnail\.webp$/, "baseColor.webp") : null;
    out[region] = { color, pattern: fabric && albedo ? { href: albedo, sizeCm: fabric.tileSizeCm, tint: fabric.tintable ? (o?.color ?? null) : null } : null };
  }
  return out;
}

/** Stage placement of flat units: screen = (ox + x·s, oy + y·s) with s px per cm. */
export interface FlatPlacement { s: number; ox: number; oy: number }

const parseViewBox = (vb: string) => vb.split(/[ ,]+/).map(Number) as [number, number, number, number];

/** Flat-unit box (cm, y down) → stage px under a placement. */
export const placeBox = (p: FlatPlacement, b: readonly [number, number, number, number]) => [p.ox + b[0] * p.s, p.oy + b[1] * p.s, b[2] * p.s, b[3] * p.s] as const;

const FILM_FLAT_VARS = {
  "--a-flat-w-outline": "2.6px",
  "--a-flat-w-seam": "1.6px",
  "--a-flat-w-stitch": "1.4px",
  "--a-flat-w-fold": "1.3px",
  "--a-flat-w-detail": "1.6px",
} as CSSProperties;

/** The product's flat of `spec`, placed on stage (no letterboxing: the svg box is exactly its viewBox × s). */
export function Flat({ spec, view = "front", look, place, style }: {
  spec: GarmentSpec; view?: "front" | "back"; look?: Partial<Record<GarmentRegion, RegionLook>>; place: FlatPlacement; style?: CSSProperties;
}) {
  const drawing = flatOf(spec, view);
  const [vx, vy, vw, vh] = parseViewBox(drawing.viewBox);
  return (
    <div style={{ position: "absolute", left: place.ox + vx * place.s, top: place.oy + vy * place.s, width: vw * place.s, height: vh * place.s, ...FILM_FLAT_VARS, ...style }}>
      <FlatSvg drawing={drawing} look={look} />
    </div>
  );
}

/**
 * The same flat as plain lines drawing themselves (p 0 → 1): silhouette first, then region boundaries, then details.
 * Paths come from the same drawing; only the stroke reveal is cinematic.
 */
export function FlatLines({ spec, view = "front", place, p, color = "var(--a-flat-line-inverse)", width = 2.2, style }: {
  spec: GarmentSpec; view?: "front" | "back"; place: FlatPlacement; p: number; color?: string; width?: number; style?: CSSProperties;
}) {
  const drawing = flatOf(spec, view) as ReturnType<typeof flatOf> & { silhouette?: string };
  const [vx, vy, vw, vh] = parseViewBox(drawing.viewBox);
  const sw = width / place.s;
  const seg = (a: number, b: number) => Math.min(1, Math.max(0, (p - a) / (b - a)));
  const outline = seg(0, 0.55), regions = seg(0.2, 0.8), details = seg(0.45, 1);
  const line = (d: string, k: string, q: number, w = sw, opacity = 1) => (
    <path key={k} d={d} pathLength={1} fill="none" stroke={color} strokeWidth={w} strokeLinejoin="round" strokeLinecap="round"
      strokeDasharray="1 1" strokeDashoffset={1 - q} opacity={q > 0 ? opacity : 0} />
  );
  return (
    <svg viewBox={drawing.viewBox} style={{ position: "absolute", left: place.ox + vx * place.s, top: place.oy + vy * place.s, width: vw * place.s, height: vh * place.s, overflow: "visible", ...style }}>
      {drawing.silhouette ? line(drawing.silhouette, "sil", outline, sw * 1.3) : null}
      {drawing.regions.map((r, i) => line(r.d, `r${i}`, regions, sw * 0.8, 0.9))}
      {drawing.details.filter((d) => d.kind !== "fold").map((d, i) => line(d.d, `d${i}`, details, sw * 0.6, 0.7))}
    </svg>
  );
}

/** drawFlat's box of a region (cm), for callouts and crops. */
export function regionBox(spec: GarmentSpec, region: GarmentRegion, view: "front" | "back" = "front") {
  const b = (flatOf(spec, view) as ReturnType<typeof flatOf> & { bbox?: Record<string, readonly [number, number, number, number]> }).bbox?.[region];
  return b ?? null;
}

/** One region's outline path (cm), to pulse it when it changes. */
export function regionPath(spec: GarmentSpec, region: GarmentRegion, view: "front" | "back" = "front") {
  return flatOf(spec, view).regions.find((r) => r.region === region)?.d ?? null;
}

export function viewBoxOf(spec: GarmentSpec, view: "front" | "back" = "front") {
  return parseViewBox(flatOf(spec, view).viewBox);
}
