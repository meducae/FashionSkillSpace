"use client";
/**
 * Stand-in for components' BottomSheet (`@/ui`, UX v3): the same props, so the swap is an import change.
 * Positioned inside the nearest positioned ancestor (the studio stage, like `portal={false}`). Snap points are
 * fractions of that container. Below `modalFromSnap` the sheet is non-modal: the 3D view above it stays interactive.
 * Drag happens on the handle and header only; the body scrolls by itself.
 */
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { IconButton } from "@/ui";
import { cx } from "@/ui/cx";
import { WsIcon } from "../ui/icons";

export interface SheetProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  /** Ascending fractions (0–1) of the container height. */
  snapPoints: number[];
  snap: number;
  onSnapChange: (index: number) => void;
  /** At this snap and above the sheet is modal (scrim, focus kept inside). */
  modalFromSnap?: number;
  title?: ReactNode;
  headerEnd?: ReactNode;
  "aria-label"?: string;
  /** Settled visible height in px (0 when closed). */
  onHeightChange?: (px: number) => void;
  children: ReactNode;
  className?: string;
}

const DRAG_CLOSE_PX = 72;

export function BottomSheet({
  isOpen,
  onOpenChange,
  snapPoints,
  snap,
  onSnapChange,
  modalFromSnap = snapPoints.length,
  title,
  headerEnd,
  "aria-label": ariaLabel,
  onHeightChange,
  children,
  className,
}: SheetProps) {
  const t = useTranslations("workspace");
  const titleId = useId();
  const ref = useRef<HTMLElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const [containerH, setContainerH] = useState(0);
  const [drag, setDrag] = useState<{ startY: number; startH: number; h: number } | null>(null);
  const index = Math.max(0, Math.min(snap, snapPoints.length - 1));
  const modal = isOpen && index >= modalFromSnap;
  const settled = isOpen ? Math.round((snapPoints[index] ?? 0.4) * containerH) : 0;
  const height = drag ? drag.h : settled;

  // Measure the container (the stage), so heights follow rotation and the on-screen keyboard.
  useLayoutEffect(() => {
    const parent = ref.current?.parentElement;
    if (!parent) return;
    const measure = () => setContainerH(parent.clientHeight);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(parent);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!drag) onHeightChange?.(settled);
  }, [settled, drag, onHeightChange]);

  // Focus moves in on open and returns to what opened it on close.
  useEffect(() => {
    if (!isOpen) return;
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    ref.current?.focus({ preventScroll: true });
    return () => {
      const back = opener.current;
      if (back?.isConnected) back.focus({ preventScroll: true });
    };
  }, [isOpen]);

  const stepDown = useCallback(() => {
    if (index > 0) onSnapChange(index - 1);
    else onOpenChange(false);
  }, [index, onOpenChange, onSnapChange]);

  // A press becomes a drag only after it moves: a tap on the handle stays a click (pointer capture would swallow it).
  const press = useRef<{ id: number; y: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest("button:not([data-sheet-handle]), a, input, textarea")) return;
    press.current = { id: e.pointerId, y: e.clientY };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const p = press.current;
    if (!p || p.id !== e.pointerId) return;
    if (!drag) {
      if (Math.abs(e.clientY - p.y) < 6) return;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
    const startH = drag?.startH ?? settled;
    const h = Math.max(0, Math.min(containerH, startH + (p.y - e.clientY)));
    setDrag({ startY: p.y, startH, h });
  };
  const onPointerUp = () => {
    press.current = null;
    if (!drag) return;
    const h = drag.h;
    setDrag(null);
    const lowest = (snapPoints[0] ?? 0.4) * containerH;
    if (h < lowest - DRAG_CLOSE_PX) return onOpenChange(false);
    let best = 0;
    snapPoints.forEach((p, i) => {
      if (Math.abs(p * containerH - h) < Math.abs((snapPoints[best] ?? 0) * containerH - h)) best = i;
    });
    onSnapChange(best);
  };

  return (
    <>
      {modal && (
        <div
          aria-hidden
          className="absolute inset-0 z-40 bg-ink/30 motion-safe:animate-[ui-fade-in_var(--a-dur-2)_var(--a-ease-out)]"
          onClick={() => onSnapChange(Math.max(0, modalFromSnap - 1))}
        />
      )}
      <section
        ref={ref}
        role="dialog"
        aria-modal={modal || undefined}
        aria-labelledby={title ? titleId : undefined}
        aria-label={title ? undefined : ariaLabel}
        tabIndex={-1}
        hidden={!isOpen}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            stepDown();
          }
          // Modal: keep Tab inside the sheet.
          if (modal && e.key === "Tab" && ref.current) {
            const items = [...ref.current.querySelectorAll<HTMLElement>("button, [href], input, textarea, select, [tabindex]:not([tabindex='-1'])")].filter(
              (el) => !el.hasAttribute("disabled") && el.offsetParent !== null,
            );
            const first = items[0];
            const last = items[items.length - 1];
            if (!first || !last) return;
            if (e.shiftKey && document.activeElement === first) {
              e.preventDefault();
              last.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
              e.preventDefault();
              first.focus();
            }
          }
        }}
        style={{ height }}
        className={cx(
          "absolute inset-x-0 bottom-0 z-40 flex flex-col overflow-hidden rounded-t-dialog bg-surface shadow-overlay outline-none",
          !drag && "motion-safe:transition-[height] motion-safe:duration-(--a-dur-2) motion-safe:ease-(--a-ease-out)",
          className,
        )}
      >
        <div
          className="flex shrink-0 cursor-grab touch-none flex-col select-none active:cursor-grabbing"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => {
            press.current = null;
            setDrag(null);
          }}
        >
          <button
            type="button"
            data-sheet-handle
            aria-label={index < snapPoints.length - 1 ? t("mobile.sheetExpand") : t("mobile.sheetCollapse")}
            onClick={() => onSnapChange(index < snapPoints.length - 1 ? index + 1 : 0)}
            onKeyDown={(e) => {
              if (e.key === "ArrowUp" && index < snapPoints.length - 1) {
                e.preventDefault();
                onSnapChange(index + 1);
              } else if (e.key === "ArrowDown") {
                e.preventDefault();
                stepDown();
              }
            }}
            className="flex h-6 w-full items-center justify-center outline-none focus-visible:[&>span]:bg-focus"
          >
            <span aria-hidden className="h-1 w-10 rounded-pill bg-line-strong" />
          </button>
          <div className="flex min-h-11 items-center gap-2 pr-2 pl-4">
            {title && (
              <h2 id={titleId} className="min-w-0 flex-1 truncate font-display text-ui-lg font-semibold text-ink">
                {title}
              </h2>
            )}
            {!title && <span className="flex-1" />}
            {headerEnd}
            <IconButton label={t("mobile.sheetClose")} icon={<WsIcon name="close" />} variant="quiet" showTooltip={false} onPress={() => onOpenChange(false)} />
          </div>
        </div>
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">{children}</div>
      </section>
    </>
  );
}
