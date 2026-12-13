"use client";
/**
 * Undo / redo over a garment spec, shared by the design builder (/create) and the studio's Edit design.
 * `preview` follows a drag (no history entry); `commit` closes the gesture as ONE undo step (or records a click).
 */
import { useCallback, useRef, useState } from "react";
import type { GarmentSpec } from "@/contracts/garment";
import { emptyHistory, pushHistory, redoHistory, undoHistory, type SpecHistory } from "./model";

const same = (a: GarmentSpec, b: GarmentSpec) => JSON.stringify(a) === JSON.stringify(b);

export interface SpecHistoryApi {
  /** A step of a continuous gesture (slider drag): shown, not yet recorded. */
  preview(next: GarmentSpec): void;
  /** A finished change: recorded once, from where the gesture started. */
  commit(next: GarmentSpec): void;
  undo(): void;
  redo(): void;
  /** Forget the history (e.g. after the spec was applied to the 3D garment and saved). */
  reset(): void;
  canUndo: boolean;
  canRedo: boolean;
}

export function useSpecHistory(spec: GarmentSpec, onChange: (spec: GarmentSpec) => void): SpecHistoryApi {
  const [history, setHistory] = useState<SpecHistory>(emptyHistory);
  // The spec when the current gesture began (null: no gesture in progress).
  const gestureStart = useRef<GarmentSpec | null>(null);

  const preview = useCallback(
    (next: GarmentSpec) => {
      if (!gestureStart.current) gestureStart.current = spec;
      onChange(next);
    },
    [spec, onChange],
  );

  const commit = useCallback(
    (next: GarmentSpec) => {
      const before = gestureStart.current ?? spec;
      gestureStart.current = null;
      if (!same(before, next)) setHistory((h) => pushHistory(h, before));
      onChange(next);
    },
    [spec, onChange],
  );

  const undo = useCallback(() => {
    const r = undoHistory(history, spec);
    if (!r) return;
    gestureStart.current = null;
    setHistory(r.history);
    onChange(r.spec);
  }, [history, spec, onChange]);

  const redo = useCallback(() => {
    const r = redoHistory(history, spec);
    if (!r) return;
    gestureStart.current = null;
    setHistory(r.history);
    onChange(r.spec);
  }, [history, spec, onChange]);

  const reset = useCallback(() => {
    gestureStart.current = null;
    setHistory(emptyHistory());
  }, []);

  return { preview, commit, undo, redo, reset, canUndo: history.past.length > 0, canRedo: history.future.length > 0 };
}
