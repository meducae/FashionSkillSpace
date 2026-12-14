"use client";
/**
 * The garment's parts as chips with their current colour, or the fabric itself when it has its own colours (an ikat
 * has no single colour), the same swatch as the parts list: the one-glance way to pick what to change (UX v3).
 * Phones scroll them sideways in the Edit sheet; the desktop inspector wraps them when nothing is selected.
 */
import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { cx } from "@/ui/cx";
import { resolvePart } from "../data/parts";
import { Swatch } from "../ui/Swatch";
import { useStore } from "../state/store";
import { useWorkspace } from "../WorkspaceContext";

export function PartChips({ layout = "scroll", className }: { layout?: "scroll" | "wrap"; className?: string }) {
  const t = useTranslations("workspace");
  const { store, lookups, actions } = useWorkspace();
  const shown = useStore(store, (s) => s.viewing?.state ?? s.history.present);
  const selected = useStore(store, (s) => s.selectedPartId);
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (layout === "scroll") listRef.current?.querySelector<HTMLElement>("[aria-pressed=true]")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [selected, layout]);
  if (lookups.parts.length === 0) return <p className="text-ui-sm text-ink-3">{t("parts.empty")}</p>;
  return (
    <div
      ref={listRef}
      role="group"
      aria-label={t("tabs.parts")}
      className={cx(
        "flex gap-2",
        layout === "scroll" ? "shrink-0 overflow-x-auto overscroll-x-contain [scrollbar-width:none]" : "flex-wrap",
        className,
      )}
    >
      {lookups.parts.map((part) => {
        const r = resolvePart(part, shown, lookups);
        const active = part.id === selected;
        return (
          <button
            key={part.id}
            type="button"
            aria-pressed={active}
            onClick={() => {
              actions.selectPart(active ? null : part.id);
              if (!active) actions.frame();
            }}
            className={cx(
              "inline-flex shrink-0 items-center gap-2 rounded-pill border pr-4 pl-1.5 text-ui-sm whitespace-nowrap outline-none",
              "transition-colors duration-(--a-dur-1) focus-visible:ring-2 focus-visible:ring-focus",
              layout === "scroll" ? "h-11" : "h-10",
              active ? "border-selection bg-selection/10 text-ink" : "border-line text-ink-2 hover:border-line-strong active:bg-surface-2",
            )}
          >
            <Swatch
              color={r.color}
              thumbnail={r.fabric?.thumbnail}
              tint={r.fabric?.tintable ?? true}
              size={layout === "scroll" ? 32 : 28}
              className="rounded-pill"
            />
            {part.name || part.id}
          </button>
        );
      })}
    </div>
  );
}
