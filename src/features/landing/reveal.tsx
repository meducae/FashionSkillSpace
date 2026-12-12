"use client";
/**
 * Scroll-linked editorial reveal (landing only, GSAP per AGENTS.md). Children marked [data-reveal] rise into place
 * once as their band enters the viewport. Under prefers-reduced-motion nothing moves: final states only.
 */
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useRef, type ReactNode } from "react";

gsap.registerPlugin(ScrollTrigger, useGSAP);

/** --a-ease-editorial = cubic-bezier(0.16, 1, 0.3, 1) ≈ expo.out */
const EDITORIAL_EASE = "expo.out";

export function Reveal({ children, className, as: As = "div" }: { children: ReactNode; className?: string; as?: "div" | "section" }) {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      const root = ref.current;
      if (!root) return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const items = root.querySelectorAll<HTMLElement>("[data-reveal]");
        if (items.length === 0) return;
        gsap.from(items, {
          y: 28,
          opacity: 0,
          duration: 1,
          ease: EDITORIAL_EASE,
          stagger: 0.08,
          scrollTrigger: { trigger: root, start: "top 82%", once: true },
        });
      });
      return () => mm.revert();
    },
    { scope: ref },
  );
  return (
    <As ref={ref} className={className}>
      {children}
    </As>
  );
}
