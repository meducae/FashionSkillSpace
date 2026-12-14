"use client";
/**
 * The campaign hero (redesign §09; identity's v2 layering recipe, docs/research/design-specimens/v2-hero-layering.jpg):
 * a steel light pool, the cut-out subject, and the headline in heavy extended Pliant set over it where they cross, so the
 * type and the figure layer (FRISKEY) while every word of the two-beat statement stays readable in every language
 * (product: the hidden word would be the meaning). One line, one action. On scroll the subject rises and the
 * type settles (Motion parallax, ≤ 40 px); at rest by default and static under reduced motion. Without a cut-out the
 * hero is the type alone, content-height (no empty frame, no rectangular photo behind the subject).
 */
import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useRef, type CSSProperties } from "react";
import { cx, Frame } from "@/features/shell/editorial";
import { buttonStyles } from "@/ui/button-styles";
import type { CampaignPhoto } from "./campaign";

/**
 * Measured advance of Pliant heavy extended capitals, in em per character (EN/RU/UZ at 360–1920 px): a word of
 * capitals runs ~0.8 em per letter; a whole beat averages less because the space and full stop are narrow.
 * Cyrillic (Ж, Ш, Щ, Д) runs wider than Latin.
 */
const ADVANCE = { word: { latin: 0.82, cyrillic: 0.86 }, beat: { latin: 0.66, cyrillic: 0.8 } } as const;

/** With the subject layered in, a word may end at most this far across the frame (the subject starts at ~half). */
const WORD_REACH = 0.72;

/**
 * The headline is fitted to the locale's own words rather than one size for all ("PROVE IT." and «ДОКАЖИ.» differ).
 * - Type alone: phones size by the longest word (beats break between words, four bold lines); lg+ by the longest beat.
 * - With the subject: phones set one beat per line so the single action stays in the first screen; lg+ also keeps
 *   every word clear of the subject (it may cross the short "IT.", never cut a word such as «ДОКАЖИ.» in half).
 */
function fit(beats: string[], withSubject: boolean) {
  const script = beats.some((b) => /[\u0400-\u04FF]/.test(b)) ? "cyrillic" : "latin";
  const longestWord = Math.max(...beats.flatMap((b) => b.split(/\s+/)).map((w) => [...w].length), 1);
  const longestBeat = Math.max(...beats.map((b) => [...b].length), 1);
  const byBeat = (span: number) => span / (longestBeat * ADVANCE.beat[script]);
  const byWord = (span: number) => span / (longestWord * ADVANCE.word[script]);
  const sm = withSubject ? byBeat(88) : byWord(88);
  const lg = withSubject ? Math.min(byBeat(90), byWord(92 * WORD_REACH)) : byBeat(90);
  return { "--hero-fs": `${sm.toFixed(2)}vw`, "--hero-fs-lg": `min(${lg.toFixed(2)}vw, 15rem)` } as CSSProperties;
}

export function Hero({
  beats,
  line,
  cta,
  href,
  subject,
}: {
  beats: string[];
  line: string;
  cta: string;
  href: string;
  subject: CampaignPhoto | null;
}) {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion() ?? false;
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const subjectY = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : -40]);
  const typeY = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : 20]);
  const [first, ...rest] = beats;

  return (
    <section
      ref={ref}
      aria-labelledby="hero-title"
      className={cx("relative isolate overflow-hidden bg-bg", subject && "a-grain")}
      style={subject ? ({ "--subject-ar": (subject.width / subject.height).toFixed(4) } as CSSProperties) : undefined}
    >
      {subject ? (
        // Light pool behind the subject (z0): the steel atmosphere, never a rectangular photo edge.
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 opacity-70 [background:radial-gradient(ellipse_70%_36%_at_50%_18%,var(--a-steel),transparent_70%)] lg:[background:radial-gradient(ellipse_38%_50%_at_74%_30%,var(--a-steel),transparent_70%)]"
        />
      ) : null}
      <Frame
        className={cx(
          "relative flex flex-col",
          // The first screen ends above the phone bar (--ui-bottom-nav-h), so "Create a garment" is never under it.
          subject
            ? "min-h-[calc(100svh-3.5rem-var(--ui-bottom-nav-h))] justify-end gap-8 pt-4 pb-8 lg:min-h-[calc(100svh-3.5rem)] lg:gap-12 lg:pt-0 lg:pb-14 [@media(orientation:portrait)_and_(max-height:700px)]:gap-6 [@media(orientation:landscape)_and_(max-height:540px)_and_(max-width:1023px)]:gap-4 [@media(orientation:landscape)_and_(max-height:540px)_and_(max-width:1023px)]:pt-2 [@media(orientation:landscape)_and_(max-height:540px)_and_(max-width:1023px)]:pb-4"
            : "gap-16 pt-[8vh] pb-[9vh] lg:gap-24",
        )}
      >
        {subject ? (
          <motion.div
            // Phones: as wide as 58 % of the screen, but never taller than ~30 % of it, so short screens keep the CTA
            // above the bar (--subject-ar is the cut-out's width / height).
            // Phones held sideways (short landscape): the subject stands at the right, full height, like the desktop
            // layout, and the type and the action keep the first screen.
            className="relative z-10 mx-auto w-[min(58%,calc(30svh*var(--subject-ar)))] max-w-[20rem] [@media(orientation:portrait)_and_(max-height:700px)]:w-[min(58%,calc(24svh*var(--subject-ar)))] md:w-[38%] [@media(orientation:landscape)_and_(max-height:540px)_and_(max-width:1023px)]:absolute [@media(orientation:landscape)_and_(max-height:540px)_and_(max-width:1023px)]:inset-y-0 [@media(orientation:landscape)_and_(max-height:540px)_and_(max-width:1023px)]:right-0 [@media(orientation:landscape)_and_(max-height:540px)_and_(max-width:1023px)]:mx-0 [@media(orientation:landscape)_and_(max-height:540px)_and_(max-width:1023px)]:h-full [@media(orientation:landscape)_and_(max-height:540px)_and_(max-width:1023px)]:w-auto! [@media(orientation:landscape)_and_(max-height:540px)_and_(max-width:1023px)]:max-w-none lg:absolute lg:top-[calc(min(50vw,720px)*-0.19)] lg:-right-10 lg:mx-0 lg:w-[min(50vw,720px)] lg:max-w-none"
            style={{ y: subjectY, aspectRatio: `${subject.width} / ${subject.height}` }}
          >
            <Image
              src={subject.src}
              alt=""
              fill
              priority
              sizes="(min-width: 1024px) 780px, 70vw"
              style={{ objectFit: "cover", objectPosition: "50% 0", filter: "brightness(.92)" }}
            />
          </motion.div>
        ) : null}
        <motion.h1
          id="hero-title"
          className="relative z-20 font-display text-(length:--hero-fs) font-extrabold text-ink uppercase [text-shadow:0_2px_28px_rgb(11_12_14/0.35)] lg:text-(length:--hero-fs-lg) [@media(orientation:landscape)_and_(max-height:540px)_and_(max-width:1023px)]:text-[length:min(var(--hero-fs),11svh)]"
          style={{ ...fit(beats, !!subject), lineHeight: 0.84, letterSpacing: "-0.035em", wordSpacing: "0.08em", fontStretch: "118%", y: typeY }}
        >
          <span className={cx("block", subject && "whitespace-nowrap")}>{first}</span>
          {rest.length > 0 ? <span className={cx("block", subject ? "whitespace-nowrap" : "text-right")}>{rest.join(" ")}</span> : null}
        </motion.h1>
        <div className="relative z-30 grid grid-cols-1 items-end gap-8 lg:grid-cols-12 [@media(orientation:landscape)_and_(max-height:540px)_and_(max-width:1023px)]:gap-4">
          <p className="max-w-[34ch] text-body-lg text-ink-2 lg:col-span-5">{line}</p>
          <div className="lg:col-span-4 lg:col-start-9 lg:justify-self-end">
            <Link href={href} className={buttonStyles({ variant: "primary", size: "lg" })}>
              {cta}
            </Link>
          </div>
        </div>
      </Frame>
    </section>
  );
}
