"use client";
/**
 * Editorial reveal (landing only, Motion — decision D-015: no GSAP).
 * Content is never hidden by default: the server HTML, no-JS readers, print, full-page captures and slow hydration all
 * show final states. A band animates only when the observer fires while the band is still BELOW the viewport (so the
 * hide is never visible); bands already on screen stay static. Reduced motion: no animation at all.
 */
import { stagger, useAnimate, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, type ReactNode } from "react";
import styles from "./landing.module.css";

/** --a-ease-editorial = cubic-bezier(0.16, 1, 0.3, 1) */
const EDITORIAL_EASE = [0.16, 1, 0.3, 1] as const;

export function Reveal({ children, className }: { children: ReactNode; className?: string }) {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  // Fires shortly before the band enters the viewport from below.
  const inView = useInView(scope, { once: true, margin: "0px 0px 25% 0px" });
  const reduced = useReducedMotion();
  const done = useRef(false);

  useEffect(() => {
    const el = scope.current;
    if (!inView || reduced || done.current || !el) return;
    done.current = true;
    if (el.getBoundingClientRect().top < window.innerHeight) return; // already visible: never hide what is on screen
    if (el.querySelectorAll("[data-reveal]").length === 0) return;
    animate(
      "[data-reveal]",
      { opacity: [0, 1], transform: ["translateY(28px)", "translateY(0px)"] },
      { duration: 1, ease: EDITORIAL_EASE, delay: stagger(0.08) },
    );
  }, [inView, reduced, animate, scope]);

  return (
    <div ref={scope} className={className ? `${styles.reveal} ${className}` : styles.reveal}>
      {children}
    </div>
  );
}
