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
import { TEAM } from "../team";
import type { PresentationData, ProofChange, ProofSide } from "../types";
import styles from "../presentation.module.css";
import { FlatSvg } from "@/features/garment-editor/FlatSvg";
import { DEMO_FLAT_LOOK, DEMO_SPEC, DemoGarmentStage, demoFlat } from "./chapan";

export interface SlideProps {
  data: PresentationData;
}

/** The second language's translator for the presentation namespace (null = single-language deck). */
export type Secondary = ((key: string, values?: Record<string, string | number>) => string) | null;
export const SecondaryContext = createContext<Secondary>(null);

export function useBi() {
  const t = useTranslations("presentation");
  const r = useContext(SecondaryContext);
  return { t, r: (key: string, values?: Record<string, string | number>) => (r ? r(key, values) : null) };
}

export const EDITORIAL = [0.16, 1, 0.3, 1] as const;

/** Masked typographic reveal: the line rises out of its own baseline. */
export function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <span className={cx("block overflow-hidden pb-[0.06em]", className)}>
      <motion.span className="block" initial={{ y: "108%" }} animate={{ y: "0%" }} transition={{ duration: 0.9, ease: EDITORIAL, delay }}>
        {children}
      </motion.span>
    </span>
  );
}

/** The second-language line: quieter, never competing with the first. */
export function Second({ children, className, delay = 0.35 }: { children: ReactNode; className?: string; delay?: number }) {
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
export function Label({ k, className }: { k: string; className?: string }) {
  const { t, r } = useBi();
  const second = r(k);
  return (
    <p className={cx("text-[0.95cqw] tracking-[0.06em] text-ink-3 uppercase", className)}>
      {t(k)}
      {second ? <span lang="ru"> · {second}</span> : null}
    </p>
  );
}

/* 01 · ATELIER 3D ---------------------------------------------------------------------------------------------- */
export function CoverSlide() {
  const { t, r } = useBi();
  return (
    <section aria-labelledby="s1-title" className="absolute inset-0">
      <div className="absolute top-[-1cqw] right-[5cqw] h-[50cqw] w-[50cqw]">
        <DemoGarmentStage className="absolute inset-0" />
        <div className={cx("pointer-events-none absolute inset-0", styles.atmosphere)} aria-hidden="true" />
      </div>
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
      <motion.div
        className="absolute top-[33.5cqw] right-[4.6cqw] w-[39cqw] border-t border-line-strong pt-[1.1cqw]"
        initial={{ opacity: 0, y: "1cqw" }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: EDITORIAL, delay: 1 }}
      >
        <p className="text-[1.45cqw] leading-[1.3] text-ink">{t("s2.uz")}</p>
        <Second className="mt-[0.5cqw] text-[1.05cqw] leading-snug" delay={1.2}>
          {r("s2.uz")}
        </Second>
      </motion.div>
      <p className="absolute right-[4.6cqw] bottom-[3.4cqw] w-[39cqw] text-[0.82cqw] leading-snug text-ink-3">
        {t("s2.source")} {t("s2.uzSource")}
      </p>
    </section>
  );
}

/* 06 · From contribution to career (the live record) ------------------------------------------------------------------------------------------- */
function Swatch({ hex }: { hex: string | null }) {
  if (!hex || !/^#[0-9a-f]{3,8}$/i.test(hex)) return <span>{hex ?? "—"}</span>;
  return <span className="inline-block size-[1.3cqw] rounded-pill border border-line-strong align-[-0.2cqw]" style={{ background: hex }} />;
}

function ChangeLine({ c }: { c: ProofChange }) {
  const tg = useTranslations("garment");
  const colour = c.field === "color";
  const part = tg.has(`regions.${c.part}`) ? tg(`regions.${c.part}`) : c.part.replace(/[-_]+/g, " ");
  return (
    <li className="flex items-center gap-[0.6cqw]">
      <span className="text-ink-2">{part}</span>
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
          <span className="px-[1cqw] text-center text-[0.95cqw] text-ink-3">{t("proof.previewMissing", { number: side.number })}</span>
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
  const secondLine = r("proof.line1") && r("proof.line2") ? `${r("proof.line1")} ${r("proof.line2")}` : null;
  const live = p?.source === "live" && p.decidedAt;
  return (
    <section aria-labelledby="s6-title" className="absolute inset-0">
      <h2 id="s6-title" className="absolute top-[4.4cqw] left-[4.2cqw] w-[91cqw] font-display text-[2.7cqw] leading-[1.08] font-extrabold tracking-[-0.02em]">
        <Reveal className="text-ink-3">{t("proof.line1")}</Reveal>
        <Reveal delay={0.2} className="text-ink">
          {t("proof.line2")}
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
              <Label k="proof.work" />
              {p.designer ? <p className="mt-[0.6cqw] text-[1.4cqw] text-ink">{t("proof.by", { name: p.designer.name, role: tr(`roles.${p.designer.role}.short`) })}</p> : null}
              <ul className="mt-[0.6cqw] space-y-[0.4cqw] text-[1.15cqw]">
                {p.changes.map((c, i) => (
                  <ChangeLine key={i} c={c} />
                ))}
              </ul>
            </li>
            <li>
              <Label k="proof.history" />
              <p className="mt-[0.6cqw] font-display text-[2.4cqw] font-extrabold text-ink">{t("proof.versions", { before: p.before.number, after: p.after.number })}</p>
              <p className="mt-[0.3cqw] text-[1.15cqw] text-ink-2">{p.designTitle}</p>
            </li>
            <li>
              <Label k="proof.review" />
              {p.reviewer ? <p className="mt-[0.6cqw] text-[1.3cqw] text-ink">{t("proof.approvedBy", { name: p.reviewer.name, role: tr(`roles.${p.reviewer.role}.short`) })}</p> : null}
            </li>
            <li>
              <Label k="proof.verified" />
              <p className="mt-[0.6cqw] text-[1.05cqw] text-ink-3">{t("proof.countsToward")}</p>
              <ul className="mt-[0.3cqw] space-y-[0.3cqw] text-[1.4cqw] text-ink">
                {p.skills.map((s) => (
                  <li key={s}>{ts(`skills.${s}.name`)}</li>
                ))}
              </ul>
            </li>
          </ol>
          <p className="absolute bottom-[2.6cqw] left-[4.2cqw] text-[0.9cqw] text-ink-3">
            {live ? t("proof.live", { time: format.dateTime(new Date(p.decidedAt!), { hour: "2-digit", minute: "2-digit" }) }) : t("proof.seed")}
            {!live && r("proof.seed") ? <span lang="ru"> · {r("proof.seed")}</span> : null}
          </p>
        </>
      ) : (
        <p className="absolute bottom-[6cqw] left-[4.2cqw] text-[1.6cqw] text-ink-2">{t("proof.none")}</p>
      )}
    </section>
  );
}


/* 03 · What we built --------------------------------------------------------------------------------------------- */
const STEPS = ["idea", "design", "model", "together", "review", "experience"] as const;
const GROUPS = [
  { key: "engine", span: 3 },
  { key: "workspace", span: 2 },
  { key: "proof", span: 1 },
] as const;

/** The lifecycle band: six steps on one rule, bracketed into the three innovations (slides 3 and 7 share it). */
function Lifecycle({ delay = 0 }: { delay?: number }) {
  const { t, r } = useBi();
  return (
    <div className="absolute right-[4.2cqw] bottom-[2.6cqw] left-[4.2cqw]">
      <div className="grid grid-cols-6 gap-x-[1cqw]">
        {GROUPS.map((g, i) => (
          <motion.div
            key={g.key}
            className={cx(g.span === 3 ? "col-span-3" : g.span === 2 ? "col-span-2" : "col-span-1")}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: delay + 0.3 + i * 0.15 }}
          >
            <p className={cx("text-[0.95cqw] tracking-[0.06em] uppercase", i === 0 ? "text-ink" : "text-ink-2")}>
              {t(`s3.groups.${g.key}`)}
              {r(`s3.groups.${g.key}`) ? <span lang="ru" className="text-ink-3"> · {r(`s3.groups.${g.key}`)}</span> : null}
            </p>
            <div className="mt-[0.5cqw] h-[0.6cqw] border-x border-t border-steel-2" aria-hidden="true" />
          </motion.div>
        ))}
      </div>
      <motion.div
        className="mt-[0.9cqw] h-px origin-left bg-line-strong"
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ duration: 1.1, ease: EDITORIAL, delay }}
        aria-hidden="true"
      />
      <ol className="mt-[0.8cqw] grid grid-cols-6 gap-x-[1cqw]">
        {STEPS.map((k, i) => (
          <motion.li key={k} initial={{ opacity: 0, y: "0.6cqw" }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EDITORIAL, delay: delay + 0.2 + i * 0.12 }}>
            <span className={cx("block font-display text-[1.9cqw] leading-none font-extrabold", i < 3 ? "text-ink" : "text-ink-2")}>{t(`s3.steps.${k}`)}</span>
            <span lang="ru" className="mt-[0.3cqw] block text-[0.95cqw] text-ink-3">
              {r(`s3.steps.${k}`)}
            </span>
          </motion.li>
        ))}
      </ol>
    </div>
  );
}

export function BuiltSlide() {
  const { t, r } = useBi();
  const spec = DEMO_SPEC;
  // The spec, literally: what the generator receives.
  const lines = [
    `${spec.type} · ${spec.body.length} cm`,
    `ease ${spec.body.ease} · flare ${spec.body.flare}`,
    `sleeve ${spec.sleeve.length} × ${spec.sleeve.width}`,
    `${spec.neckline} · ${spec.closure}`,
    `hem ${spec.hem}`,
    "adras · trim teal",
  ];
  return (
    <section aria-labelledby="s3-title" className="absolute inset-0">
      <h2 id="s3-title" className="absolute top-[3cqw] left-[4.2cqw]">
        <Label k="s3.kicker" />
      </h2>
      <motion.div
        className="absolute top-[6.5cqw] left-[6cqw] h-[31cqw] w-[27cqw]"
        initial={{ opacity: 0, y: "1cqw" }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1.1, ease: EDITORIAL }}
      >
        <FlatSvg drawing={demoFlat("front")} look={DEMO_FLAT_LOOK} label={t("s3.flat")} className="h-full w-full" />
      </motion.div>
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1920 1080" preserveAspectRatio="none" aria-hidden="true">
        <motion.path
          d="M 660 420 L 900 420"
          fill="none"
          stroke="var(--a-steel-2)"
          strokeWidth="1.5"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.8, ease: EDITORIAL, delay: 1.1 }}
        />
      </svg>
      <motion.pre
        className="absolute top-[23cqw] left-[35cqw] font-mono text-[0.9cqw] leading-[1.9] text-ink-3"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.6, delay: 1.2 }}
        aria-label={t("s3.specLabel")}
      >
        {lines.join("\n")}
      </motion.pre>
      <motion.div
        className="absolute top-[1.5cqw] left-[54cqw] h-[39cqw] w-[34cqw]"
        initial={{ opacity: 0, y: "1.5cqw" }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.9, ease: EDITORIAL, delay: 1.6 }}
      >
        <DemoGarmentStage className="absolute inset-0" />
        <div className={cx("pointer-events-none absolute inset-0", styles.atmosphere)} aria-hidden="true" />
      </motion.div>
      <p className="absolute top-[38.6cqw] left-[6cqw] w-[60cqw] text-[1.3cqw] text-ink">
        {t("s3.caption")}
        {r("s3.caption") ? (
          <span lang="ru" className="text-ink-3">
            {" "}
            · {r("s3.caption")}
          </span>
        ) : null}
      </p>
      <Lifecycle delay={2} />
    </section>
  );
}

/* 04 · 05 · Live pages: the launch into the product, and in the PDF the real screenshots of the same steps ---------- */
function Shot({ src, phone, delay }: { src: string; phone?: boolean; delay: number }) {
  const [ok, setOk] = useState(true);
  if (!ok) return null;
  return (
    <motion.div
      className={cx(
        "absolute overflow-hidden border border-line-strong/40 shadow-float",
        phone ? "right-[4.2cqw] bottom-[4cqw] w-[12.5cqw] rounded-[1.6cqw]" : "top-[7cqw] right-[9cqw] w-[46cqw] rounded-[0.6cqw]",
      )}
      initial={{ opacity: 0, y: "1.5cqw" }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: EDITORIAL, delay }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- a capture of the running product, served as is */}
      <img src={src} alt="" className="block h-auto w-full" onError={() => setOk(false)} />
    </motion.div>
  );
}

function LivePage({ n, launch }: { n: 4 | 5 | 6; launch?: string }) {
  const { t, r } = useBi();
  const k = `s${n}`;
  const [leaving, setLeaving] = useState(false);
  return (
    <section aria-labelledby={`${k}-title`} className="absolute inset-0">
      <Shot src={`/presentation/shots/${k}-desktop.webp`} delay={0.2} />
      <Shot src={`/presentation/shots/${k}-phone.webp`} phone delay={0.35} />
      <motion.div
        className="absolute top-[4.4cqw] bottom-[4.4cqw] left-[4.2cqw] flex w-[30cqw] flex-col"
        animate={leaving ? { opacity: 0, x: "-4cqw" } : { opacity: 1, x: 0 }}
        transition={{ duration: 0.35, ease: EDITORIAL }}
      >
        <p className="flex items-center gap-[0.8cqw] text-[0.95cqw] tracking-[0.06em] text-ink-3 uppercase">
          <span className={cx("inline-block size-[0.9cqw] rounded-pill bg-accent", styles.live)} aria-hidden="true" />
          {t(`${k}.kicker`)}
          {r(`${k}.kicker`) ? <span lang="ru"> · {r(`${k}.kicker`)}</span> : null}
        </p>
        <h2 id={`${k}-title`} className="mt-[1.2cqw]">
          <Reveal>
            <span className="font-display text-[3.6cqw] leading-[1.02] font-extrabold tracking-[-0.02em] text-ink">{t(`${k}.title`)}</span>
          </Reveal>
          <Second className="mt-[0.5cqw] text-[1.4cqw]">{r(`${k}.title`)}</Second>
        </h2>
        <ul className="mt-[2cqw] space-y-[0.9cqw]">
          {(["l1", "l2", "l3"] as const).map((l, i) => (
            <motion.li key={l} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5, delay: 0.5 + i * 0.12 }}>
              <span className="block text-[1.25cqw] leading-snug text-ink-2">{t(`${k}.${l}`)}</span>
              <span lang="ru" className="block text-[0.95cqw] leading-snug text-ink-3">
                {r(`${k}.${l}`)}
              </span>
            </motion.li>
          ))}
        </ul>
        {launch ? (
          <div className="mt-auto">
            <p className="max-w-[28cqw] text-[1.05cqw] leading-snug text-ink-3">{t("s4.honesty")}</p>
            {/* Plain anchor: the step is a route handler that signs in, so it must never be prefetched. */}
            <a
              href={launch}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                e.preventDefault();
                setLeaving(true);
                // A full navigation on purpose: the route handler sets the session cookie and redirects.
                window.setTimeout(() => window.location.assign(launch), 380);
              }}
              className="mt-[1.4cqw] inline-flex items-center gap-[0.8cqw] rounded-pill bg-surface-inverse px-[2cqw] py-[1cqw] text-[1.35cqw] font-medium text-ink-inverse outline-offset-4 focus-visible:outline-2 focus-visible:outline-focus"
            >
              {t("s4.enter")}
              <span aria-hidden="true">→</span>
            </a>
          </div>
        ) : null}
      </motion.div>
    </section>
  );
}

export const LiveCreateSlide = () => <LivePage n={4} launch="/demo/step/create" />;
export const LiveWorkspaceSlide = () => <LivePage n={5} />;
export const LiveCareerSlide = () => <LivePage n={6} />;

/* 07 · Technology & differentiation ------------------------------------------------------------------------------ */
const NODES = ["spec", "generator", "pipeline", "state", "engine", "versions", "review", "evidence"] as const;
const NUMBERS = ["glb", "create", "regen", "ai", "journey"] as const;
const PEERS = ["clo", "cloSet", "behance", "atelier"] as const;

export function TechSlide() {
  const { t, r } = useBi();
  // Nodes spaced so the last one's 11cqw label still ends at the right margin (95.8).
  const x = (i: number) => 4.2 + (i * 80.6) / (NODES.length - 1);
  return (
    <section aria-labelledby="s7-title" className="absolute inset-0">
      <h2 id="s7-title" className="absolute top-[3cqw] left-[4.2cqw]">
        <Label k="tech.kicker" />
      </h2>
      {/* the same three brackets as slide 3: the architecture is the lifecycle */}
      {[
        { key: "engine", from: 0, to: 2 },
        { key: "workspace", from: 3, to: 5 },
        { key: "proof", from: 6, to: 7 },
      ].map((g, i) => (
        <motion.div
          key={g.key}
          className="absolute top-[7cqw]"
          style={{ left: `${x(g.from) - 1}cqw`, width: `${x(g.to) - x(g.from) + 2}cqw` }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.2 + i * 0.12 }}
        >
          <p className={cx("text-[0.85cqw] tracking-[0.06em] uppercase", i === 0 ? "text-ink" : "text-ink-2")}>{t(`s3.groups.${g.key}`)}</p>
          <div className="mt-[0.4cqw] h-[0.5cqw] border-x border-t border-steel-2" aria-hidden="true" />
        </motion.div>
      ))}
      <motion.div
        className="absolute top-[11.2cqw] right-[4.2cqw] left-[4.2cqw] h-px origin-left bg-steel-2"
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ duration: 1, ease: EDITORIAL, delay: 0.1 }}
        aria-hidden="true"
      />
      <ol className="absolute inset-0" aria-label={t("tech.kicker")}>
        {NODES.map((k, i) => (
          <motion.li
            key={k}
            className="absolute top-[10.85cqw] w-[11cqw]"
            style={{ left: `${x(i) - 0.35}cqw` }}
            initial={{ opacity: 0, y: "0.6cqw" }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: EDITORIAL, delay: 0.3 + i * 0.09 }}
          >
            <span className="block size-[0.7cqw] rounded-pill bg-ink" aria-hidden="true" />
            <span className="mt-[0.8cqw] block text-[1.15cqw] leading-tight text-ink">{t(`tech.nodes.${k}.name`)}</span>
            <span className="mt-[0.3cqw] block pr-[0.6cqw] font-mono text-[0.78cqw] leading-snug text-ink-3">{t(`tech.nodes.${k}.detail`)}</span>
          </motion.li>
        ))}
      </ol>
      {/* the AI lane: what it reads, and the one thing it returns */}
      <motion.div
        className="absolute top-[21.5cqw] left-[4.2cqw] w-[64cqw]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.6, delay: 1.1 }}
      >
        <div className="h-px bg-[var(--a-ai,var(--a-steel-2))]" aria-hidden="true" />
        <p className="mt-[0.8cqw] text-[1.15cqw] text-ink">
          <span className="font-medium">AI</span> <span className="text-ink-2">{t("tech.ai.reads")}</span> → <span>{t("tech.ai.returns")}</span>
        </p>
        <p lang="ru" className="mt-[0.3cqw] text-[0.95cqw] text-ink-3">
          {r("tech.ai.reads")} → {r("tech.ai.returns")}
        </p>
      </motion.div>
      <ol className="absolute top-[29.5cqw] right-[4.2cqw] left-[4.2cqw] grid grid-cols-5 gap-[2cqw]">
        {NUMBERS.map((k, i) => (
          <motion.li key={k} initial={{ opacity: 0, y: "0.8cqw" }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EDITORIAL, delay: 1.3 + i * 0.1 }}>
            <span className="block font-display text-[3.2cqw] leading-none font-extrabold text-ink">{t(`tech.numbers.${k}.value`)}</span>
            <span className="mt-[0.6cqw] block text-[1.05cqw] leading-snug text-ink-2">{t(`tech.numbers.${k}.label`)}</span>
            <span lang="ru" className="block text-[0.85cqw] leading-snug text-ink-3">
              {r(`tech.numbers.${k}.label`)}
            </span>
            <span className="mt-[0.3cqw] block text-[0.7cqw] leading-snug text-ink-3">{t(`tech.numbers.${k}.how`)}</span>
          </motion.li>
        ))}
      </ol>
      <ol className="absolute right-[4.2cqw] bottom-[2.8cqw] left-[4.2cqw] grid grid-cols-4 gap-[2cqw]">
        {PEERS.map((k, i) => (
          <motion.li
            key={k}
            className={cx("border-t pt-[0.9cqw]", k === "atelier" ? "border-accent" : "border-line-strong")}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 1.9 + i * 0.1 }}
          >
            <span className={cx("block text-[1.2cqw] font-medium", k === "atelier" ? "text-ink" : "text-ink-2")}>{t(`tech.peers.${k}.name`)}</span>
            <span className="mt-[0.4cqw] block text-[1cqw] leading-snug text-ink-2">{t(`tech.peers.${k}.line`)}</span>
            <span lang="ru" className="mt-[0.2cqw] block text-[0.82cqw] leading-snug text-ink-3">
              {r(`tech.peers.${k}.line`)}
            </span>
          </motion.li>
        ))}
      </ol>
    </section>
  );
}

/* 08 · Business, impact & closing -------------------------------------------------------------------------------- */
export function ClosingSlide({ data }: SlideProps) {
  const { t, r } = useBi();
  const segments = ["professionals", "universities", "brands"] as const;
  const second = [r("s7.create"), r("s7.collaborate"), r("s7.prove")].filter(Boolean).join(" ");
  return (
    <section aria-labelledby="s8-title" className="absolute inset-0">
      <h2 id="s8-title" className="sr-only">
        {t("titles.s8")}
      </h2>
      <ol className="absolute top-[4.4cqw] left-[4.2cqw] grid w-[57cqw] grid-cols-3 gap-[2.5cqw]">
        {segments.map((s, i) => (
          <motion.li
            key={s}
            className="border-t border-line-strong pt-[1cqw]"
            initial={{ opacity: 0, y: "1cqw" }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: EDITORIAL, delay: 0.15 + i * 0.1 }}
          >
            <p className="font-display text-[1.9cqw] leading-tight font-extrabold text-ink">{t(`s6.${s}`)}</p>
            <p lang="ru" className="text-[0.95cqw] text-ink-3">
              {r(`s6.${s}`)}
            </p>
            <p className="mt-[0.7cqw] text-[1.15cqw] leading-snug text-ink-2">{t(`s6.${s}Need`)}</p>
            <p className="mt-[0.6cqw] text-[1.05cqw] text-steel-2">{t(`s6.${s}Model`)}</p>
          </motion.li>
        ))}
      </ol>
      <p className="absolute top-[22.6cqw] left-[4.2cqw] w-[57cqw] text-[0.95cqw] text-ink-3">
        {t("s6.hypotheses")}
        {r("s6.hypotheses") ? <span lang="ru"> · {r("s6.hypotheses")}</span> : null}
      </p>
      <motion.div
        className="absolute top-[25.4cqw] left-[4.2cqw] w-[57cqw] border-t border-line pt-[0.9cqw]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.6, delay: 0.6 }}
      >
        <p className="text-[1.25cqw] leading-snug text-ink">{t("s6.uzbekistan")}</p>
        <Second className="mt-[0.3cqw] text-[0.95cqw] leading-snug" delay={0.8}>
          {r("s6.uzbekistan")}
        </Second>
        <p className="mt-[0.4cqw] text-[0.75cqw] text-ink-3">{t("s6.uzSource")}</p>
      </motion.div>
      <div className="absolute top-[37.5cqw] left-[4.2cqw] font-display text-[4.6cqw] leading-[0.98] font-extrabold tracking-[-0.03em] text-ink">
        <Reveal delay={1}>
          {t("s7.create")} {t("s7.collaborate")} {t("s7.prove")}
        </Reveal>
        <Second className="mt-[0.6cqw] font-text text-[1.5cqw] font-normal tracking-normal" delay={1.4}>
          {second}
        </Second>
      </div>
      <div className="absolute bottom-[3cqw] left-[4.2cqw] flex items-end gap-[3cqw]">
        <WordmarkMark master="large" decorative className="block h-auto w-[14cqw] text-ink" />
        <div className="pb-[0.1cqw]">
          <p className="text-[0.85cqw] tracking-[0.06em] text-ink-3 uppercase">{t("team.label")}</p>
          <p className="font-display text-[1.7cqw] leading-none font-extrabold text-ink">{TEAM.name}</p>
          {TEAM.groups.map((g) => (
            <p key={g.discipline} className="mt-[0.35cqw] text-[1cqw] text-ink-2">
              <span className="text-ink-3">{t(`team.${g.discipline}`)}:</span> {g.members.join(", ")}
            </p>
          ))}
        </div>
        <div className="border-l border-line pb-[0.1cqw] pl-[3cqw]">
          <p className="text-[0.85cqw] tracking-[0.06em] text-ink-3 uppercase">
            {t("team.awardsBy", { a: TEAM.awards.winners[0], b: TEAM.awards.winners[1] })}
          </p>
          <p className="font-display text-[1.7cqw] leading-none font-extrabold text-ink">{t("team.awardsTitle")}</p>
          {TEAM.awards.items.map((a) => (
            <p key={a.id} className="mt-[0.35cqw] text-[1cqw] text-ink-2">
              {a.event} <span className="text-ink-3">· {t(`team.${a.id}`)}</span>
            </p>
          ))}
        </div>
      </div>
      <div className="absolute top-[5cqw] right-[4.2cqw] flex w-[29.8cqw] flex-col items-center text-center">
        {data.qrSvg && data.url ? (
          <>
            <div
              className={cx("w-[15cqw] overflow-hidden rounded-sm", styles.qr)}
              role="img"
              aria-label={t("s7.scan")}
              // Generated on the server (server/qr.ts) from the configured address; it carries no user input.
              dangerouslySetInnerHTML={{ __html: data.qrSvg }}
            />
            <p className="mt-[1cqw] text-[1.1cqw] text-ink">{t("s7.scan")}</p>
            <Second className="text-[0.9cqw]">{r("s7.scan")}</Second>
            <p className="mt-[0.5cqw] text-[1.1cqw] font-medium whitespace-nowrap text-ink">{data.url.replace(/^https?:\/\//, "")}</p>
          </>
        ) : (
          <p className="text-[1.1cqw] text-ink-3">{t("s7.noUrl")}</p>
        )}
      </div>
    </section>
  );
}

export const SLIDES: readonly ((props: SlideProps) => ReactNode)[] = [
  CoverSlide,
  ParadoxSlide,
  BuiltSlide,
  LiveCreateSlide,
  LiveWorkspaceSlide,
  LiveCareerSlide,
  TechSlide,
  ClosingSlide,
];
