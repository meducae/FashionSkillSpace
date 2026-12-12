"use client";
/**
 * Brief → Plan → Piece → Versions → Sign-off → Evidence → Hired. The ink rule draws across the steps as the band
 * scrolls through the viewport: motion that explains order (brief §09). Reduced motion shows the drawn line.
 */
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useRef } from "react";

gsap.registerPlugin(ScrollTrigger, useGSAP);

export interface WorkflowStep {
  key: string;
  name: string;
  body: string;
}

export function Workflow({ steps }: { steps: WorkflowStep[] }) {
  const ref = useRef<HTMLOListElement>(null);
  useGSAP(
    () => {
      const root = ref.current;
      if (!root) return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference) and (min-width: 64rem)", () => {
        gsap.fromTo(
          root.querySelector("[data-line]"),
          { scaleX: 0 },
          { scaleX: 1, ease: "none", scrollTrigger: { trigger: root, start: "top 80%", end: "bottom 45%", scrub: 0.6 } },
        );
        gsap.from(root.querySelectorAll("[data-step]"), {
          opacity: 0.25,
          ease: "none",
          stagger: 0.12,
          scrollTrigger: { trigger: root, start: "top 80%", end: "bottom 45%", scrub: 0.6 },
        });
      });
      return () => mm.revert();
    },
    { scope: ref },
  );

  return (
    <ol ref={ref} className="relative grid grid-cols-1 gap-y-8 lg:grid-cols-7 lg:gap-x-[var(--a-grid-gap)]">
      <span
        aria-hidden="true"
        data-line
        className="absolute top-[7px] right-0 left-0 hidden h-px origin-left bg-ink lg:block"
      />
      {steps.map((s, i) => (
        <li key={s.key} data-step className="relative grid grid-cols-[2.5rem_1fr] gap-x-3 lg:block">
          <span
            aria-hidden="true"
            className="relative z-10 mt-0.5 block size-[15px] rounded-pill border border-ink bg-bg lg:mt-0"
          />
          <div className="lg:mt-5">
            <p className="font-mono text-label text-ink-2 uppercase">{String(i + 1).padStart(2, "0")}</p>
            <p className="mt-1 font-display text-display-xs">{s.name}</p>
            <p className="mt-2 text-ui-md text-ink-2 lg:text-body-sm">{s.body}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
