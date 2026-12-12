"use client";
/**
 * Kbd — a keyboard shortcut, rendered per platform from one notation ("mod+shift+z").
 * `plain` (default) is quiet inline text for tooltips and menus; `cap` draws hairline key caps for help panels.
 */
import { useTranslations } from "next-intl";
import { cx } from "./cx";
import { formatShortcut } from "./shortcut";
import { usePlatform } from "./use-platform";

export interface KbdProps {
  shortcut: string;
  variant?: "plain" | "cap";
  className?: string;
}

const SPOKEN = new Set([
  "meta",
  "ctrl",
  "alt",
  "shift",
  "enter",
  "escape",
  "backspace",
  "delete",
  "tab",
  "space",
  "arrowup",
  "arrowdown",
  "arrowleft",
  "arrowright",
  "plus",
]);

export function Kbd({ shortcut, variant = "plain", className }: KbdProps) {
  const t = useTranslations("ui.keys");
  const platform = usePlatform();
  const f = formatShortcut(shortcut, platform);
  const spoken = f.tokens
    .map((tok) => {
      if (!SPOKEN.has(tok)) return tok.toUpperCase();
      if (platform !== "mac" && tok === "meta") return t("metaOther");
      if (platform !== "mac" && tok === "alt") return t("altOther");
      return t(tok as "meta");
    })
    .join(" ");

  if (variant === "cap") {
    return (
      <kbd className={cx("inline-flex items-center gap-0.5 font-text", className)}>
        {f.keys.map((k, i) => (
          <span
            key={`${k}-${i}`}
            aria-hidden
            className="inline-flex h-[1.6em] min-w-[1.6em] items-center justify-center rounded-xs border border-line-strong bg-surface px-1 text-[0.85em] leading-none text-ink-2 tabular-nums"
          >
            {k}
          </span>
        ))}
        <span className="sr-only">{spoken}</span>
      </kbd>
    );
  }
  return (
    <kbd className={cx("font-text tracking-wide text-current tabular-nums whitespace-nowrap", className)}>
      <span aria-hidden>{f.text}</span>
      <span className="sr-only">{spoken}</span>
    </kbd>
  );
}
