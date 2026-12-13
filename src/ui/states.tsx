/**
 * Skeleton · EmptyState · InlineAlert — server-compatible (no "use client").
 * Every data view needs loading (Skeleton, with aria-busy on the region), empty (EmptyState) and error
 * (ErrorState, client) states.
 */
import type { CSSProperties, ReactNode } from "react";
import { cx } from "./cx";
import { Glyph, type GlyphName } from "./glyphs";

/** A placeholder block. Size it with className (h-*, w-*). Decorative: mark the region aria-busy instead. */
export function Skeleton({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <span
      aria-hidden
      style={style}
      className={cx(
        "block rounded-(--ui-r-control) bg-(color:--ui-skeleton) animate-[ui-breathe_1.8s_ease-in-out_infinite]",
        // Nothing loops in the workspace (design-system §7): a static placeholder there.
        "in-data-[density=workspace]:animate-none",
        className,
      )}
    />
  );
}

/** Lines of text-shaped skeletons; the last line is shorter. */
export function SkeletonText({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <span aria-hidden className={cx("flex flex-col gap-2", className)}>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className={cx("h-[0.7em]", i === lines - 1 && lines > 1 ? "w-3/5" : "w-full")} />
      ))}
    </span>
  );
}

export interface EmptyStateProps {
  title: ReactNode;
  description?: ReactNode;
  /** A meaningful icon (e.g. <Icon name="layers" size={20} />), not decoration. */
  icon?: ReactNode;
  /** The next step: usually one Button. */
  action?: ReactNode;
  align?: "center" | "start";
  /** `compact` for panels in the workspace; `page` for full views. */
  size?: "compact" | "page";
  className?: string;
}

export function EmptyState({ title, description, icon, action, align = "center", size = "compact", className }: EmptyStateProps) {
  return (
    <div
      className={cx(
        "flex flex-col gap-2 font-text",
        align === "center" ? "items-center text-center" : "items-start text-left",
        size === "page" ? "px-6 py-16" : "px-4 py-8",
        className,
      )}
    >
      {icon ? <span className="mb-1 flex text-ink-3">{icon}</span> : null}
      <p
        className={cx(
          "m-0 text-ink",
          size === "page" ? "font-display text-display-xs font-semibold" : "text-(length:--ui-fs-md) font-medium",
        )}
      >
        {title}
      </p>
      {description ? (
        <p className={cx("m-0 max-w-[44ch] text-ink-3", size === "page" ? "text-body-sm" : "text-(length:--ui-fs-sm)")}>
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-2 flex items-center gap-2">{action}</div> : null}
    </div>
  );
}

export type AlertTone = "info" | "success" | "warning" | "danger" | "ai";

/** A soft container tinted by the tone (no outline, no side rule): tonal separation (brief §06). */
const ALERT: Record<AlertTone, { glyph: GlyphName; tint: string; ink: string }> = {
  info: { glyph: "info", tint: "bg-info/9", ink: "text-info" },
  success: { glyph: "success", tint: "bg-success/9", ink: "text-success" },
  warning: { glyph: "warning", tint: "bg-warning/10", ink: "text-warning" },
  danger: { glyph: "error", tint: "bg-danger/9", ink: "text-danger" },
  ai: { glyph: "ai", tint: "bg-ai/9", ink: "text-ai" },
};

export interface InlineAlertProps {
  tone?: AlertTone;
  title?: ReactNode;
  children?: ReactNode;
  /** Trailing action (a Button / Link). */
  action?: ReactNode;
  className?: string;
}

/**
 * A message in the flow of the page: a soft container tinted by its tone, with the tone's icon.
 * Danger/warning are announced (role="alert"); info/success/ai are polite (role="status").
 */
export function InlineAlert({ tone = "info", title, children, action, className }: InlineAlertProps) {
  const a = ALERT[tone];
  return (
    <div
      role={tone === "danger" || tone === "warning" ? "alert" : "status"}
      className={cx(
        "relative flex items-start gap-2.5 rounded-(--ui-r-field) py-3 pr-3 pl-3.5 font-text",
        a.tint,
        className,
      )}
    >
      <Glyph name={a.glyph} className={cx("mt-px size-4 shrink-0", a.ink)} />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        {title ? <p className="m-0 text-(length:--ui-fs-md) leading-snug font-medium text-ink">{title}</p> : null}
        {children ? <div className="text-(length:--ui-fs-sm) leading-snug text-ink-2">{children}</div> : null}
      </div>
      {action ? <div className="flex shrink-0 items-center">{action}</div> : null}
    </div>
  );
}
