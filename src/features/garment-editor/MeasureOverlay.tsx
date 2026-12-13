"use client";
/**
 * The measure overlay (docs/design/flats.md §8): while a measure slider moves, a dimension line on the flat — 1 px in
 * the selection colour with end ticks, 1.5 cm outside the SILHOUETTE (beyond the sleeves) — and its value in a
 * surface-2 mono pill 8 px beside the line's midpoint ("80 cm"). The line is drawn in the flat's own coordinates
 * (cm); the pill is HTML, placed by mapping the midpoint through the same viewBox fit the SVG uses (an SVG label would
 * scale with the drawing). Positions come from drawFlat's region boxes; values from the spec (lengths) or
 * measurementsFor (chest and hem girths).
 */
import { useLayoutEffect, useRef, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { measurementsFor } from "@/garment";
import type { GarmentSpec } from "@/contracts/garment";
import type { FlatDrawing } from "./FlatSvg";
import type { MeasurePath } from "./model";

type Box = readonly [number, number, number, number];
const OUT = 1.5; // cm outside the silhouette

interface Line {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  value: number;
}

function union(boxes: (Box | undefined)[]): Box | null {
  const bs = boxes.filter((b): b is Box => !!b);
  if (bs.length === 0) return null;
  const x0 = Math.min(...bs.map((b) => b[0])), y0 = Math.min(...bs.map((b) => b[1]));
  const x1 = Math.max(...bs.map((b) => b[0] + b[2])), y1 = Math.max(...bs.map((b) => b[1] + b[3]));
  return [x0, y0, x1 - x0, y1 - y0];
}

/** The dimension line for a measure, in drawing units. */
export function lineFor(path: MeasurePath, spec: GarmentSpec, drawing: FlatDrawing): Line | null {
  const boxes = drawing.bbox ?? {};
  const body = boxes.body as Box | undefined;
  const sleeves = boxes.sleeves as Box | undefined;
  const all = union(Object.values(boxes) as Box[]);
  if (!body || !all) return null;
  const [x, y, w, h] = body;
  const [ax, ay, aw, ah] = all;
  switch (path) {
    case "body.length":
      // Beside the whole garment (beyond the sleeve), spanning the body's own height.
      return { x1: ax + aw + OUT, y1: y, x2: ax + aw + OUT, y2: y + h, value: spec.body.length };
    case "body.ease": {
      // Across the chest, just above the garment's top edge: the chest width, not a line through the cloth.
      return { x1: x, y1: ay - OUT, x2: x + w, y2: ay - OUT, value: measurementsFor(spec).chest };
    }
    case "body.flare":
      return { x1: x, y1: ay + ah + OUT, x2: x + w, y2: ay + ah + OUT, value: measurementsFor(spec).hem };
    case "sleeve.length":
      return sleeves ? { x1: ax - OUT, y1: sleeves[1], x2: ax - OUT, y2: sleeves[1] + sleeves[3], value: spec.sleeve.length } : null;
    default:
      return null;
  }
}

/** Where a drawing point lands in a box of size w×h, for an SVG with this viewBox and the default xMidYMid meet. */
function toPx(vb: number[], size: { w: number; h: number }, px: number, py: number) {
  const [vx = 0, vy = 0, vw = 1, vh = 1] = vb;
  const s = Math.min(size.w / vw, size.h / vh);
  return { x: (size.w - vw * s) / 2 + (px - vx) * s, y: (size.h - vh * s) / 2 + (py - vy) * s };
}

export function MeasureOverlay({ drawing, spec, path, fading }: { drawing: FlatDrawing; spec: GarmentSpec; path: MeasurePath; fading?: boolean }) {
  const t = useTranslations("garment");
  const format = useFormatter();
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      if (entry) setSize({ w: entry.contentRect.width, h: entry.contentRect.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const line = lineFor(path, spec, drawing);
  if (!line) return null;
  const vertical = line.x1 === line.x2;
  const text = t("unit", { value: format.number(line.value, { maximumFractionDigits: 1 }) });
  const NS = { vectorEffect: "non-scaling-stroke" } as const;
  const mid = size ? toPx(drawing.viewBox.split(/[\s,]+/).map(Number), size, (line.x1 + line.x2) / 2, (line.y1 + line.y2) / 2) : null;
  const opacity = fading ? "opacity-0" : "opacity-100";
  return (
    <div ref={box} aria-hidden className={`pointer-events-none absolute inset-0 transition-opacity duration-[600ms] ${opacity}`}>
      <svg viewBox={drawing.viewBox} className="absolute inset-0 h-full w-full overflow-visible">
        <line x1={line.x1} y1={line.y1} x2={line.x2} y2={line.y2} stroke="var(--a-flat-selected)" style={{ ...NS, strokeWidth: 1 }} />
        {[0, 1].map((i) => {
          const px = i ? line.x2 : line.x1;
          const py = i ? line.y2 : line.y1;
          return vertical ? (
            <line key={i} x1={px - 0.8} y1={py} x2={px + 0.8} y2={py} stroke="var(--a-flat-selected)" style={{ ...NS, strokeWidth: 1 }} />
          ) : (
            <line key={i} x1={px} y1={py - 0.8} x2={px} y2={py + 0.8} stroke="var(--a-flat-selected)" style={{ ...NS, strokeWidth: 1 }} />
          );
        })}
      </svg>
      {/* The value 8 px beside the line's midpoint: to its right for a vertical line, below a horizontal one. */}
      {mid && (
        <span
          className="absolute rounded-pill bg-surface-2 px-2 py-0.5 font-mono text-ui-xs whitespace-nowrap text-ink"
          style={
            vertical
              ? { left: mid.x + 8, top: mid.y, transform: "translateY(-50%)" }
              : { left: mid.x, top: mid.y + 8, transform: "translateX(-50%)" }
          }
        >
          {text}
        </span>
      )}
    </div>
  );
}
