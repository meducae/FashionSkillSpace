"use client";
/**
 * The seven slides (D-021, docs/product/presentation-script.md), bilingual as the founder asked: Uzbek leads, Russian
 * follows as a quieter second line (useBi). One idea per slide; the speaker carries the rest. Real things only: the
 * garment is the live engine, slide 5 is the record the demo just created, the QR encodes the configured public
 * address. Sizes are container units of the 1920×1080 stage (presentation.module.css).
 */
import { motion } from "motion/react";
import { useFormatter, useTranslations } from "next-intl";
import { createContext, useContext, useState, type ReactNode } from "react";
import { Wordmark as WordmarkMark } from "@/icons/wordmark";
import { cx } from "@/features/shell/editorial";
import { ViewerStage } from "@/features/shell/viewer-stage";
import { TEAM } from "../team";
import type { PresentationData, ProofChange, ProofSide } from "../types";
import styles from "../presentation.module.css";

export interface SlideProps {
  data: PresentationData;
}

/** The second language's translator for the presentation namespace (null = single-language deck). */
export type Secondary = ((key: string, values?: Record<string, string | number>) => string) | null;
export const SecondaryContext = createContext<Secondary>(null);

function useBi() {
  const t = useTranslations("presentation");
  const r = useContext(SecondaryContext);
  return { t, r: (key: string, values?: Record<string, string | number>) => (r ? r(key, values) : null) };
}

const EDITORIAL = [0.16, 1, 0.3, 1] as const;

/** Masked typographic reveal: the line rises out of its own baseline. */
function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <span className={cx("block overflow-hidden pb-[0.06em]", className)}>
      <motion.span className="block" initial={{ y: "108%" }} animate={{ y: "0%" }} transition={{ duration: 0.9, ease: EDITORIAL, delay }}>
        {children}
      </motion.span>
    </span>
  );
}

/** The second-language line: quieter, never competing with the first. */
function Second({ children, className, delay = 0.35 }: { children: ReactNode; className?: string; delay?: number }) {
  if (!children) return null;
  return (
    <motion.span
      lang="ru"
      className={cx("block text-ink-3", className)}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.6, delay }}
    >
      {children}
    </motion.span>
  );
}

/** A small caps label in both languages: "IJODIY ISH · ТВОРЧЕСКАЯ РАБОТА". */
function Label({ k, className }: { k: string; className?: string }) {
  const { t, r } = useBi();
  const second = r(k);
  return (
    <p className={cx("text-[0.95cqw] tracking-[0.06em] text-ink-3 uppercase", className)}>
      {t(k)}
      {second ? <span lang="ru"> · {second}</span> : null}
    </p>
  );
}

/** The live garment, display only: not focusable, no orbit, a slow turntable (off under reduced motion). */
function Garment({ data, className }: { data: PresentationData; className?: string }) {
  if (!data.garment) return null;
  return (
    <div className={cx("absolute", className)} inert>
      <ViewerStage state={data.garment.state} interactive={false} autoRotate background="#0b0c0e" initialView="three_quarter" />
      <div className={styles.atmosphere} aria-hidden="true" />
    </div>
  );
}

/* 01 · ATELIER 3D ---------------------------------------------------------------------------------------------- */
export function CoverSlide({ data }: SlideProps) {
  const { t, r } = useBi();
  return (
    <section aria-labelledby="s1-title" className="absolute inset-0">
      <Garment data={data} className="top-[-1cqw] right-[5cqw] h-[50cqw] w-[50cqw]" />
      <div className="absolute top-[4.4cqw] left-[4.2cqw]">
        <Reveal delay={0.35}>
          <p className="font-display text-[3.4cqw] leading-none font-bold tracking-[-0.01em] text-ink">{t("s1.positioning")}</p>
        </Reveal>
        <Second className="mt-[0.9cqw] text-[1.5cqw]">{r("s1.positioning")}</Second>
      </div>
      <h1 id="s1-title" className="absolute bottom-[3.2cqw] left-[4cqw]">
        <Reveal>
          <WordmarkMark master="large" className="block h-auto w-[86cqw] text-ink" />
        </Reveal>
      </h1>
    </section>
  );
}

/* 02 · The experience paradox ------------------------------------------------------------------------------------ */
function LoopText({ id, r, text, size, color, reverse }: { id: string; r: number; text: string; size: number; color: string; reverse?: boolean }) {
  const circumference = 2 * Math.PI * r;
  return (
    <g className={cx(styles.loop, reverse && styles.loopReverse)}>
      <defs>
        <path id={id} d={`M 500 ${500 - r} a ${r} ${r} 0 1 1 0 ${2 * r} a ${r} ${r} 0 1 1 0 ${-2 * r}`} />
      </defs>
      <text className="font-display" fill={color} fontSize={size} fontWeight="700" letterSpacing="1">
        <textPath href={`#${id}`} textLength={circumference - 8} lengthAdjust="spacing">
          {text.repeat(4)}
        </textPath>
      </text>
    </g>
  );
}

export function ParadoxSlide() {
  const { t, r } = useBi();
  const second = r("s2.loop");
  return (
    <section aria-labelledby="s2-title" className="absolute inset-0">
      <h2 id="s2-title" className="sr-only">
        {t("titles.s2")}
      </h2>
      <div className="absolute top-[4.4cqw] left-[4.2cqw] h-[47.5cqw] w-[47.5cqw]">
        <svg viewBox="0 0 1000 1000" className="h-full w-full" aria-hidden="true">
          <circle cx="500" cy="500" r="478" fill="none" stroke="var(--a-steel)" strokeWidth="1.5" />
          <LoopText id="s2-uz" r={432} text={t("s2.loop")} size={46} color="var(--a-ink-2)" />
          {second ? <LoopText id="s2-ru" r={352} text={second} size={32} color="var(--a-ink-3)" reverse /> : null}
        </svg>
        <p className="sr-only">{t("s2.loop")}</p>
        <div className="absolute inset-0 grid place-items-center">
          <Reveal delay={0.25}>
            <span className="font-display text-[10cqw] leading-none font-extrabold tracking-[-0.03em] text-ink">{t("s2.stat")}</span>
          </Reveal>
        </div>
      </div>
      <div className="absolute top-[11cqw] right-[4.6cqw] w-[39cqw]">
        <Label k="titles.s2" />
        <motion.div initial={{ opacity: 0, x: "2cqw" }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.7, ease: EDITORIAL, delay: 0.5 }}>
          <p className="mt-[1.6cqw] text-[2.1cqw] leading-[1.24] text-ink">
            <span className="font-display font-extrabold">{t("s2.stat")}</span> {t("s2.scope")}
          </p>
          <Second className="mt-[1.2cqw] text-[1.25cqw] leading-snug" delay={0.8}>
            {r("s2.scope") ? `${t("s2.stat")} ${r("s2.scope")}` : null}
          </Second>
        </motion.div>
      </div>
      <p className="absolute right-[4.6cqw] bottom-[3.4cqw] w-[39cqw] text-[0.82cqw] leading-snug text-ink-3">{t("s2.source")}</p>
    </section>
  );
}

/* 03 · The solution --------------------------------------------------------------------------------------------- */
export function SolutionSlide() {
  const { t, r } = useBi();
  const stages = ["education", "creation", "verified", "employment"] as const;
  return (
    <section aria-labelledby="s3-title" className="absolute inset-0">
      <h2 id="s3-title" className="absolute top-[4.4cqw] left-[4.2cqw]">
        <Label k="s3.kicker" className="text-[1.1cqw]" />
      </h2>
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1920 1080" preserveAspectRatio="none" aria-hidden="true">
        <motion.path
          d="M 86 334 L 752 890"
          fill="none"
          stroke="var(--a-steel-2)"
          strokeWidth="2"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.6, ease: EDITORIAL, delay: 0.2 }}
        />
      </svg>
      <ol className="absolute inset-0">
        {stages.map((s, i) => (
          <li key={s} className="absolute flex items-baseline gap-[1.2cqw]" style={{ left: `${4.2 + i * 11.5}cqw`, top: `${10.4 + i * 9.6}cqw` }}>
            <span className="text-[1cqw] text-ink-3 tabular-nums">{String(i + 1).padStart(2, "0")}</span>
            <div>
              <Reveal delay={0.25 + i * 0.22}>
                <span className={cx("font-display text-[5.2cqw] leading-none font-extrabold tracking-[-0.02em]", i === 2 ? "text-ink" : "text-ink-2")}>
                  {t(`s3.${s}`)}
                </span>
              </Reveal>
              <Second className="mt-[0.3cqw] text-[1.3cqw]" delay={0.6 + i * 0.22}>
                {r(`s3.${s}`)}
              </Second>
              {s === "creation" ? (
                <p className="mt-[0.6cqw] text-[1.1cqw] text-ink-2">
                  {t("s3.creationFrom")} <span lang="ru" className="text-ink-3">· {r("s3.creationFrom")}</span>
                </p>
              ) : null}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

/* 04 · Live ----------------------------------------------------------------------------------------------------- */
export function LiveSlide({ data }: SlideProps) {
  const { t, r } = useBi();
  const [leaving, setLeaving] = useState(false);
  const g = data.garment;
  const href = "/demo/step/brief";
  return (
    <section aria-labelledby="s4-title" className="absolute inset-0">
      <motion.div className="absolute inset-0" animate={leaving ? { scale: 1.06, x: "-6cqw" } : { scale: 1, x: 0 }} transition={{ duration: 0.45, ease: EDITORIAL }}>
        <Garment data={data} className="top-0 right-0 h-full w-[64cqw]" />
      </motion.div>
      <motion.div
        className="absolute top-[4.4cqw] bottom-[4.4cqw] left-[4.2cqw] flex w-[38cqw] flex-col"
        animate={leaving ? { opacity: 0, x: "-4cqw" } : { opacity: 1, x: 0 }}
        transition={{ duration: 0.35, ease: EDITORIAL }}
      >
        <h2 id="s4-title" className="flex items-center gap-[1.2cqw]">
          <span className={cx("inline-block size-[1.5cqw] rounded-pill bg-accent", styles.live)} aria-hidden="true" />
          <Reveal>
            <span className="font-display text-[10cqw] leading-none font-extrabold tracking-[-0.03em] text-ink">{t("s4.kicker")}</span>
          </Reveal>
          <Second className="self-end pb-[1.4cqw] text-[1.6cqw]">{r("s4.kicker")}</Second>
        </h2>
        {g ? (
          <div className="mt-[2.4cqw] space-y-[0.7cqw] text-[1.6cqw] leading-snug">
            {g.houseName && g.briefTitle ? <p className="text-ink">{t("s4.context", { house: g.houseName, brief: g.briefTitle })}</p> : null}
            <p className="text-ink-2">{t("s4.piece", { design: g.designTitle, number: g.versionNumber })}</p>
            {g.projectTitle ? <p className="text-ink-2">{t("s4.team", { project: g.projectTitle })}</p> : null}
            {!g.flagship ? <p className="pt-[0.6cqw] text-[1.05cqw] text-warning">{t("s4.fallback")}</p> : null}
          </div>
        ) : null}
        <div className="mt-auto">
          <p className="max-w-[34cqw] text-[1.25cqw] leading-snug text-ink-2">{t("s4.honesty")}</p>
          <Second className="mt-[0.5cqw] max-w-[34cqw] text-[1.05cqw] leading-snug">{r("s4.honesty")}</Second>
          {/* Plain anchor: the step is a route handler that signs in, so it must never be prefetched. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- see above */}
          <a
            href={href}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              setLeaving(true);
              // A full navigation on purpose: the route handler sets the session cookie and redirects.
              // eslint-disable-next-line @next/next/no-location-assign-relative-destination
              window.setTimeout(() => window.location.assign(href), 380);
            }}
            className="mt-[1.6cqw] inline-flex items-center gap-[0.8cqw] rounded-pill bg-surface-inverse px-[2cqw] py-[1cqw] text-[1.35cqw] font-medium text-ink-inverse outline-offset-4 focus-visible:outline-2 focus-visible:outline-focus"
          >
            {t("s4.enter")}
            <span aria-hidden="true">→</span>
          </a>
        </div>
      </motion.div>
    </section>
  );
}

/* 05 · Proof of skill ------------------------------------------------------------------------------------------- */
function Swatch({ hex }: { hex: string | null }) {
  if (!hex || !/^#[0-9a-f]{3,8}$/i.test(hex)) return <span>{hex ?? "—"}</span>;
  return <span className="inline-block size-[1.3cqw] rounded-pill border border-line-strong align-[-0.2cqw]" style={{ background: hex }} />;
}

function ChangeLine({ c }: { c: ProofChange }) {
  const colour = c.field === "color";
  return (
    <li className="flex items-center gap-[0.6cqw]">
      <span className="text-ink-2">{c.part}</span>
      {c.from ? (
        <>
          {colour ? <Swatch hex={c.from} /> : <span className="text-ink-3">{c.from}</span>}
          <span aria-hidden="true" className="text-ink-3">
            →
          </span>
        </>
      ) : null}
      {colour ? <Swatch hex={c.to} /> : <span className="text-ink">{c.to ?? "—"}</span>}
    </li>
  );
}

function Preview({ side, label }: { side: ProofSide; label: string }) {
  const { t } = useBi();
  return (
    <figure className="flex flex-col gap-[0.8cqw]">
      <div className="grid aspect-square w-[15cqw] place-items-center overflow-hidden rounded-sm bg-viewport">
        {side.preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- a stored render served by the blob API
          <img src={side.preview.url} alt="" className="h-full w-full object-contain" />
        ) : (
          <span className="px-[1cqw] text-center text-[0.95cqw] text-ink-3">{t("s5.previewMissing", { number: side.number })}</span>
        )}
      </div>
      <figcaption className="font-display text-[1.6cqw] font-bold text-ink">{label}</figcaption>
    </figure>
  );
}

export function ProofSlide({ data }: SlideProps) {
  const { t, r } = useBi();
  const tr = useTranslations("roles");
  const ts = useTranslations("skills");
  const format = useFormatter();
  const p = data.proof;
  const secondLine = r("s5.line1") && r("s5.line2") ? `${r("s5.line1")} ${r("s5.line2")}` : null;
  const live = p?.source === "live" && p.decidedAt;
  return (
    <section aria-labelledby="s5-title" className="absolute inset-0">
      <h2 id="s5-title" className="absolute top-[4.4cqw] left-[4.2cqw] w-[91cqw] font-display text-[2.7cqw] leading-[1.08] font-extrabold tracking-[-0.02em]">
        <Reveal className="text-ink-3">{t("s5.line1")}</Reveal>
        <Reveal delay={0.2} className="text-ink">
          {t("s5.line2")}
        </Reveal>
        <Second className="mt-[0.7cqw] font-text text-[1.25cqw] font-normal tracking-normal">{secondLine}</Second>
      </h2>
      {p ? (
        <>
          <div className="absolute top-[15.4cqw] left-[4.2cqw] flex items-end gap-[1.4cqw]">
            <Preview side={p.before} label={`V${p.before.number}`} />
            <span aria-hidden="true" className="pb-[3cqw] text-[2cqw] text-ink-3">
              →
            </span>
            <Preview side={p.after} label={`V${p.after.number}`} />
          </div>
          {p.summary ? (
            <motion.figure
              className="absolute top-[15.8cqw] right-[4.2cqw] w-[48cqw]"
              initial={{ opacity: 0, y: "1.5cqw" }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: EDITORIAL, delay: 0.45 }}
            >
              <blockquote className="text-[2.1cqw] leading-[1.3] text-ink">
                <span aria-hidden="true" className="font-display text-ink-3">
                  “
                </span>
                {p.summary}
                <span aria-hidden="true" className="font-display text-ink-3">
                  ”
                </span>
              </blockquote>
              {p.reviewer ? (
                <figcaption className="mt-[1.2cqw] text-[1.2cqw] text-ink-2">
                  {p.reviewer.name} · {tr(`roles.${p.reviewer.role}.short`)}
                  {p.houseName ? ` · ${p.houseName}` : ""}
                </figcaption>
              ) : null}
            </motion.figure>
          ) : null}
          <ol className="absolute right-[4.2cqw] bottom-[6cqw] left-[4.2cqw] grid grid-cols-4 gap-[2.4cqw] border-t border-line-strong pt-[1.3cqw]">
            <li>
              <Label k="s5.work" />
              {p.designer ? <p className="mt-[0.6cqw] text-[1.4cqw] text-ink">{t("s5.by", { name: p.designer.name, role: tr(`roles.${p.designer.role}.short`) })}</p> : null}
              <ul className="mt-[0.6cqw] space-y-[0.4cqw] text-[1.15cqw]">
                {p.changes.map((c, i) => (
                  <ChangeLine key={i} c={c} />
                ))}
              </ul>
            </li>
            <li>
              <Label k="s5.history" />
              <p className="mt-[0.6cqw] font-display text-[2.4cqw] font-extrabold text-ink">{t("s5.versions", { before: p.before.number, after: p.after.number })}</p>
              <p className="mt-[0.3cqw] text-[1.15cqw] text-ink-2">{p.designTitle}</p>
            </li>
            <li>
              <Label k="s5.review" />
              {p.reviewer ? <p className="mt-[0.6cqw] text-[1.3cqw] text-ink">{t("s5.approvedBy", { name: p.reviewer.name, role: tr(`roles.${p.reviewer.role}.short`) })}</p> : null}
            </li>
            <li>
              <Label k="s5.verified" />
              <p className="mt-[0.6cqw] text-[1.05cqw] text-ink-3">{t("s5.countsToward")}</p>
              <ul className="mt-[0.3cqw] space-y-[0.3cqw] text-[1.4cqw] text-ink">
                {p.skills.map((s) => (
                  <li key={s}>{ts(`skills.${s}.name`)}</li>
                ))}
              </ul>
            </li>
          </ol>
          <p className="absolute bottom-[2.6cqw] left-[4.2cqw] text-[0.9cqw] text-ink-3">
            {live ? t("s5.live", { time: format.dateTime(new Date(p.decidedAt!), { hour: "2-digit", minute: "2-digit" }) }) : t("s5.seed")}
            {!live && r("s5.seed") ? <span lang="ru"> · {r("s5.seed")}</span> : null}
          </p>
        </>
      ) : (
        <p className="absolute bottom-[6cqw] left-[4.2cqw] text-[1.6cqw] text-ink-2">{t("s5.none")}</p>
      )}
    </section>
  );
}

/* 06 · Business model & impact ---------------------------------------------------------------------------------- */
export function ModelSlide() {
  const { t, r } = useBi();
  const segments = ["professionals", "universities", "brands"] as const;
  return (
    <section aria-labelledby="s6-title" className="absolute inset-0">
      <h2 id="s6-title" className="absolute top-[4.4cqw] left-[4.2cqw] w-[80cqw]">
        <Reveal>
          <span className="font-display text-[4.2cqw] leading-[1.02] font-extrabold tracking-[-0.02em] text-ink">{t("s6.title")}</span>
        </Reveal>
        <Second className="mt-[0.6cqw] text-[1.5cqw]">{r("s6.title")}</Second>
      </h2>
      <ol className="absolute top-[16.5cqw] right-[4.2cqw] left-[4.2cqw] grid grid-cols-3 gap-[3cqw]">
        {segments.map((s, i) => (
          <motion.li
            key={s}
            className="border-t border-line-strong pt-[1.3cqw]"
            initial={{ opacity: 0, y: "1.5cqw" }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: EDITORIAL, delay: 0.3 + i * 0.12 }}
          >
            <p className="font-display text-[2.4cqw] leading-tight font-extrabold text-ink">{t(`s6.${s}`)}</p>
            <p lang="ru" className="text-[1.15cqw] text-ink-3">
              {r(`s6.${s}`)}
            </p>
            <p className="mt-[0.9cqw] text-[1.4cqw] leading-snug text-ink-2">{t(`s6.${s}Need`)}</p>
            <p lang="ru" className="mt-[0.3cqw] text-[1.05cqw] leading-snug text-ink-3">
              {r(`s6.${s}Need`)}
            </p>
            <p className="mt-[1cqw] text-[1.25cqw] text-steel-2">
              {t(`s6.${s}Model`)}
              {r(`s6.${s}Model`) ? (
                <span lang="ru" className="text-ink-3">
                  {" "}
                  · {r(`s6.${s}Model`)}
                </span>
              ) : null}
            </p>
          </motion.li>
        ))}
      </ol>
      <p className="absolute top-[37.6cqw] left-[4.2cqw] text-[1.2cqw] text-ink-2">
        {t("s6.hypotheses")}
        {r("s6.hypotheses") ? (
          <span lang="ru" className="text-ink-3">
            {" "}
            · {r("s6.hypotheses")}
          </span>
        ) : null}
      </p>
      <div className="absolute right-[4.2cqw] bottom-[3cqw] left-[4.2cqw] border-t border-line pt-[1.1cqw]">
        <p className="max-w-[80cqw] text-[1.35cqw] leading-snug text-ink">{t("s6.uzbekistan")}</p>
        <Second className="mt-[0.4cqw] max-w-[80cqw] text-[1.05cqw] leading-snug">{r("s6.uzbekistan")}</Second>
        <p className="mt-[0.5cqw] text-[0.82cqw] text-ink-3">{t("s6.uzSource")}</p>
      </div>
    </section>
  );
}

/* 07 · Create what's next --------------------------------------------------------------------------------------- */
export function CloseSlide({ data }: SlideProps) {
  const { t, r } = useBi();
  const second = [r("s7.create"), r("s7.collaborate"), r("s7.prove")].filter(Boolean).join(" ");
  return (
    <section aria-labelledby="s7-title" className="absolute inset-0">
      <h2 id="s7-title" className="absolute top-[4.4cqw] left-[4.2cqw] font-display text-[7.4cqw] leading-[0.95] font-extrabold tracking-[-0.03em] text-ink">
        <Reveal>{t("s7.create")}</Reveal>
        <Reveal delay={0.15}>{t("s7.collaborate")}</Reveal>
        <Reveal delay={0.3}>{t("s7.prove")}</Reveal>
        <Second className="mt-[1.2cqw] font-text text-[1.7cqw] font-normal tracking-normal" delay={0.7}>
          {second}
        </Second>
      </h2>
      <div className="absolute top-[6cqw] right-[4.2cqw] flex w-[30cqw] flex-col items-center text-center">
        {data.qrSvg && data.url ? (
          <>
            <div
              className={cx("w-[19cqw] overflow-hidden rounded-sm", styles.qr)}
              role="img"
              aria-label={t("s7.scan")}
              // Generated on the server (server/qr.ts) from the configured address; it carries no user input.
              dangerouslySetInnerHTML={{ __html: data.qrSvg }}
            />
            <p className="mt-[1.2cqw] text-[1.15cqw] text-ink">{t("s7.scan")}</p>
            <Second className="text-[0.95cqw]">{r("s7.scan")}</Second>
            <p className="mt-[0.6cqw] text-[1.15cqw] font-medium whitespace-nowrap text-ink">{data.url.replace(/^https?:\/\//, "")}</p>
          </>
        ) : (
          <p className="text-[1.1cqw] text-ink-3">{t("s7.noUrl")}</p>
        )}
      </div>
      <div className="absolute bottom-[4cqw] left-[4.2cqw] flex items-end gap-[4cqw]">
        <WordmarkMark master="large" decorative className="block h-auto w-[20cqw] text-ink" />
        <div className="pb-[0.2cqw]">
          <p className="text-[0.95cqw] tracking-[0.06em] text-ink-3 uppercase">{t("team.label")}</p>
          <p className="font-display text-[2.2cqw] leading-none font-extrabold text-ink">{TEAM.name}</p>
          {TEAM.groups.map((g) => (
            <p key={g.discipline} className="mt-[0.5cqw] text-[1.15cqw] text-ink-2">
              <span className="text-ink-3">{t(`team.${g.discipline}`)}:</span> {g.members.join(", ")}
            </p>
          ))}
        </div>
      </div>
    </section>
  );
}

export const SLIDES: readonly ((props: SlideProps) => ReactNode)[] = [
  CoverSlide,
  ParadoxSlide,
  SolutionSlide,
  LiveSlide,
  ProofSlide,
  ModelSlide,
  CloseSlide,
];
