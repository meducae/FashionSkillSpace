/**
 * StatusTag & DemoDataBadge — server-compatible (no "use client").
 * StatusTag is a soft tonal pill: tone-coloured icon + ink-2 label: built-in statuses for sign-off reviews and drafts;
 * use `tone` (+ optional `icon`) + children for anything else. The AI tone always shows the "ai" mark. DemoDataBadge (demo-data.tsx) is the one quiet sample-data marker (D-019).
 */
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { cx } from "./cx";
import { DemoDataBadge } from "./demo-data";
import { Glyph, type GlyphName } from "./glyphs";

export type StatusTone = "neutral" | "info" | "success" | "warning" | "danger" | "ai" | "muted";
export type BuiltInStatus = "draft" | "open" | "approved" | "changes_requested" | "withdrawn" | "superseded";

const STATUS_TONE: Record<BuiltInStatus, StatusTone> = {
  draft: "neutral",
  open: "info",
  approved: "success",
  changes_requested: "warning",
  withdrawn: "muted",
  superseded: "muted",
};

/** Tone colour for the status mark (icon or dot). */
const TONE_INK: Record<StatusTone, string> = {
  neutral: "text-ink-3",
  info: "text-info",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
  ai: "text-ai",
  muted: "text-ink-3",
};

/** Status carries an icon and a word, never colour alone (design-system §5). */
const STATUS_GLYPH: Record<BuiltInStatus, GlyphName> = {
  draft: "edit",
  open: "clock",
  approved: "approve",
  changes_requested: "request-changes",
  withdrawn: "close",
  superseded: "history",
};

export type StatusTagProps =
  | { status: BuiltInStatus | "seed"; tone?: never; icon?: never; children?: never; className?: string }
  | { status?: never; tone: StatusTone; icon?: GlyphName; children: ReactNode; className?: string };

const tagBase =
  "inline-flex h-6 shrink-0 items-center gap-1.5 rounded-pill bg-(color:--ui-tone-1) pr-2.5 pl-2 font-text text-(length:--ui-label-fs) leading-none font-medium whitespace-nowrap";

export function StatusTag(props: StatusTagProps) {
  const t = useTranslations("ui.status");
  if (props.status === "seed") return <DemoDataBadge className={props.className} />;
  const tone = props.status ? STATUS_TONE[props.status] : props.tone;
  const glyph: GlyphName | undefined = props.status ? STATUS_GLYPH[props.status] : (props.icon ?? (tone === "ai" ? "ai" : undefined));
  const label = props.status ? t(props.status) : props.children;
  return (
    <span className={cx(tagBase, "text-ink-2", props.className)}>
      {glyph ? (
        <Glyph name={glyph} size={12} className={cx("shrink-0", TONE_INK[tone])} />
      ) : (
        <span aria-hidden className={cx("mx-0.5 size-1.5 shrink-0 rounded-pill bg-current", TONE_INK[tone])} />
      )}
      {label}
    </span>
  );
}

/** The one sample-data marker lives in demo-data.tsx (interactive, client); re-exported here for existing imports. */
export { DemoDataBadge } from "./demo-data";
