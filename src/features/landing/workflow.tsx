"use client";
/**
 * Brief → Plan → Piece → Versions → Sign-off → Evidence → Hired. On desktop the ink rule draws across the steps as the
 * band scrolls through the viewport, and each step comes up to full ink as the line reaches it: motion that explains
 * order (brief §09). Motion's useScroll (decision D-015). Reduced motion shows the drawn line and every step.
 */
import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";
import { useRef, useSyncExternalStore } from "react";

export interface WorkflowStep {
  key: string;
  name: string;
  body: string;
}

const DESKTOP = "(min-width: 64rem)";
function useIsDesktop(): boolean {
  return useSyncExternalStore(
    (notify) => {
      const mq = window.matchMedia(DESKTOP);
      mq.addEventListener("change", notify);
      return () => mq.removeEventListener("change", notify);
    },
    () => window.matchMedia(DESKTOP).matches,
    () => false,
  );
}

function Step({
  step,
  index,
  count,
  progress,
  animated,
}: {
  step: WorkflowStep;
  index: number;
  count: number;
  progress: MotionValue<number>;
  animated: boolean;
}) {
  const at = index / (count - 1);
  // The marker fills as the line reaches the step; text never dims (contrast stays at ink / ink-2, QA-017).
  const fill = useTransform(progress, [Math.max(0, at - 0.06), at], [0, 1]);
  return (
    <li className="relative grid grid-cols-[2.5rem_1fr] gap-x-3 lg:block">
      <span aria-hidden="true" className="relative z-10 mt-0.5 flex size-[15px] items-center justify-center rounded-pill border border-ink bg-bg lg:mt-0">
        <motion.span style={animated ? { scale: fill } : undefined} className="size-[9px] rounded-pill bg-ink" />
      </span>
      <div className="lg:mt-5">
        <p className="font-mono text-label text-ink-2 uppercase">{String(index + 1).padStart(2, "0")}</p>
        <p className="mt-1 font-display text-display-xs">{step.name}</p>
        <p className="mt-2 text-ui-md text-ink-2 lg:text-body-sm">{step.body}</p>
      </div>
    </li>
  );
}

export function Workflow({ steps }: { steps: WorkflowStep[] }) {
  const ref = useRef<HTMLOListElement>(null);
  const reduced = useReducedMotion();
  const desktop = useIsDesktop();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 80%", "end 45%"] });
  const animated = desktop && !reduced;

  return (
    <ol ref={ref} className="relative grid grid-cols-1 gap-y-8 lg:grid-cols-7 lg:gap-x-[var(--a-grid-gap)]">
      <motion.span
        aria-hidden="true"
        style={animated ? { scaleX: scrollYProgress } : undefined}
        className="absolute top-[7px] right-0 left-0 hidden h-px origin-left bg-ink lg:block"
      />
      {steps.map((s, i) => (
        <Step key={s.key} step={s} index={i} count={steps.length} progress={scrollYProgress} animated={animated} />
      ))}
    </ol>
  );
}
