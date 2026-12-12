"use client";
/** Layout helpers for the style guide (internal). */
import type { ReactNode } from "react";
import { Surface, cx } from "@/ui";

export function Section({ id, title, note, children }: { id: string; title: string; note?: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-14 border-b border-line">
      <div className="flex items-baseline gap-4 px-10 pt-10 pb-5">
        <h2 className="m-0 font-display text-[28px] leading-none font-normal tracking-tight text-ink">{title}</h2>
        {note ? <p className="m-0 max-w-[72ch] text-[13px] text-ink-3">{note}</p> : null}
      </div>
      {children}
    </section>
  );
}

/** The same specimen on both surfaces, side by side. */
export function Pair({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className="grid grid-cols-1 border-t border-line xl:grid-cols-2">
      <Surface kind="editorial" className={cx("min-w-0 p-10", className)}>
        <SurfaceLabel>Editorial · paper</SurfaceLabel>
        {children}
      </Surface>
      <Surface kind="atelier" className={cx("min-w-0 p-8", className)}>
        <SurfaceLabel>Atelier · workspace</SurfaceLabel>
        {children}
      </Surface>
    </div>
  );
}

function SurfaceLabel({ children }: { children: ReactNode }) {
  return <p className="m-0 mb-6 font-mono text-[11px] tracking-wide text-ink-3 uppercase">{children}</p>;
}

/** A labelled row of specimens. */
export function Row({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className="grid grid-cols-[112px_minmax(0,1fr)] items-start gap-4 border-t border-line py-3 first-of-type:border-t-0">
      <span className="pt-1 font-mono text-[11px] text-ink-3">{label}</span>
      <div className={cx("flex min-w-0 flex-wrap items-center gap-3", className)}>{children}</div>
    </div>
  );
}

/** Forces RAC state attributes on a static element for state specimens (hover, pressed, focus). */
export function forced(state: "hovered" | "pressed" | "focus" | "disabled" | "selected" | "none") {
  switch (state) {
    case "hovered":
      return { "data-hovered": true };
    case "pressed":
      return { "data-pressed": true, "data-hovered": true };
    case "focus":
      return { "data-focus-visible": true, "data-focused": true };
    case "disabled":
      return { "data-disabled": true };
    case "selected":
      return { "data-selected": true };
    default:
      return {};
  }
}

/** A focus ring identical to the global :focus-visible outline, for static specimens. */
export const FOCUS_RING = "outline-2 outline-offset-2 outline-focus";
