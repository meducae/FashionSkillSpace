"use client";
/**
 * Keeps the Studio home current without a reload (QA-027, demo scene 2): what needs your attention — a sign-off
 * request, an invitation, a note — appears while you watch. Re-fetches the page's server data every `intervalMs`
 * while the tab is visible, and at once when you come back to it. Client state (an open dialog, typed text) survives
 * a refresh. Real data only: nothing is shown unless the platform has it.
 */
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

const MIN_GAP_MS = 1500; // focus and visibilitychange often fire together

export function LiveRefresh({ intervalMs = 10_000 }: { intervalMs?: number }) {
  const router = useRouter();
  const last = useRef(0);

  useEffect(() => {
    let timer: number | undefined;
    const refresh = () => {
      const now = Date.now();
      if (now - last.current < MIN_GAP_MS) return;
      last.current = now;
      router.refresh();
    };
    const stop = () => {
      if (timer !== undefined) window.clearInterval(timer);
      timer = undefined;
    };
    const start = () => {
      stop();
      timer = window.setInterval(() => {
        if (document.visibilityState === "visible") refresh();
      }, intervalMs);
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        refresh();
        start();
      } else stop();
    };
    const onFocus = () => refresh();

    last.current = Date.now(); // the page was just rendered with fresh data
    if (document.visibilityState === "visible") start();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", onFocus);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", onFocus);
    };
  }, [router, intervalMs]);

  return null;
}
