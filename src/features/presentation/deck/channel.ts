/**
 * Audience window ↔ presenter view protocol (D-021). BroadcastChannel is same-origin only; messages are validated
 * before use and navigation is limited to the presentation and the demo steps.
 */
export const CHANNEL = "atelier-presentation";

export const SLIDE_COUNT = 8;
/**
 * Script targets per slide in seconds (docs/product/presentation-script.uz.md): 285 s of a 300 s slot, 15 s reserve.
 * Slides 4–6 are the live demo in the product (45 + 40 + 30 s).
 */
export const SLIDE_TARGETS = [15, 35, 30, 45, 40, 30, 50, 40] as const;

export type DeckMessage =
  | { type: "state"; index: number }
  | { type: "hello" }
  | { type: "goto"; index: number }
  | { type: "next" }
  | { type: "prev" }
  | { type: "navigate"; href: string };

const SAFE_HREF = /^\/(presentation(#[1-8])?|demo\/step\/[a-z]+)$/;

export function isSafeHref(href: string): boolean {
  return SAFE_HREF.test(href);
}

export function parseMessage(data: unknown): DeckMessage | null {
  if (!data || typeof data !== "object") return null;
  const m = data as Record<string, unknown>;
  const index = typeof m.index === "number" && Number.isInteger(m.index) && m.index >= 0 && m.index < SLIDE_COUNT ? m.index : null;
  switch (m.type) {
    case "hello":
    case "next":
    case "prev":
      return { type: m.type };
    case "state":
    case "goto":
      return index === null ? null : { type: m.type, index };
    case "navigate":
      return typeof m.href === "string" && isSafeHref(m.href) ? { type: "navigate", href: m.href } : null;
    default:
      return null;
  }
}

/** "#4" → 3; anything else → 0. */
export function indexFromHash(hash: string): number {
  const n = Number.parseInt(hash.replace(/^#/, ""), 10);
  return Number.isInteger(n) && n >= 1 && n <= SLIDE_COUNT ? n - 1 : 0;
}

/** Keyboard → deck action. Clickers send PageUp/PageDown (some send arrows or b/period). */
export function keyAction(key: string): "next" | "prev" | "first" | "last" | "fullscreen" | "presenter" | null {
  switch (key) {
    case "ArrowRight":
    case "ArrowDown":
    case "PageDown":
    case " ":
      return "next";
    case "ArrowLeft":
    case "ArrowUp":
    case "PageUp":
      return "prev";
    case "Home":
      return "first";
    case "End":
      return "last";
    case "f":
    case "F":
      return "fullscreen";
    case "p":
    case "P":
      return "presenter";
    default:
      return null;
  }
}
