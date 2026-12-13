/**
 * drawFlat (src/garment) with a small cache: the options panel draws every option of a group (one spec each), and the
 * canvas redraws on every slider step, so the same spec is asked for many times while a person decides.
 */
import { drawFlat } from "@/garment";
import type { GarmentSpec } from "@/contracts/garment";
import type { FlatDrawing } from "./FlatSvg";

const cache = new Map<string, FlatDrawing>();
const SIZE = 64;

export function flatOf(spec: GarmentSpec, view: "front" | "back"): FlatDrawing {
  const key = `${view}:${JSON.stringify(spec)}`;
  const hit = cache.get(key);
  if (hit) {
    cache.delete(key);
    cache.set(key, hit);
    return hit;
  }
  const drawing = drawFlat(spec, view) as FlatDrawing;
  cache.set(key, drawing);
  if (cache.size > SIZE) cache.delete(cache.keys().next().value!);
  return drawing;
}

/** The front view, the one option tiles use. */
export const frontFlat = (spec: GarmentSpec) => flatOf(spec, "front");
