/**
 * Undo/redo for the working design state (pure, immutable).
 *
 * Snapshots, not inverse ops: a DesignState is a few KB, and snapshots make undo exact for every kind of
 * edit (fabric, colour, sliders, accessories, presentation) without per-op inverse logic.
 *
 * Continuous gestures (slider drags, colour-area drags, number scrubbing) pass a `key`: consecutive pushes with
 * the same key inside `windowMs` replace the top entry instead of adding one, so one drag = one undo step.
 * `seal()` ends a gesture explicitly (pointer up), so the next change starts a new step even with the same key.
 */
import type { DesignState } from "@/contracts/design-state";
import { stableStringify } from "@/lib/design-state";

export const HISTORY_LIMIT = 100;
export const COALESCE_WINDOW_MS = 1200;

export interface History {
  readonly past: readonly DesignState[];
  readonly present: DesignState;
  readonly future: readonly DesignState[];
  /** Coalescing key of the last push (null after seal/undo/redo/reset). */
  readonly lastKey: string | null;
  readonly lastAt: number;
}

export function createHistory(initial: DesignState): History {
  return { past: [], present: initial, future: [], lastKey: null, lastAt: 0 };
}

export function statesEqual(a: DesignState, b: DesignState): boolean {
  return a === b || stableStringify(a) === stableStringify(b);
}

export interface PushOptions {
  /** Coalescing key for continuous gestures, e.g. `part:p0-shell:roughness`. */
  key?: string | null;
  now?: number;
  windowMs?: number;
}

export function push(history: History, next: DesignState, opts: PushOptions = {}): History {
  if (statesEqual(history.present, next)) return history;
  const now = opts.now ?? Date.now();
  const key = opts.key ?? null;
  const windowMs = opts.windowMs ?? COALESCE_WINDOW_MS;
  const coalesce = key !== null && history.lastKey === key && now - history.lastAt <= windowMs;

  if (coalesce) {
    // Replace the in-progress step. If the gesture returned to where it started, drop the step entirely.
    const start = history.past[history.past.length - 1];
    if (start && statesEqual(start, next)) {
      return { past: history.past.slice(0, -1), present: start, future: [], lastKey: null, lastAt: now };
    }
    return { ...history, present: next, future: [], lastAt: now };
  }

  const past = [...history.past, history.present];
  if (past.length > HISTORY_LIMIT) past.splice(0, past.length - HISTORY_LIMIT);
  return { past, present: next, future: [], lastKey: key, lastAt: now };
}

/** End the current gesture so the next push starts a new undo step. */
export function seal(history: History): History {
  return history.lastKey === null ? history : { ...history, lastKey: null };
}

export function canUndo(history: History): boolean {
  return history.past.length > 0;
}

export function canRedo(history: History): boolean {
  return history.future.length > 0;
}

export function undo(history: History): History {
  if (!canUndo(history)) return history;
  const previous = history.past[history.past.length - 1]!;
  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future],
    lastKey: null,
    lastAt: 0,
  };
}

export function redo(history: History): History {
  if (!canRedo(history)) return history;
  const [next, ...rest] = history.future;
  return {
    past: [...history.past, history.present],
    present: next!,
    future: rest,
    lastKey: null,
    lastAt: 0,
  };
}

/** Replace the working state without an undo step (e.g. switching alternative, adopting a server draft). */
export function reset(state: DesignState): History {
  return createHistory(state);
}
