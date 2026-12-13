"use client";
/**
 * A relative time ("3 days ago") that hydrates cleanly. The server and the browser read their clocks a moment apart,
 * so the text may differ by one unit at a boundary: the <time> element accepts the server's text (React only skips
 * the check for this element's own text), and the caller's `useNow({ updateInterval })` refreshes it after mount.
 */
import { useDates } from "./dates";

export function RelativeTime({ value, now, className }: { value: string | Date; now: Date; className?: string }) {
  const dates = useDates();
  const iso = typeof value === "string" ? value : value.toISOString();
  return (
    <time dateTime={iso} title={dates.dateTime(value)} className={className} suppressHydrationWarning>
      {dates.relative(value, now)}
    </time>
  );
}
