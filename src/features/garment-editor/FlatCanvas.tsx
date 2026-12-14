"use client";
/**
 * The flat's stage (docs/design/flats.md §7): the same ground as the 3D view (bg-viewport + the radial lift), the
 * flat centred at about 72 % of the height, a ViewSwitch floating at the top centre, and no labels at rest — the
 * region's name shows in a glass chip on hover (near the pointer, after 300 ms) or for the selection.
 */
import { useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ViewSwitch } from "@/ui";
import { cx } from "@/ui/cx";
import type { GarmentRegion } from "@/contracts/garment";
import { FlatSvg, type FlatDrawing, type RegionLook } from "./FlatSvg";

export type FlatView = "front" | "back";

export interface FlatCanvasProps {
  drawing: FlatDrawing;
  view: FlatView;
  /** The views offered in the switch (the builder adds "3d"). */
  views?: { id: string; label: string }[];
  onViewChange?(view: string): void;
  region: GarmentRegion | null;
  onRegionChange?(region: GarmentRegion): void;
  look?: Partial<Record<GarmentRegion, RegionLook>>;
  /** Floating controls at the bottom centre (undo, redo, fit). */
  toolbar?: ReactNode;
  /** Drawn over the flat in the same coordinates (e.g. the measure overlay). */
  overlay?: ReactNode;
  className?: string;
}

const LIFT = "radial-gradient(ellipse 60% 55% at 50% 42%, var(--a-viewport-lift), transparent 72%)";

export function FlatCanvas({ drawing, view, views, onViewChange, region, onRegionChange, look, toolbar, overlay, className }: FlatCanvasProps) {
  const t = useTranslations("garment");
  const stage = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<{ region: GarmentRegion; x: number; y: number } | null>(null);
  // The pointer's last position over the stage: a region can be entered before any move event reaches us.
  const pointer = useRef({ x: 0, y: 0 });
  const place = (x: number, y: number) => {
    const r = stage.current?.getBoundingClientRect();
    if (!r) return { x, y };
    // 12 px off the pointer, kept inside the stage (flats.md §5).
    return { x: Math.min(Math.max(x + 12, 8), r.width - 140), y: Math.min(Math.max(y + 12, 8), r.height - 36) };
  };

  const items = views ?? [
    { id: "front", label: t("view.front") },
    { id: "back", label: t("view.back") },
  ];

  return (
    <div
      ref={stage}
      className={cx("relative isolate overflow-hidden bg-viewport", className)}
      onPointerMove={(e) => {
        if (!stage.current) return;
        const r = stage.current.getBoundingClientRect();
        pointer.current = { x: e.clientX - r.left, y: e.clientY - r.top };
        // Functional update: an enter (new region) and a move arrive in the same tick, and a stale copy of `hover`
        // here would put the previous region's name back on the chip while the outline shows the new one.
        const at = place(pointer.current.x, pointer.current.y);
        setHover((h) => (h ? { ...h, ...at } : h));
      }}
    >
      <div aria-hidden className="absolute inset-0 -z-10" style={{ background: LIFT }} />
      <div className={cx("absolute inset-x-0 flex items-center justify-center px-[8%]", onViewChange ? "top-16" : "top-[8%]", toolbar ? "bottom-16" : "bottom-[8%]")}>
        <div className="relative h-full w-full">
          <FlatSvg
            drawing={drawing}
            selected={region}
            onSelect={onRegionChange}
            onHover={(r) => setHover(r ? { region: r, ...place(pointer.current.x, pointer.current.y) } : null)}
            look={look}
            label={t(`view.${view}`)}
            className="motion-safe:animate-[ui-fade-in_200ms_var(--a-ease-out)]"
            key={view}
          />
          {overlay}
        </div>
      </div>

      {onViewChange && (
        <div className="absolute inset-x-0 top-4 z-10 flex justify-center">
          <ViewSwitch aria-label={t("view.front")} items={items} selectedKey={view} onSelectionChange={onViewChange} appearance="floating" />
        </div>
      )}

      {/* The region's name: near the pointer on hover; otherwise the selection, quietly at the bottom-left. */}
      {hover && hover.region !== region ? (
        // The 300 ms delay is the animation's (restarted per region by the key), so no timer state is needed.
        <span
          key={hover.region}
          aria-hidden
          className="ui-glass pointer-events-none absolute z-10 rounded-pill px-2.5 py-1 text-ui-xs text-ink motion-safe:[animation:ui-fade-in_120ms_var(--a-ease-out)_300ms_both]"
          style={{ left: hover.x, top: hover.y }}
        >
          {t(`regions.${hover.region}` as never)}
        </span>
      ) : region ? (
        <span aria-live="polite" className="ui-glass pointer-events-none absolute bottom-4 left-4 z-10 rounded-pill px-2.5 py-1 text-ui-xs text-ink">
          {t(`regions.${region}` as never)}
        </span>
      ) : null}

      {toolbar && <div className="absolute inset-x-0 bottom-3 z-10 flex justify-center">{toolbar}</div>}
    </div>
  );
}
