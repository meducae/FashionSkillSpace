"use client";
/**
 * The deck shell (D-021): a 16:9 stage, keyboard and clicker navigation, the slide in the URL hash (a reload keeps the
 * place), fullscreen, a progress hairline, and a BroadcastChannel link to the presenter view. Transitions belong to
 * each slide (presentation/slides); the shell only swaps them quickly so no time is spent between slides.
 */
import { AnimatePresence, motion } from "motion/react";
import { createTranslator, useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import { cx } from "@/features/shell/editorial";
import { SecondaryContext, SLIDES, type Secondary } from "../slides/slides";
import type { PresentationData } from "../types";
import styles from "../presentation.module.css";
import { CHANNEL, indexFromHash, keyAction, parseMessage, SLIDE_COUNT, type DeckMessage } from "./channel";

/* The current slide lives in the hash; replaceState keeps slides out of the back-button history. */
const listeners = new Set<() => void>();
function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("hashchange", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("hashchange", cb);
  };
}
const snapshot = () => indexFromHash(window.location.hash);
const serverSnapshot = () => 0;
function goTo(index: number) {
  const i = Math.max(0, Math.min(SLIDE_COUNT - 1, index));
  window.history.replaceState(null, "", `#${i + 1}`);
  for (const l of listeners) l();
}

function editable(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  return !!el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));
}

/** The deck's second language (D-021: Uzbek leads, Russian follows). Messages hold the "presentation" namespace. */
export interface SecondLanguage {
  locale: string;
  messages: Record<string, unknown>;
}

export function Deck({ data, secondary }: { data: PresentationData; secondary?: SecondLanguage | null }) {
  const t = useTranslations("presentation.deck");
  const index = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const second = useMemo<Secondary>(() => {
    if (!secondary) return null;
    const tr = createTranslator({ locale: secondary.locale, messages: secondary.messages, namespace: "presentation" });
    return (key, values) => tr(key as never, values as never);
  }, [secondary]);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.().catch(() => undefined);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || editable(e.target)) return;
      const action = keyAction(e.key);
      if (!action) return;
      e.preventDefault();
      const now = snapshot();
      if (action === "next") goTo(now + 1);
      else if (action === "prev") goTo(now - 1);
      else if (action === "first") goTo(0);
      else if (action === "last") goTo(SLIDE_COUNT - 1);
      else if (action === "fullscreen") toggleFullscreen();
      else window.open("/presentation/presenter", "atelier-presenter", "popup=yes,width=1280,height=820");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleFullscreen]);

  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const ch = new BroadcastChannel(CHANNEL);
    const post = (m: DeckMessage) => ch.postMessage(m);
    ch.onmessage = (e) => {
      const m = parseMessage(e.data);
      if (!m) return;
      if (m.type === "hello") post({ type: "state", index: snapshot() });
      else if (m.type === "goto") goTo(m.index);
      else if (m.type === "next") goTo(snapshot() + 1);
      else if (m.type === "prev") goTo(snapshot() - 1);
      else if (m.type === "navigate") window.location.assign(m.href);
    };
    const announce = () => post({ type: "state", index: snapshot() });
    announce();
    const unsubscribe = subscribe(announce);
    return () => {
      unsubscribe();
      ch.close();
    };
  }, []);

  const Slide = SLIDES[index];
  return (
    <SecondaryContext.Provider value={second}>
    <main className={styles.viewport} aria-label={t("label")}>
      <div className={cx(styles.stage, "a-grain")}>
        <AnimatePresence initial={false}>
          <motion.div
            key={index}
            className={styles.slide}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
          >
            <Slide data={data} />
          </motion.div>
        </AnimatePresence>
        <div className={styles.progress} style={{ transform: `scaleX(${(index + 1) / SLIDE_COUNT})` }} aria-hidden="true" />
        <p className={styles.folio} aria-live="polite">
          <span className="sr-only">{t("slide", { current: index + 1, total: SLIDE_COUNT })}</span>
          <span aria-hidden="true">
            {String(index + 1).padStart(2, "0")} / {String(SLIDE_COUNT).padStart(2, "0")}
          </span>
        </p>
        <p className="sr-only">{t("keys")}</p>
      </div>
    </main>
    </SecondaryContext.Provider>
  );
}
