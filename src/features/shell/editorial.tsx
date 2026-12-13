/**
 * Small composition helpers shared by the public experiences (landing, discover, folio, house, studio).
 * Page-level layout only — interactive primitives come from src/ui. OWNER: atelier-uipub.
 */
import { DemoDataBadge } from "@/ui/demo-data";
import { Fragment, type ComponentPropsWithoutRef, type ReactNode } from "react";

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
    <As className={cx("text-ui-md text-ink-2", className)}>
      {children}
    </As>
  );
}

/** Marks seeded demonstration records (AGENTS.md: seeded records are labelled "Demo data" wherever shown). */
/** The quiet "Demo" marker (D-019). Place it once per record, inside its metadata line. */
export function DemoDataMark({ className }: { className?: string }) {
  // The badge itself now carries a 24 px tap target (WCAG 2.2 2.5.8, components).
  return <DemoDataBadge className={className} />;
}

/**
 * A record's metadata in one quiet sentence-case line: "TOLA · Tashkent · Demo". Empty items are skipped; the
 * separators are decoration (aria-hidden). Capitals are typography, not text (copy-v2 rule 10).
 */
/**
 * Action buttons on phones: full width (a deliberate stack, primary first), and a long label wraps inside the pill
 * instead of overflowing a 320 px screen. Add to buttonStyles(...) links and buttons in page-level action rows.
 */
export const phoneStack =
  "max-sm:w-full max-sm:h-auto! max-sm:min-h-(--ui-h-lg) max-sm:whitespace-normal! max-sm:py-2.5 max-sm:text-center max-sm:text-balance";

export function MetaLine({
  items,
  className,
  as: As = "p",
}: {
  items: ReactNode[];
  className?: string;
  as?: "p" | "div" | "span";
}) {
  const shown = items.filter((x) => x !== null && x !== undefined && x !== false && x !== "");
  if (shown.length === 0) return null;
  return (
    <As className={cx("text-ui-md text-ink-2", className)}>
      {shown.map((item, i) => (
        <Fragment key={i}>
          {i > 0 ? (
            <>
              <span aria-hidden="true" className="px-1.5 text-ink-3">
                ·
              </span>
              {/* A line may break after a separator: items carry no spaces between them (narrow phones, QA 320). */}
              <wbr />
            </>
          ) : null}
          {item}
        </Fragment>
      ))}
    </As>
  );
}
