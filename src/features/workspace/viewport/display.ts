/**
 * Display-only adjustments between saved design states and the 3D engine. Saved states are never rewritten.
 *
 * QA-040: the engine places the library dress form at its native transform without fitting it to the garment, so it
 * cuts through the piece. Until codex-engine fits it, the form is not offered and never rendered. Flip to true then.
 */
import type { DesignState } from "@/contracts/design-state";

export const DRESS_FORM_AVAILABLE = false;

const cache = new WeakMap<DesignState, DesignState>();

/** The state as the viewport should draw it. Stable identity per input, so the engine does not re-apply the look. */
export function forDisplay(state: DesignState): DesignState {
  if (DRESS_FORM_AVAILABLE || !state.presentation.mannequin) return state;
  let shown = cache.get(state);
  if (!shown) {
    shown = { ...state, presentation: { ...state.presentation, mannequin: false } };
    cache.set(state, shown);
  }
  return shown;
}
