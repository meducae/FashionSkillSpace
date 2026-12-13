"use client";
/**
 * Presenter view (D-021): opened from the deck with P, on the laptop screen while the audience window is on the
 * projector. It follows the audience window over BroadcastChannel and can drive it: slides and the demo steps.
 */
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { DEMO_STEPS } from "../flagship";
import { CHANNEL, parseMessage, SLIDE_COUNT, SLIDE_TARGETS, type DeckMessage } from "./channel";

const secs = (ms: number) => Math.max(0, Math.round(ms / 1000));
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export function PresenterView() {
  const t = useTranslations("presentation");
  const [index, setIndex] = useState<number | null>(null);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [slideAt, setSlideAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const indexRef = useRef<number | null>(null);
  const channel = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const ch = new BroadcastChannel(CHANNEL);
    channel.current = ch;
    ch.onmessage = (e) => {
      const m = parseMessage(e.data);
      if (m?.type !== "state" || m.index === indexRef.current) return;
      indexRef.current = m.index;
      setIndex(m.index);
      setSlideAt(Date.now());
    };
    ch.postMessage({ type: "hello" } satisfies DeckMessage);
    const tick = window.setInterval(() => setNow(Date.now()), 250);
    return () => {
      window.clearInterval(tick);
      ch.close();
      channel.current = null;
    };
  }, []);

  const send = (m: DeckMessage) => channel.current?.postMessage(m);
  const total = startedAt ? secs(now - startedAt) : 0;
  const onSlide = slideAt && startedAt ? secs(now - Math.max(slideAt, startedAt)) : 0;
  const target = index === null ? 0 : SLIDE_TARGETS[index];
  const left = target - onSlide;
  const budget = SLIDE_TARGETS.reduce((a, b) => a + b, 0);

  return (
    <main className="min-h-dvh bg-bg p-8 text-ink">
      <h1 className="sr-only">{t("presenter.title")}</h1>
      {index === null ? <p className="mb-6 text-body-lg text-ink-2">{t("presenter.waiting")}</p> : null}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1.6fr_1fr]">
        <section aria-label={t("presenter.notes")}>
          <p className="text-ui-sm tracking-caps text-ink-3 uppercase">{t("presenter.current")}</p>
          <p className="mt-2 font-display text-display-md text-ink">
            {index === null ? "—" : `${index + 1}. ${t(`titles.s${index + 1}`)}`}
          </p>
          <p className="mt-6 text-[1.35rem] leading-relaxed whitespace-pre-line text-ink">
            {index === null ? "" : t(`notes.s${index + 1}`)}
          </p>
        </section>
        <aside className="space-y-8">
          <div>
            <p className="text-ui-sm tracking-caps text-ink-3 uppercase">{t("presenter.next")}</p>
            <p className="mt-2 text-body-lg text-ink-2">
              {index === null ? "—" : index + 1 < SLIDE_COUNT ? `${index + 2}. ${t(`titles.s${index + 2}`)}` : t("presenter.end")}
            </p>
          </div>
          <dl className="grid grid-cols-2 gap-4" aria-live="off">
            <div>
              <dt className="text-ui-sm text-ink-3">{t("presenter.total")}</dt>
              <dd className={`font-display text-display-sm tabular-nums ${total > budget ? "text-danger" : "text-ink"}`}>
                {clock(total)} <span className="text-ui-md text-ink-3">/ {clock(300)}</span>
              </dd>
            </div>
            <div>
              <dt className="text-ui-sm text-ink-3">
                {t("presenter.slide")} · {t("presenter.target", { seconds: target })}
              </dt>
              <dd className={`font-display text-display-sm tabular-nums ${left < 0 ? "text-danger" : "text-ink"}`}>
                {clock(onSlide)}{" "}
                <span className="text-ui-md text-ink-3">
                  {left < 0 ? t("presenter.over", { seconds: -left }) : t("presenter.left", { seconds: left })}
                </span>
              </dd>
            </div>
          </dl>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              className="rounded-pill bg-surface-inverse px-5 py-2 text-ui-lg text-ink-inverse"
              onClick={() => {
                const at = Date.now();
                setStartedAt(at);
                setSlideAt(at);
              }}
            >
              {startedAt ? t("presenter.reset") : t("presenter.start")}
            </button>
            <button type="button" className="rounded-pill bg-surface-2 px-5 py-2 text-ui-lg text-ink" onClick={() => send({ type: "prev" })}>
              {t("presenter.prev")}
            </button>
            <button type="button" className="rounded-pill bg-surface-2 px-5 py-2 text-ui-lg text-ink" onClick={() => send({ type: "next" })}>
              {t("presenter.nextSlide")}
            </button>
          </div>
          <nav aria-label={t("presenter.demo")}>
            <p className="text-ui-sm tracking-caps text-ink-3 uppercase">{t("presenter.demo")}</p>
            <ol className="mt-3 space-y-2">
              {DEMO_STEPS.map((s) => (
                <li key={s.slug}>
                  <button
                    type="button"
                    className="w-full rounded-sm bg-surface px-4 py-2 text-left text-ui-lg text-ink hover:bg-surface-2"
                    onClick={() => send({ type: "navigate", href: `/demo/step/${s.slug}` })}
                  >
                    {t(`demo.steps.${s.slug}.label`)}
                  </button>
                </li>
              ))}
            </ol>
          </nav>
        </aside>
      </div>
    </main>
  );
}
