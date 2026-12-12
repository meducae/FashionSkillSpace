/**
 * Small composition helpers shared by the public experiences (landing, discover, folio, house, studio).
 * Page-level layout only — interactive primitives come from src/ui. OWNER: atelier-uipub.
 */
import { useTranslations } from "next-intl";
import type { ComponentPropsWithoutRef, ReactNode } from "react";

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

/** Page frame: one horizontal rhythm for every public page. */
export const frameClass = "mx-auto w-full max-w-[1680px] px-4 sm:px-6 lg:px-10 2xl:px-14";

export function Frame({ className, ...props }: ComponentPropsWithoutRef<"div">) {
  return <div {...props} className={cx(frameClass, className)} />;
}

/** Small mono label above a heading or a data group ("BRIEF · OPEN", "EVIDENCE"). */
export function Eyebrow({
  children,
  className,
  as: As = "p",
}: {
  children: ReactNode;
  className?: string;
  as?: "p" | "span" | "div" | "h2" | "h3" | "dt";
}) {
  return (
    <As className={cx("font-mono text-label text-ink-3 uppercase", className)}>
      {children}
    </As>
  );
}

/** Marks seeded demonstration records (AGENTS.md: seeded records are labelled "Demo data" wherever shown). */
export function DemoDataMark({ className, tone = "default" }: { className?: string; tone?: "default" | "inverse" }) {
  const t = useTranslations("common");
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center gap-1.5 border px-1.5 py-px font-mono text-label uppercase",
        tone === "inverse" ? "border-ink-inverse/40 text-ink-inverse/80" : "border-line-strong text-ink-2",
        className,
      )}
    >
      <span aria-hidden="true" className={cx("size-1 rounded-pill", tone === "inverse" ? "bg-ink-inverse/80" : "bg-ink-2")} />
      {t("demoData")}
    </span>
  );
}
