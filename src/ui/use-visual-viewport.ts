"use client";
/**
 * The visual viewport (what is actually visible) in layout-viewport coordinates. OWNER: atelier-components.
 * On phones the on-screen keyboard shrinks the visual viewport but not the layout viewport, so `position: fixed;
 * bottom: 0` content ends up under the keyboard. Sheets and action bars use this to stay above it.
 */
import { useEffect, useState } from "react";

export interface ViewportBox {
  /** Top of the visible area, px from the top of the layout viewport. */
  top: number;
  /** Bottom of the visible area, px from the top of the layout viewport. */
  bottom: number;
  /** Height of the layout viewport (what `position: fixed; inset: 0` covers). */
  layoutHeight: number;
  /** Space the on-screen keyboard (or other browser UI) hides at the bottom; 0 while the page is pinch-zoomed. */
  keyboardInset: number;
}

function read(): ViewportBox {
  const layoutHeight = window.innerHeight;
  const vv = window.visualViewport;
  if (!vv) return { top: 0, bottom: layoutHeight, layoutHeight, keyboardInset: 0 };
  const top = vv.offsetTop;
  const bottom = vv.offsetTop + vv.height;
  // Pinch-zoom also shrinks the visual viewport; that is not a keyboard.
  const zoomed = vv.scale > 1.01;
  return { top, bottom, layoutHeight, keyboardInset: zoomed ? 0 : Math.max(0, Math.round(layoutHeight - bottom)) };
}

/** null during SSR and the first client render. Updates at most once per frame. */
export function useVisualViewport(enabled = true): ViewportBox | null {
  const [box, setBox] = useState<ViewportBox | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() =>
        setBox((prev) => {
          const next = read();
          return prev &&
            prev.top === next.top &&
            prev.bottom === next.bottom &&
            prev.layoutHeight === next.layoutHeight &&
            prev.keyboardInset === next.keyboardInset
            ? prev
            : next;
        }),
      );
    };
    update();
    const vv = window.visualViewport;
    vv?.addEventListener("resize", update);
    vv?.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    return () => {
      cancelAnimationFrame(frame);
      vv?.removeEventListener("resize", update);
      vv?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [enabled]);
  return box;
}

/** True while the on-screen keyboard is (very likely) open: more than 120 px of the layout viewport is hidden. */
export function useKeyboardOpen(): boolean {
  const box = useVisualViewport();
  return (box?.keyboardInset ?? 0) > 120;
}
