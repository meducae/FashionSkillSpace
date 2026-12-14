/**
 * Placing MeasureSlider's stop names under their ticks. Pure and server-safe. OWNER: atelier-components.
 */

export interface StopLayout {
  /** Left edge of each name (px), clamped inside the track. */
  lefts: number[];
  /** Row of each name: 0 directly under the track, 1 below it (staggered when neighbours would touch). */
  rows: number[];
  rowCount: number;
}

/**
 * Names centred under their ticks (clamped to the track), on as few rows as possible (at most `maxRows`): a name
 * that would touch its neighbour on row 0 drops to row 1, and so on. Returns null when they can't fit; the caller
 * then shows chips. `centers` are tick positions in px, in ascending order; `widths` the names' widths.
 */
export function layoutStops(centers: readonly number[], widths: readonly number[], track: number, gap = 4, maxRows = 2): StopLayout | null {
  if (centers.length !== widths.length || track <= 0) return null;
  const lefts = centers.map((c, i) => Math.min(Math.max(c - widths[i] / 2, 0), Math.max(0, track - widths[i])));
  const rowEnds: number[] = Array.from({ length: maxRows }, () => Number.NEGATIVE_INFINITY);
  const rows: number[] = [];
  for (let i = 0; i < lefts.length; i++) {
    const row = rowEnds.findIndex((end) => lefts[i] >= end + gap);
    if (row === -1) return null;
    rows.push(row);
    rowEnds[row] = lefts[i] + widths[i];
  }
  return { lefts, rows, rowCount: rows.length ? Math.max(...rows) + 1 : 0 };
}
