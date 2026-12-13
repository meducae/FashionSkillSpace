"use client";
/**
 * A garment flat (drawFlat's drawing of a spec and a view) as SVG, to identity's spec (docs/design/flats.md):
 * calico toile and graphite ink, no shading; strokes in screen px (non-scaling) with the flat tokens' weights; each
 * region's ink follows its cloth (inverse ink on dark fills); fabric fills are the albedo map at its real tile size,
 * multiplied by the part colour when the fabric takes dye. Draw order: fills → folds → seams → stitches → hardware →
 * boundaries and silhouette → hover → focus → selected (halo, graphite frame, glacier core).
 *
 * "canvas": the editor's map of the garment. Regions are one Tab stop (roving, in GARMENT_REGIONS order; arrows move,
 * Enter/Space selects), named by the anatomy glossary; hover only for fine pointers. Fills never tint for state.
 * "mini": an option tile — cropped to the region the option changes (+35 %), that region solid in toile, the rest as
 * ghost lines.
 */
import { useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useTranslations } from "next-intl";
import { cx } from "@/ui/cx";
import { GARMENT_REGIONS, type GarmentRegion } from "@/contracts/garment";

/** drawFlat's output (src/garment, D-023). Units are cm. */
export interface FlatDrawing {
  viewBox: string;
  /** Closed paths, back to front (paint in order); paired parts are subpaths of one entry (`d` is their union). */
  regions: {
    region: GarmentRegion;
    d: string;
    /** The pieces of the region, each with its fabric grain (an SVG transform) when it isn't vertical (sleeves, cuffs). */
    pieces?: { d: string; transform?: string }[];
    /** Legacy single grain for the whole region. */
    transform?: string;
  }[];
  /** Depth shapes (inside back neck, inside of a V, hood lining), painted after the regions. */
  insides?: { region: GarmentRegion; d: string }[];
  details: { kind: string; d: string; /** The region the detail sits in (its ink follows that cloth). */ region?: GarmentRegion }[];
  /** The outer outline; without it each region's boundary is the outline. */
  silhouette?: string;
  /** drawFlat's box per region [x, y, w, h] (cm), for crops. */
  bbox?: Record<string, readonly [number, number, number, number]>;
}

/** How a region is dressed on the flat. */
export interface RegionLook {
  /** Flat colour (no fabric, or a non-tintable fabric's average colour for ink). */
  color?: string | null;
  /** The fabric's albedo map at its real size; `tint` multiplies it when the fabric takes dye. */
  pattern?: { href: string; sizeCm: number; tint?: string | null } | null;
}

export interface FlatSvgProps {
  drawing: FlatDrawing;
  variant?: "canvas" | "mini";
  selected?: GarmentRegion | null;
  /** Makes regions selectable (canvas). */
  onSelect?(region: GarmentRegion): void;
  /** Region hovered with a fine pointer (null when it leaves), for the name chip. */
  onHover?(region: GarmentRegion | null): void;
  look?: Partial<Record<GarmentRegion, RegionLook>>;
  /** Mini: the regions the option changes (solid); the crop follows them, or `focusBox` when given. */
  focus?: readonly GarmentRegion[];
  /** Mini: an explicit crop in drawing units [x, y, w, h] (e.g. the neckline of a collarless body). */
  focusBox?: readonly [number, number, number, number] | null;
  /**
   * Mini: the option's own construction lines (a side vent, its bar tack, the hem stitching), drawn over the regions at
   * the mini outline weight so a slit can't merge into the silhouette (flats.md §6).
   */
  marks?: FlatDrawing["details"];
  label?: string;
  className?: string;
}

/* ---------------- colour ---------------- */

function luminance(hex: string): number {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return 1;
  const n = parseInt(m[1]!, 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0]! + 0.7152 * ch[1]! + 0.0722 * ch[2]!;
}

/** Below 0.18 relative luminance a region takes calico ink (black and white ink have equal contrast there). */
const isDark = (look: RegionLook | undefined) => {
  const c = look?.pattern?.tint ?? look?.color;
  return !!c && luminance(c) < 0.18;
};

/* ---------------- geometry ---------------- */

/** Bounding box of absolute path data (control points included: a slightly generous box, fine for cropping). */
export function pathBox(d: string): [number, number, number, number] | null {
  const nums = d.match(/-?\d*\.?\d+(?:e-?\d+)?/gi)?.map(Number) ?? [];
  if (nums.length < 2) return null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i + 1 < nums.length; i += 2) {
    const x = nums[i]!, y = nums[i + 1]!;
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  return [x0, y0, x1 - x0, y1 - y0];
}

function unionBox(boxes: ([number, number, number, number] | null)[]): [number, number, number, number] | null {
  const bs = boxes.filter((b): b is [number, number, number, number] => !!b);
  if (bs.length === 0) return null;
  const x0 = Math.min(...bs.map((b) => b[0])), y0 = Math.min(...bs.map((b) => b[1]));
  const x1 = Math.max(...bs.map((b) => b[0] + b[2])), y1 = Math.max(...bs.map((b) => b[1] + b[3]));
  return [x0, y0, x1 - x0, y1 - y0];
}

/** The mini tile's viewBox: the focus box plus 35 % on each side, squared so it fits the tile centred. */
function miniViewBox(box: [number, number, number, number]): string {
  const [x, y, w, h] = box;
  const side = Math.max(w, h) * 1.7;
  return `${x + w / 2 - side / 2} ${y + h / 2 - side / 2} ${side} ${side}`;
}

/* ---------------- strokes ---------------- */

const NS = { vectorEffect: "non-scaling-stroke" } as const;
const ink = (dark: boolean) => (dark ? "var(--a-flat-line-inverse)" : "var(--a-flat-line)");

function Detail({ kind, d, dark }: { kind: string; d: string; dark: boolean }) {
  const color = ink(dark);
  switch (kind) {
    case "fold":
      return <path d={d} fill="none" stroke={color} strokeLinecap="round" style={{ ...NS, strokeWidth: "var(--a-flat-w-fold)", opacity: "var(--a-flat-fold-opacity)" }} />;
    case "stitch":
      return <path d={d} fill="none" stroke={color} strokeLinecap="butt" style={{ ...NS, strokeWidth: "var(--a-flat-w-stitch)", strokeDasharray: "var(--a-flat-dash-stitch)" }} />;
    case "button":
      return <path d={d} fill="var(--a-flat-hardware)" stroke={color} style={{ ...NS, strokeWidth: "var(--a-flat-w-detail)" }} />;
    case "zip":
      return (
        <>
          <path d={d} fill="none" stroke={color} style={{ ...NS, strokeWidth: "var(--a-flat-w-detail)" }} />
          <path d={d} fill="none" stroke="var(--a-flat-hardware)" style={{ ...NS, strokeWidth: 3, strokeDasharray: "1 1" }} />
        </>
      );
    default: // seam and anything new: a construction line
      return <path d={d} fill="none" stroke={color} style={{ ...NS, strokeWidth: "var(--a-flat-w-seam)" }} />;
  }
}

/* ---------------- component ---------------- */

export function FlatSvg({ drawing, variant = "canvas", selected = null, onSelect, onHover, look, focus = [], focusBox, marks, label, className }: FlatSvgProps) {
  const t = useTranslations("garment");
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const interactive = variant === "canvas" && !!onSelect;
  const [hovered, setHovered] = useState<GarmentRegion | null>(null);
  const [focused, setFocused] = useState<GarmentRegion | null>(null);
  const refs = useRef(new Map<GarmentRegion, SVGPathElement>());

  // Regions in GARMENT_REGIONS order: the roving focus order.
  const ordered = useMemo(
    () => [...drawing.regions].sort((a, b) => GARMENT_REGIONS.indexOf(a.region) - GARMENT_REGIONS.indexOf(b.region)),
    [drawing.regions],
  );
  const tabRegion = (selected && ordered.some((r) => r.region === selected) ? selected : ordered[0]?.region) ?? null;
  const dark = (region: GarmentRegion | undefined) => (region ? isDark(look?.[region]) : false);

  const viewBox = useMemo(() => {
    if (variant !== "mini") return drawing.viewBox;
    const box = focusBox ?? unionBox(drawing.regions.filter((r) => focus.includes(r.region)).map((r) => pathBox(r.d)));
    return box ? miniViewBox(box as [number, number, number, number]) : drawing.viewBox;
  }, [variant, drawing, focus, focusBox]);

  const onKey = (e: KeyboardEvent, region: GarmentRegion) => {
    const i = ordered.findIndex((r) => r.region === region);
    let next: GarmentRegion | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = ordered[(i + 1) % ordered.length]?.region ?? null;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = ordered[(i - 1 + ordered.length) % ordered.length]?.region ?? null;
    else if (e.key === "Home") next = ordered[0]?.region ?? null;
    else if (e.key === "End") next = ordered[ordered.length - 1]?.region ?? null;
    else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelect?.(region);
      return;
    } else return;
    e.preventDefault();
    if (next) refs.current.get(next)?.focus();
  };

  const fillOf = (region: GarmentRegion) => {
    const l = look?.[region];
    if (variant === "mini") return l?.pattern?.tint ?? l?.color ?? (region === "lining" ? "var(--a-flat-toile-shade)" : "var(--a-flat-toile)");
    if (l?.pattern) return `url(#${uid}-p-${region}-0)`;
    if (l?.color) return l.color;
    if (region === "hardware") return "var(--a-flat-hardware)";
    return region === "lining" ? "var(--a-flat-toile-shade)" : "var(--a-flat-toile)";
  };

  if (variant === "mini") {
    // Context in ghost lines, the option's region solid with a graphite outline: the eye goes to what changes.
    return (
      <svg viewBox={viewBox} aria-hidden className={cx("block h-full w-full", className)}>
        {drawing.regions
          .filter((r) => !focus.includes(r.region))
          .map(({ region, d }) => (
            <path key={`g-${region}`} d={d} fill="none" stroke="var(--a-flat-ghost)" style={{ ...NS, strokeWidth: "var(--a-flat-w-seam-mini)" }} />
          ))}
        {drawing.regions
          .filter((r) => focus.includes(r.region))
          .map(({ region, d }) => (
            <path
              key={`f-${region}`}
              d={d}
              fill={fillOf(region)}
              stroke={ink(dark(region))}
              strokeLinejoin="round"
              style={{ ...NS, strokeWidth: "var(--a-flat-w-outline-mini)" }}
            />
          ))}
        {marks?.map((m, i) => (
          <path
            key={`m-${i}`}
            d={m.d}
            fill="none"
            stroke={ink(dark(m.region))}
            strokeLinecap={m.kind === "stitch" ? "butt" : "round"}
            style={{
              ...NS,
              strokeWidth: "var(--a-flat-w-outline-mini)",
              ...(m.kind === "stitch" ? { strokeDasharray: "var(--a-flat-dash-stitch)" } : {}),
            }}
          />
        ))}
      </svg>
    );
  }

  return (
    <svg
      viewBox={viewBox}
      role={interactive ? "group" : "img"}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cx("block h-full w-full overflow-visible", className)}
      onPointerLeave={() => {
        setHovered(null);
        onHover?.(null);
      }}
    >
      <defs>
        {drawing.regions.flatMap(({ region, transform, pieces }) => {
          const p = look?.[region]?.pattern;
          if (!p) return [];
          const grains = pieces?.length ? pieces.map((piece) => piece.transform) : [transform];
          return grains.map((grain, i) => (
            <pattern key={`${region}-${i}`} id={`${uid}-p-${region}-${i}`} patternUnits="userSpaceOnUse" width={p.sizeCm} height={p.sizeCm} patternTransform={grain}>
              <image href={p.href} width={p.sizeCm} height={p.sizeCm} preserveAspectRatio="none" />
            </pattern>
          ));
        })}
      </defs>

      {/* Fills: per piece when the fabric's grain follows each piece (a sleeve's axis), then the dye over the maps. */}
      {drawing.regions.map(({ region, d, pieces }) =>
        look?.[region]?.pattern && pieces?.length ? (
          <g key={`fill-${region}`}>
            {pieces.map((piece, i) => (
              <path key={i} d={piece.d} fill={`url(#${uid}-p-${region}-${i})`} stroke="none" />
            ))}
          </g>
        ) : (
          <path key={`fill-${region}`} d={d} fill={fillOf(region)} stroke="none" />
        ),
      )}
      {drawing.regions.map(({ region, d }) => {
        const tint = look?.[region]?.pattern?.tint;
        return tint ? <path key={`tint-${region}`} d={d} fill={tint} style={{ mixBlendMode: "multiply" }} /> : null;
      })}

      {/* Insides (depth): toile-shade on toile, else the region's cloth under a 12 % ink veil; seam-weight edge in its ink. */}
      {drawing.insides?.map(({ region, d }, i) => {
        const l = look?.[region];
        const cloth = l?.pattern || l?.color;
        return (
          <g key={`inside-${region}-${i}`} className="pointer-events-none">
            <path d={d} fill={cloth ? fillOf(region) : "var(--a-flat-toile-shade)"} stroke="none" />
            {l?.pattern?.tint && <path d={d} fill={l.pattern.tint} stroke="none" style={{ mixBlendMode: "multiply" }} />}
            {cloth && <path d={d} fill="var(--a-flat-line)" fillOpacity={0.12} stroke="none" />}
            <path d={d} fill="none" stroke={ink(dark(region))} style={{ ...NS, strokeWidth: "var(--a-flat-w-seam)" }} />
          </g>
        );
      })}

      {/* Construction, in the draw order of the spec; ink follows the region each detail sits in. */}
      <g className="pointer-events-none">
        {(["fold", "seam", "stitch", "button", "zip"] as const).flatMap((kind) =>
          drawing.details
            .filter((x) => (kind === "seam" ? !["fold", "stitch", "button", "zip"].includes(x.kind) : x.kind === kind))
            .map((x, i) => <Detail key={`${kind}-${i}`} kind={x.kind} d={x.d} dark={dark(x.region)} />),
        )}
      </g>

      {/* Region boundaries (the targets) in paint order, back to front, so an overlapping part (a collar over the body)
          takes the pointer where it is on top. Keyboard order is GARMENT_REGIONS order (onKey), not paint order. */}
      {drawing.regions.map(({ region, d }) => (
        <path
          key={`edge-${region}`}
          ref={(el) => {
            if (el) refs.current.set(region, el);
            else refs.current.delete(region);
          }}
          d={d}
          fill="transparent"
          stroke={ink(dark(region))}
          strokeLinejoin="round"
          style={{ ...NS, strokeWidth: "var(--a-flat-w-seam)" }}
          role={interactive ? "button" : undefined}
          tabIndex={interactive ? (region === tabRegion ? 0 : -1) : undefined}
          aria-label={interactive ? t(`regions.${region}` as never) : undefined}
          aria-pressed={interactive ? region === selected : undefined}
          onClick={interactive ? () => onSelect!(region) : undefined}
          onKeyDown={interactive ? (e) => onKey(e, region) : undefined}
          onFocus={interactive ? () => setFocused(region) : undefined}
          onBlur={interactive ? () => setFocused((f) => (f === region ? null : f)) : undefined}
          onPointerEnter={
            interactive
              ? (e) => {
                  if (e.pointerType !== "mouse" && e.pointerType !== "pen") return; // touch has no hover
                  setHovered(region);
                  onHover?.(region);
                }
              : undefined
          }
          // Off a region (a gap between parts, or the stage) nothing is hovered: the outline and the chip clear together;
          // entering the next region (its pointerenter follows this leave) sets them again, from the same element.
          onPointerLeave={
            interactive
              ? () => {
                  setHovered((h) => (h === region ? null : h));
                  onHover?.(null);
                }
              : undefined
          }
          className={cx("outline-none", interactive && "cursor-pointer")}
        />
      ))}
      {drawing.silhouette && (
        <path d={drawing.silhouette} fill="none" stroke="var(--a-flat-line)" strokeLinejoin="round" className="pointer-events-none" style={{ ...NS, strokeWidth: "var(--a-flat-w-outline)" }} />
      )}

      {/* States: hover, then focus ring under the selected halo and outline. Fills never tint. */}
      <g className="pointer-events-none">
        {hovered && hovered !== selected &&
          drawing.regions
            .filter((r) => r.region === hovered)
            .map(({ d }) => (
              <path key="hover" d={d} fill="none" stroke="var(--a-flat-hover)" style={{ ...NS, strokeWidth: "calc(var(--a-flat-w-seam) + 0.5px)" }} className="motion-safe:transition-[stroke] motion-safe:duration-(--a-dur-1)" />
            ))}
        {focused &&
          drawing.regions
            .filter((r) => r.region === focused)
            .map(({ d }) => <path key="focus" d={d} fill="none" stroke="var(--a-focus)" style={{ ...NS, strokeWidth: "var(--a-flat-w-focus)" }} />)}
        {selected &&
          drawing.regions
            .filter((r) => r.region === selected)
            .map(({ d }) => (
              // Three strokes: halo, a graphite frame (glacier alone is 1.5:1 on toile), then the glacier core.
              <g key="selected">
                <path d={d} fill="none" stroke="var(--a-flat-halo)" strokeLinejoin="round" style={{ ...NS, strokeWidth: "var(--a-flat-w-halo)" }} />
                <path d={d} fill="none" stroke="var(--a-flat-line)" strokeLinejoin="round" style={{ ...NS, strokeWidth: "var(--a-flat-w-frame)" }} />
                <path d={d} fill="none" stroke="var(--a-flat-selected)" strokeLinejoin="round" style={{ ...NS, strokeWidth: "var(--a-flat-w-selected)" }} />
              </g>
            ))}
      </g>
    </svg>
  );
}
