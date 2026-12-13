"use client";
/**
 * Dates and numbers in the viewer's language for client components.
 * Browsers ship reduced ICU data: in Chrome, Uzbek `dateStyle: "medium"` falls back to "2026 M11 26" and
 * relative time to "-2 w". For uz we format from our own messages ("28-noy, 2026", "2 hafta oldin"), matching the
 * server-rendered Folio; en/ru use Intl through next-intl.
 */
import { useCallback } from "react";
import { useFormatter, useLocale, useTimeZone, useTranslations } from "next-intl";

/** The number options the atelier uses (accepted by both Intl and next-intl). */
export interface NumberOptions {
  style?: "decimal" | "percent";
  minimumFractionDigits?: number;
  maximumFractionDigits?: number;
}

const UNITS = [
  ["year", 365 * 24 * 3600],
  ["month", 30 * 24 * 3600],
  ["week", 7 * 24 * 3600],
  ["day", 24 * 3600],
  ["hour", 3600],
  ["minute", 60],
] as const;

export function useDates() {
  const locale = useLocale();
  const format = useFormatter();
  const t = useTranslations("workspace.dates");
  const custom = locale === "uz";
  const timeZone = useTimeZone();
  // Numeric parts in the configured time zone (numbers are reliable even with reduced ICU data).
  const parts = useCallback(
    (v: Date) => {
      const p = new Intl.DateTimeFormat("en-GB", {
        timeZone,
        year: "numeric",
        month: "numeric",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).formatToParts(v);
      const get = (type: Intl.DateTimeFormatPartTypes) => p.find((x) => x.type === type)?.value ?? "";
      return { day: Number(get("day")), month: Number(get("month")), year: Number(get("year")), time: `${get("hour")}:${get("minute")}` };
    },
    [timeZone],
  );

  const date = useCallback(
    (d: Date | string) => {
      const v = typeof d === "string" ? new Date(d) : d;
      if (!custom) return format.dateTime(v, { dateStyle: "medium" });
      const { day, month, year } = parts(v);
      return t("date", { day, month: t(`month.m${month}` as "month.m1"), year });
    },
    [custom, format, parts, t],
  );

  const dateTime = useCallback(
    (d: Date | string) => {
      const v = typeof d === "string" ? new Date(d) : d;
      if (!custom) return format.dateTime(v, { dateStyle: "medium", timeStyle: "short" });
      return `${date(v)}, ${parts(v).time}`;
    },
    [custom, date, format, parts],
  );

  const relative = useCallback(
    (d: Date | string, now: Date) => {
      const v = typeof d === "string" ? new Date(d) : d;
      const seconds = Math.round((v.getTime() - now.getTime()) / 1000);
      const abs = Math.abs(seconds);
      // Under a minute is "just now" in every locale: a seconds count is noise and changes between render and hydration.
      if (abs < 45) return t("justNow");
      if (!custom) return format.relativeTime(v, now);
      for (const [unit, size] of UNITS) {
        if (abs >= size || unit === "minute") {
          const count = Math.max(1, Math.round(abs / size));
          return t(seconds < 0 ? `past.${unit}` : `future.${unit}`, { count });
        }
      }
      return t("justNow");
    },
    [custom, format, t],
  );

  /**
   * Numbers: Chrome's reduced Uzbek data groups "2,688" while the server prints "2 688" (hydration mismatch).
   * Uzbek uses the same conventions as Russian (space grouping, decimal comma), which every runtime ships in full.
   */
  const number = useCallback(
    (value: number, options?: NumberOptions) =>
      custom
        ? new Intl.NumberFormat("ru-RU", options).format(value)
        : options
          ? format.number(value, options)
          : format.number(value),
    [custom, format],
  );

  return { date, dateTime, relative, number };
}
