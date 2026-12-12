"use client";
/**
 * Spinner — ONLY for work whose duration is genuinely unknown (a server round-trip, an AI run step without
 * progress data). If you know the progress, use ProgressBar with a real value.
 * Built on RAC ProgressBar (indeterminate) so a pending Button announces it automatically.
 */
import { useTranslations } from "next-intl";
import { ProgressBar } from "react-aria-components";
import { cx } from "./cx";

export interface SpinnerProps {
  /** Accessible label; defaults to "Loading…". */
  label?: string;
  size?: 12 | 14 | 16 | 20 | 24;
  className?: string;
}

export function Spinner({ label, size = 16, className }: SpinnerProps) {
  const t = useTranslations("ui");
  return (
    <ProgressBar
      isIndeterminate
      aria-label={label ?? t("loading")}
      className={cx("inline-flex shrink-0 items-center justify-center text-current", className)}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden
        className="animate-[ui-spin_0.9s_linear_infinite]"
      >
        <circle cx="8" cy="8" r="6" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1.5" />
        <path d="M14 8a6 6 0 0 0-6-6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    </ProgressBar>
  );
}
