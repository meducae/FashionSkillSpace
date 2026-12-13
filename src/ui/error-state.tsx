"use client";
/**
 * ErrorState — a failed load with a real retry. Defaults to localised "Something went wrong" copy;
 * pass the specific reason when you know it (e.g. "AI unavailable: Codex is not signed in").
 */
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Button } from "./button";
import { cx } from "./cx";
import { Glyph } from "./glyphs";

export interface ErrorStateProps {
  title?: ReactNode;
  description?: ReactNode;
  /** Technical detail (an error code or message), shown small in mono. */
  details?: string;
  onRetry?: () => void;
  isRetrying?: boolean;
  retryLabel?: string;
  align?: "center" | "start";
  size?: "compact" | "page";
  className?: string;
}

export function ErrorState({
  title,
  description,
  details,
  onRetry,
  isRetrying,
  retryLabel,
  align = "center",
  size = "compact",
  className,
}: ErrorStateProps) {
  const t = useTranslations("ui");
  return (
    <div
      role="alert"
      className={cx(
        "flex flex-col gap-2 font-text",
        align === "center" ? "items-center text-center" : "items-start text-left",
        size === "page" ? "px-6 py-16" : "px-4 py-8",
        className,
      )}
    >
      <Glyph name="error" className="mb-1 size-5 text-danger" />
      <p
        className={cx(
          "m-0 text-ink",
          size === "page" ? "font-display text-display-xs font-semibold" : "text-(length:--ui-fs-md) font-medium",
        )}
      >
        {title ?? t("error.title")}
      </p>
      <p className={cx("m-0 max-w-[48ch] text-ink-3", size === "page" ? "text-body-sm" : "text-(length:--ui-fs-sm)")}>
        {description ?? t("error.description")}
      </p>
      {details ? (
        <code className="max-w-full truncate font-mono text-(length:--ui-label-fs) text-ink-3">{details}</code>
      ) : null}
      {onRetry ? (
        <Button variant="secondary" size="sm" onPress={onRetry} isPending={isRetrying} className="mt-2">
          {retryLabel ?? t("retry")}
        </Button>
      ) : null}
    </div>
  );
}
