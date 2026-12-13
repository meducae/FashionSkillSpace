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
