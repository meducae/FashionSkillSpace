/**
 * Display-only adjustments between saved design states and the 3D engine. Saved states are never rewritten.
 *
 * QA-040: the library dress form is drawn only when the engine reports it fitted inside this garment
 * (`ViewportApi.hasFittedMannequin`); otherwise `presentation.mannequin` is ignored for display.
 */
import type { DesignState } from "@/contracts/design-state";

const cache = new WeakMap<DesignState, DesignState>();

/** The state as the viewport should draw it. Stable identity per input, so the engine does not re-apply the look. */
export function forDisplay(state: DesignState, mannequinFits: boolean): DesignState {
  if (mannequinFits || !state.presentation.mannequin) return state;
  let shown = cache.get(state);
  if (!shown) {
    shown = { ...state, presentation: { ...state.presentation, mannequin: false } };
    cache.set(state, shown);
  }
  return shown;
}
