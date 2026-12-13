/**
 * Label scrubbing maths for NumberField — OWNER: atelier-components. Pure, unit-tested (scrub.test.ts).
 *
 * Dragging horizontally on a field's label changes its value like in Figma/Blender:
 *   normal        1 step per `pixelsPerStep` px (default 2)
 *   coarse ⇧      10 steps per `pixelsPerStep` px
 *   fine   ⌥/Alt  1 step per 10 × `pixelsPerStep` px
 * Values always land on the field's step grid (anchored at minValue, else 0) so they agree with what RAC
 * NumberField displays and commits, and are rounded to the step's precision (no 0.30000000000000004).
 */

export type ScrubMode = "normal" | "coarse" | "fine";

export interface ScrubOptions {
  step?: number;
  minValue?: number;
  maxValue?: number;
  pixelsPerStep?: number;
  mode?: ScrubMode;
}

/** Pixels of travel before a press on the label becomes a scrub (a click still focuses the input). */
export const SCRUB_THRESHOLD_PX = 3;

export function scrubModeFromModifiers(e: { shiftKey: boolean; altKey: boolean }): ScrubMode {
  if (e.shiftKey) return "coarse";
  if (e.altKey) return "fine";
  return "normal";
}

/** Number of decimal places needed to represent `n` exactly as written (0.01 → 2, 1e-7 → 7, 5 → 0). */
export function decimalsOf(n: number): number {
  if (!Number.isFinite(n)) return 0;
  const s = String(Math.abs(n));
  const exp = s.match(/e-(\d+)$/);
  if (exp) {
    const mantissa = s.slice(0, s.indexOf("e"));
    const dot = mantissa.indexOf(".");
    return Number(exp[1]) + (dot === -1 ? 0 : mantissa.length - dot - 1);
  }
  const dot = s.indexOf(".");
  return dot === -1 ? 0 : s.length - dot - 1;
}

function roundTo(value: number, decimals: number): number {
  const d = Math.min(decimals, 15);
  return Number(value.toFixed(d));
}

/** Snap to the step grid anchored at `base`, rounded to the grid's precision. */
export function snapToStep(value: number, step: number, base = 0): number {
  const decimals = Math.max(decimalsOf(step), decimalsOf(base));
  return roundTo(base + Math.round((value - base) / step) * step, decimals);
}

export function clamp(value: number, min?: number, max?: number): number {
  let v = value;
  if (min != null && Number.isFinite(min) && v < min) v = min;
  if (max != null && Number.isFinite(max) && v > max) v = max;
  return v;
}

/**
 * The value after scrubbing `deltaPx` horizontally from `startValue` (both measured from the scrub anchor).
 * A NaN start (empty field) starts from minValue, else 0.
 */
export function scrubValue(startValue: number, deltaPx: number, opts: ScrubOptions = {}): number {
  const step = opts.step != null && opts.step > 0 ? opts.step : 1;
  const ppx = opts.pixelsPerStep != null && opts.pixelsPerStep > 0 ? opts.pixelsPerStep : 2;
  const mode = opts.mode ?? "normal";
  const base = opts.minValue != null && Number.isFinite(opts.minValue) ? opts.minValue : 0;
  const start = Number.isFinite(startValue) ? startValue : base;

  const stepsPerPx = mode === "coarse" ? 10 / ppx : mode === "fine" ? 1 / (ppx * 10) : 1 / ppx;
  // Round toward zero so a scrub never jumps a step before the pointer has travelled far enough.
  const steps = Math.trunc(deltaPx * stepsPerPx);
  const moved = snapToStep(start, step, base) + steps * step;
  return clamp(snapToStep(moved, step, base), opts.minValue, opts.maxValue);
}
