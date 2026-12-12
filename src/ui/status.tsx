/**
 * StatusTag & DemoDataBadge — server-compatible (no "use client").
 * StatusTag is a quiet tone dot + label (no coloured pills). Built-in statuses cover sign-off reviews and drafts;
 * use `tone` + children for anything else. DemoDataBadge marks seeded records (isSeed) — required wherever they show.
 */
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { cx } from "./cx";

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

const DOT: Record<StatusTone, string> = {
  neutral: "bg-ink-3",
  info: "bg-info",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  ai: "bg-ai",
  muted: "bg-line-strong",
};

export type StatusTagProps =
  | { status: BuiltInStatus | "seed"; tone?: never; children?: never; className?: string }
  | { status?: never; tone: StatusTone; children: ReactNode; className?: string };

const tagBase =
  "inline-flex h-5 shrink-0 items-center gap-1.5 rounded-xs border border-line px-1.5 font-text text-(length:--ui-label-fs) leading-none font-medium whitespace-nowrap";

export function StatusTag(props: StatusTagProps) {
  const t = useTranslations("ui.status");
  if (props.status === "seed") return <DemoDataBadge className={props.className} />;
  const tone = props.status ? STATUS_TONE[props.status] : props.tone;
  const label = props.status ? t(props.status) : props.children;
  return (
    <span className={cx(tagBase, tone === "muted" ? "text-ink-3" : "text-ink-2", props.className)}>
      <span aria-hidden className={cx("size-1.5 shrink-0 rounded-pill", DOT[tone])} />
      {label}
    </span>
  );
}

/** "Demo data" — mandatory label for seeded records (`isSeed`). */
export function DemoDataBadge({ className }: { className?: string }) {
  const t = useTranslations("common");
  return (
    <span
      className={cx(
        "inline-flex h-5 shrink-0 items-center rounded-xs border border-dashed border-line-strong px-1.5",
        "font-mono text-[10px] leading-none tracking-[0.06em] whitespace-nowrap text-ink-3 uppercase",
        className,
      )}
    >
      {t("demoData")}
    </span>
  );
}
