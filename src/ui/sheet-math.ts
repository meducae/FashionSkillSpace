/**
 * Bottom-sheet geometry, pure and server-safe. OWNER: atelier-components.
 * Heights are measured from the sheet's bottom edge; "up" is positive.
 */

/** 0–1 = fraction of the container height · >1 = pixels · "content" = the sheet's natural height. */
export type SnapPoint = number | "content";

/**
 * Snap points → pixel heights, in the order given (indices stay aligned with the prop), each clamped to the
 * height actually available (the container above the on-screen keyboard, minus the top gap).
 */
export function resolveSnaps(
  points: readonly SnapPoint[],
  container: number,
  available: number,
  content: number,
): number[] {
  return points.map((p) => {
    const px = p === "content" ? content : p <= 1 ? p * container : p;
    return Math.round(Math.max(0, Math.min(px, available)));
  });
}

/**
 * Where a released drag settles: the snap nearest to the position projected 200 ms ahead at the release velocity,
 * or -1 to dismiss (pulled or flung well below the lowest snap). `velocity` is px/ms, positive when growing.
 */
export function pickSnap(height: number, velocity: number, snaps: readonly number[], dismissible: boolean): number {
  if (snaps.length === 0) return -1;
  const projected = height + velocity * 200;
  const lowest = Math.min(...snaps);
  if (dismissible && (projected < lowest * 0.5 || (height < lowest - 8 && velocity < -0.3))) return -1;
  let best = 0;
  let bestDistance = Number.POSITIVE_INFINITY;
  snaps.forEach((s, i) => {
    const d = Math.abs(s - projected);
    if (d < bestDistance) {
      best = i;
      bestDistance = d;
    }
  });
  return best;
}

/**
 * The height shown while dragging. Past the highest snap (or below the lowest one when the sheet cannot be
 * dismissed) movement is damped to a quarter, so the sheet resists instead of stopping dead.
 */
export function dragHeight(raw: number, snaps: readonly number[], available: number, dismissible: boolean): number {
  if (snaps.length === 0) return Math.max(0, raw);
  const highest = Math.max(...snaps);
  const lowest = Math.min(...snaps);
  if (raw > highest) return Math.min(available, highest + (raw - highest) * 0.25);
  if (raw < lowest && !dismissible) return lowest - (lowest - raw) * 0.25;
  return Math.max(0, raw);
}

/** Release velocity (px/ms, positive = up) from recent pointer samples, ignoring samples older than 100 ms. */
export function releaseVelocity(samples: readonly { t: number; y: number }[]): number {
  if (samples.length < 2) return 0;
  const last = samples[samples.length - 1];
  let first = samples[0];
  for (const s of samples) {
    if (last.t - s.t <= 100) {
      first = s;
      break;
    }
  }
  const dt = last.t - first.t;
  return dt > 0 ? (first.y - last.y) / dt : 0;
}

export interface SheetGeometryInput {
  /** true: fixed over the layout viewport; false: absolute inside `container`. */
  portal: boolean;
  /** window.innerHeight (the layout viewport). */
  layoutHeight: number;
  /** window.visualViewport, or null where unsupported. */
  visual: { offsetTop: number; height: number; scale: number } | null;
  /** The positioned host's client rect (inline sheets). */
  container?: { top: number; bottom: number; height: number };
  /** env(safe-area-inset-top) in px. */
  safeTop: number;
  /** Space kept above the sheet at its tallest, and the floating gap under it. */
  topGap: number;
  gap: number;
}

export interface SheetGeometry {
  /** Height snap fractions refer to. */
  container: number;
  /** How far the sheet must rise above the container's bottom edge to clear the on-screen keyboard. */
  inset: number;
  /** The tallest the sheet may be. */
  available: number;
}

/**
 * Where a bottom sheet may sit. Only the on-screen keyboard (more than 80 px of the layout viewport hidden at the
 * bottom while not pinch-zoomed) lifts it; an inline container that merely extends below the fold does not.
 */
export function sheetGeometry(input: SheetGeometryInput): SheetGeometry {
  const { portal, layoutHeight, visual, container, safeTop, topGap, gap } = input;
  const zoomed = !visual || visual.scale > 1.01;
  const hidden = zoomed ? 0 : layoutHeight - (visual.offsetTop + visual.height);
  const keyboard = hidden > 80 ? hidden : 0;
  if (portal || !container) {
    const inset = keyboard;
    const room = layoutHeight - inset - Math.max(safeTop, zoomed ? 0 : visual.offsetTop);
    return { container: Math.round(layoutHeight), inset: Math.round(inset), available: Math.max(0, Math.round(room - topGap - gap)) };
  }
  const inset = keyboard ? Math.max(0, Math.min(container.bottom, layoutHeight) - (layoutHeight - keyboard)) : 0;
  const room = container.height - inset;
  return { container: Math.round(container.height), inset: Math.round(inset), available: Math.max(0, Math.round(room - topGap - gap)) };
}
