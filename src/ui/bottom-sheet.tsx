"use client";
/**
 * BottomSheet: a panel that rises from the bottom edge, for phones and small tablets. OWNER: atelier-components.
 *
 *   <BottomSheet title="Colour" snapPoints={[0.38, 0.88]} modalFromSnap={1} portal={false}
 *     isOpen={open} onOpenChange={setOpen} snap={snap} onSnapChange={setSnap} onHeightChange={setCovered}>…</BottomSheet>
 *
 * - Snap points: 0–1 = fraction of the container, >1 = px, "content" = natural height (the default, one snap).
 *   Every snap is clamped above the on-screen keyboard (visualViewport).
 * - Drag on the handle or header only; the body scrolls inside itself (overscroll-behavior: contain), so the sheet
 *   never fights the page, the 3D canvas or the body's own scrolling. The handle is a button: tap or Arrow Up/Down.
 * - Modal (scrim, Tab kept inside, aria-modal) at snap >= `modalFromSnap`; below that it is non-modal and whatever
 *   is above it stays interactive. `modal={false}`: never modal.
 * - Escape and the scrim dismiss the modal layer: down to the highest non-modal snap, else close (if dismissable).
 * - `portal` (default): fixed over the viewport. `portal={false}`: absolute inside the nearest positioned ancestor.
 * - Reports the height it covers (sheet + gap + keyboard) through `onHeightChange` and `--ui-sheet-h` on its
 *   container (`:root` when portalled); 0 when closed.
 * - Works inside a RAC <DialogTrigger> like Modal does. Focus moves in on open and returns on close.
 */
import { useTranslations } from "next-intl";
import { Dialog as RACDialog, Heading, OverlayTriggerStateContext } from "react-aria-components";
import {
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { cx } from "./cx";
import { nativeFocusRing } from "./focus";
import { Glyph } from "./glyphs";
import { IconButton } from "./icon-button";
import { dragHeight, pickSnap, releaseVelocity, resolveSnaps, sheetGeometry, type SnapPoint } from "./sheet-math";
import { useSurface, useSurfaceAttributes } from "./surface";

export type { SnapPoint } from "./sheet-math";

/** Floating inset from the container's sides and bottom. */
const GAP = 8;
/** Space always left above the sheet at its tallest, so the page behind stays legible as "behind". */
const TOP_GAP = 12;
const DEFAULT_POINTS: SnapPoint[] = ["content"];
const INTERACTIVE = "button, a[href], input, textarea, select, [role='button'], [role='link'], [contenteditable='true']";
const TABBABLE =
  "a[href], button:not([disabled]), input:not([disabled]):not([type='hidden']), select:not([disabled]), " +
  "textarea:not([disabled]), [tabindex]:not([tabindex='-1']), [contenteditable='true']";

export interface BottomSheetRenderProps {
  close: () => void;
  snap: number;
  setSnap: (index: number) => void;
}

export interface BottomSheetProps {
  isOpen?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (isOpen: boolean) => void;
  /** Ascending. Default `["content"]`. */
  snapPoints?: SnapPoint[];
  /** Index into `snapPoints` (controlled). */
  snap?: number;
  /** Index the sheet opens at (uncontrolled). Default 0. */
  defaultSnap?: number;
  onSnapChange?: (index: number) => void;
  /** Default true. `false`: never modal. */
  modal?: boolean;
  /** Modal only from this snap index up. Default 0 (modal at every snap). */
  modalFromSnap?: number;
  /** Drag-down, Escape and the scrim may close it. Default true. */
  isDismissable?: boolean;
  /** Default true: fixed over the viewport. false: absolute in the nearest positioned ancestor. */
  portal?: boolean;
  /** Pad the bottom for the home indicator. Default true; turn off when the container already ends above it. */
  safeArea?: boolean;
  /** Height the sheet covers from the container's bottom edge, once settled; 0 when closed. */
  onHeightChange?: (px: number) => void;
  title?: ReactNode;
  description?: ReactNode;
  /** Actions beside the title (before the close button). */
  headerEnd?: ReactNode;
  /** A sticky action row under the scrolling body. */
  footer?: ReactNode;
  hideClose?: boolean;
  /** Required when there is no `title`. */
  "aria-label"?: string;
  className?: string;
  children?: ReactNode | ((opts: BottomSheetRenderProps) => ReactNode);
}

type Phase = "closed" | "enter" | "open" | "exit";

interface Geometry {
  container: number;
  available: number;
  inset: number;
  content: number;
}

const noopSubscribe = () => () => {};
const isClient = () => true;
const isServer = () => false;

let safeTopCache: number | null = null;
function safeAreaTop(): number {
  if (safeTopCache !== null) return safeTopCache;
  const probe = document.createElement("div");
  probe.style.cssText = "position:fixed;top:0;height:env(safe-area-inset-top,0px);visibility:hidden;pointer-events:none";
  document.body.appendChild(probe);
  safeTopCache = probe.offsetHeight;
  probe.remove();
  return safeTopCache;
}

function tabbables(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(TABBABLE)).filter((el) => el.getClientRects().length > 0);
}

export function BottomSheet({
  isOpen: isOpenProp,
  defaultOpen,
  onOpenChange,
  snapPoints = DEFAULT_POINTS,
  snap: snapProp,
  defaultSnap = 0,
  onSnapChange,
  modal = true,
  modalFromSnap = 0,
  isDismissable = true,
  portal = true,
  safeArea = true,
  onHeightChange,
  title,
  description,
  headerEnd,
  footer,
  hideClose = false,
  "aria-label": ariaLabel,
  className,
  children,
}: BottomSheetProps) {
  const t = useTranslations("ui");
  const { density } = useSurface();
  const surface = useSurfaceAttributes();
  const trigger = useContext(OverlayTriggerStateContext);

  // ── open state: prop › DialogTrigger › own ─────────────────────────────────────────────────────────────────────
  const [ownOpen, setOwnOpen] = useState(defaultOpen ?? false);
  const open = isOpenProp ?? trigger?.isOpen ?? ownOpen;
  const setOpen = useCallback(
    (next: boolean) => {
      if (isOpenProp === undefined) {
        if (trigger) trigger.setOpen(next);
        else setOwnOpen(next);
      }
      onOpenChange?.(next);
    },
    [isOpenProp, trigger, onOpenChange],
  );
  const close = useCallback(() => setOpen(false), [setOpen]);

  // ── snap state ─────────────────────────────────────────────────────────────────────────────────────────────────
  const count = Math.max(1, snapPoints.length);
  const clampIndex = useCallback((i: number) => Math.min(Math.max(0, Math.round(i)), count - 1), [count]);
  const [ownSnap, setOwnSnap] = useState(() => clampIndex(defaultSnap));
  const snapIndex = clampIndex(snapProp ?? ownSnap);
  const setSnap = useCallback(
    (i: number) => {
      const next = clampIndex(i);
      if (snapProp === undefined) setOwnSnap(next);
      onSnapChange?.(next);
    },
    [clampIndex, snapProp, onSnapChange],
  );

  // ── presence: stay mounted while sliding out ──────────────────────────────────────────────────────────────────
  const [phase, setPhase] = useState<Phase>(open ? "enter" : "closed");
  if (open && (phase === "closed" || phase === "exit")) {
    setPhase(phase === "exit" ? "open" : "enter");
    if (phase === "closed" && snapProp === undefined) setOwnSnap(clampIndex(defaultSnap));
  }
  if (!open && (phase === "enter" || phase === "open")) setPhase("exit");
  const present = phase !== "closed";

  // false on the server and during hydration, true after: portals need document.body
  const mounted = useSyncExternalStore(noopSubscribe, isClient, isServer);

  // ── geometry ──────────────────────────────────────────────────────────────────────────────────────────────────
  const panelRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const footerRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLElement | null>(null);
  const [geo, setGeo] = useState<Geometry | null>(null);

  const measure = useCallback(() => {
    const panel = panelRef.current;
    if (!panel) return;
    let container: { top: number; bottom: number; height: number } | undefined;
    if (portal) {
      hostRef.current = document.documentElement;
    } else {
      const host = (panel.offsetParent as HTMLElement | null) ?? document.documentElement;
      hostRef.current = host;
      const r = host.getBoundingClientRect();
      container = { top: r.top, bottom: r.bottom, height: r.height };
    }
    const vv = window.visualViewport;
    const next: Geometry = {
      ...sheetGeometry({
        portal,
        layoutHeight: window.innerHeight,
        visual: vv ? { offsetTop: vv.offsetTop, height: vv.height, scale: vv.scale } : null,
        container,
        safeTop: portal ? safeAreaTop() : 0,
        topGap: TOP_GAP,
        gap: GAP,
      }),
      content:
        (headerRef.current?.offsetHeight ?? 0) +
        (contentRef.current?.offsetHeight ?? 0) +
        (footerRef.current?.offsetHeight ?? 0),
    };
    setGeo((prev) =>
      prev &&
      prev.container === next.container &&
      prev.available === next.available &&
      prev.inset === next.inset &&
      prev.content === next.content
        ? prev
        : next,
    );
  }, [portal]);

  useLayoutEffect(() => {
    if (!present || !mounted) return;
    measure();
  }, [present, mounted, measure]);

  useEffect(() => {
    if (!present || !mounted) return;
    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    const onResize = () => {
      safeTopCache = null;
      schedule();
    };
    const ro = new ResizeObserver(schedule);
    for (const el of [headerRef.current, contentRef.current, footerRef.current, portal ? null : hostRef.current]) {
      if (el) ro.observe(el);
    }
    const vv = window.visualViewport;
    vv?.addEventListener("resize", schedule);
    vv?.addEventListener("scroll", schedule);
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      vv?.removeEventListener("resize", schedule);
      vv?.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", onResize);
    };
  }, [present, mounted, portal, measure]);

  const snaps = useMemo(
    () => (geo ? resolveSnaps(snapPoints, geo.container, geo.available, geo.content) : []),
    [geo, snapPoints],
  );
  const target = snaps[snapIndex] ?? 0;
  const isModalNow = modal && snapIndex >= modalFromSnap && (phase === "enter" || phase === "open");

  // enter → open once measured and painted off-screen
  useEffect(() => {
    if (phase !== "enter" || !geo) return;
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => setPhase((p) => (p === "enter" ? "open" : p)));
    });
    return () => {
      cancelAnimationFrame(outer);
      cancelAnimationFrame(inner);
    };
  }, [phase, geo]);

  // exit → unmount after the slide (with a timeout in case transitionend never fires)
  useEffect(() => {
    if (phase !== "exit") return;
    const panel = panelRef.current;
    const done = () => setPhase((p) => (p === "exit" ? "closed" : p));
    const onEnd = (e: TransitionEvent) => {
      if (e.target === panel && e.propertyName === "translate") done();
    };
    panel?.addEventListener("transitionend", onEnd);
    const timer = window.setTimeout(done, 480);
    return () => {
      panel?.removeEventListener("transitionend", onEnd);
      window.clearTimeout(timer);
    };
  }, [phase]);

  // ── focus: remember the opener, give focus back on close ───────────────────────────────────────────────────────
  const restoreRef = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (phase === "enter") restoreRef.current = document.activeElement as HTMLElement | null;
  }, [phase]);
  useEffect(() => {
    if (phase !== "exit") return;
    const active = document.activeElement;
    const panel = panelRef.current;
    if (panel && (panel.contains(active) || active === document.body)) {
      const back = restoreRef.current;
      if (back?.isConnected) back.focus({ preventScroll: true });
    }
  }, [phase]);

  // ── page scroll lock while a portalled sheet is modal ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (!portal || !isModalNow) return;
    const html = document.documentElement;
    const previous = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = previous;
    };
  }, [portal, isModalNow]);

  // ── covered height → callback + CSS variable ──────────────────────────────────────────────────────────────────
  const covered = (phase === "enter" || phase === "open") && geo ? target + GAP + geo.inset : 0;
  const onHeightChangeRef = useRef(onHeightChange);
  useEffect(() => {
    onHeightChangeRef.current = onHeightChange;
  });
  const writeCovered = useCallback((px: number) => {
    hostRef.current?.style.setProperty("--ui-sheet-h", `${Math.round(px)}px`);
  }, []);
  useEffect(() => {
    if (!mounted) return;
    writeCovered(covered);
    onHeightChangeRef.current?.(covered);
  }, [covered, mounted, writeCovered]);

  // ── dismissing the modal layer (Escape, scrim) ────────────────────────────────────────────────────────────────
  const dismissLayer = useCallback(() => {
    if (modal && modalFromSnap > 0 && snapIndex >= modalFromSnap) setSnap(modalFromSnap - 1);
    else if (isDismissable) close();
    else if (snapIndex > 0) setSnap(0);
  }, [modal, modalFromSnap, snapIndex, isDismissable, close, setSnap]);

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const panel = panelRef.current;
    if (!panel || !panel.contains(e.target as Node)) return; // keys from portalled children (popovers) are theirs
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      dismissLayer();
      return;
    }
    if (e.key === "Tab" && isModalNow) {
      const list = tabbables(panel);
      if (list.length === 0) {
        e.preventDefault();
        return;
      }
      const first = list[0];
      const last = list[list.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || !panel.contains(active))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };

  // ── dragging (handle + header only) ───────────────────────────────────────────────────────────────────────────
  const drag = useRef<{
    id: number;
    startY: number;
    startH: number;
    moved: boolean;
    samples: { t: number; y: number }[];
  } | null>(null);
  const suppressClick = useRef(false);
  const [settleTick, setSettleTick] = useState(0);

  const visualHeight = (panel: HTMLElement) => {
    const h = panel.getBoundingClientRect().height;
    const shift = Number.parseFloat(panel.style.translate.split(" ")[1] ?? "0") || 0;
    return h - shift;
  };

  const settleTo = (panel: HTMLElement, index: number) => {
    delete panel.dataset.dragging;
    panel.style.height = `${snaps[index]}px`;
    panel.style.translate = "0 0";
    writeCovered(snaps[index] + GAP + (geo?.inset ?? 0));
    setSettleTick((n) => n + 1);
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const hit = (e.target as HTMLElement).closest(INTERACTIVE);
    if (hit && !hit.hasAttribute("data-sheet-handle")) return;
    const panel = panelRef.current;
    if (!panel || snaps.length === 0 || phase !== "open") return;
    drag.current = {
      id: e.pointerId,
      startY: e.clientY,
      startH: visualHeight(panel),
      moved: false,
      samples: [{ t: e.timeStamp, y: e.clientY }],
    };
    suppressClick.current = false;
    // Touch pointers are captured implicitly; a mouse is not, and would leave the 24 px handle on its first move.
    // Capture on the pressed element itself (not the header) so a plain click still reaches the handle button.
    const target = e.target as Element;
    if (!target.hasPointerCapture(e.pointerId)) target.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const panel = panelRef.current;
    if (!d || d.id !== e.pointerId || !panel || !geo) return;
    const dy = d.startY - e.clientY;
    if (!d.moved) {
      if (Math.abs(dy) < 6) return;
      d.moved = true;
      panel.dataset.dragging = "";
    }
    d.samples.push({ t: e.timeStamp, y: e.clientY });
    if (d.samples.length > 16) d.samples.shift();
    const h = dragHeight(d.startH + dy, snaps, geo.available, isDismissable);
    const lowest = Math.min(...snaps);
    if (h >= lowest) {
      panel.style.height = `${h}px`;
      panel.style.translate = "0 0";
    } else {
      panel.style.height = `${lowest}px`;
      panel.style.translate = `0 ${lowest - h}px`;
    }
    writeCovered(Math.max(0, h) + GAP + geo.inset);
  };

  const endDrag = (e: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const d = drag.current;
    const panel = panelRef.current;
    drag.current = null;
    if (!d || d.id !== e.pointerId || !d.moved || !panel) return;
    suppressClick.current = true;
    if (cancelled) {
      settleTo(panel, snapIndex);
      return;
    }
    const index = pickSnap(visualHeight(panel), releaseVelocity(d.samples), snaps, isDismissable);
    if (index === -1) {
      delete panel.dataset.dragging;
      close();
      return;
    }
    settleTo(panel, index);
    if (index !== snapIndex) setSnap(index);
  };

  // ── geometry styles are written here (and by the drag handlers), never through React's style prop, so a drag
  //    can't leave the DOM out of step with React (e.g. a controlled `snap` that refuses the change) ────────────────
  const inset = geo?.inset ?? 0;
  const offscreen = phase === "enter" || phase === "exit";
  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel || drag.current?.moved) return;
    panel.style.bottom = `${GAP + inset}px`;
    panel.style.translate = offscreen ? `0 calc(100% + ${GAP + inset + 24}px)` : "0 0";
    if (geo && phase !== "exit") {
      panel.style.height = `${target}px`;
      panel.style.maxHeight = `${geo.available}px`;
    }
  }, [phase, offscreen, target, geo, inset, settleTick, mounted]);

  // aria-modal only while modal (RAC's Dialog does not forward it)
  useEffect(() => {
    const dialog = panelRef.current?.querySelector('[role="dialog"]');
    if (!dialog) return;
    if (isModalNow) dialog.setAttribute("aria-modal", "true");
    else dialog.removeAttribute("aria-modal");
  }, [isModalNow, phase, mounted]);

  // ── render ─────────────────────────────────────────────────────────────────────────────────────────────────────
  if (!mounted || !present) return null;

  const multi = snaps.length > 1;
  const atTop = snapIndex >= count - 1;
  const titleClass =
    density === "workspace"
      ? "font-display text-(length:--ui-fs-lg) leading-snug font-semibold"
      : "font-display text-display-xs font-semibold";
  const bottomPad = safeArea ? "pb-[max(20px,calc(env(safe-area-inset-bottom)-8px))]" : "pb-5";
  const overlayState = {
    isOpen: open,
    setOpen,
    open: () => setOpen(true),
    close,
    toggle: () => setOpen(!open),
    point: null,
    setPoint: () => {},
  };

  const sheet = (
    <div {...surface} className="contents">
      {modal ? (
        <div
          aria-hidden
          onClick={dismissLayer}
          data-visible={isModalNow || undefined}
          className={cx(
            portal ? "fixed z-50" : "absolute z-30",
            "inset-0 touch-none bg-scrim opacity-0 transition-opacity duration-(--a-dur-3) ease-atelier-out",
            "pointer-events-none data-visible:pointer-events-auto data-visible:opacity-100",
          )}
        />
      ) : null}
      <div
        ref={panelRef}
        onKeyDown={onKeyDown}
        className={cx(
          portal ? "fixed z-50" : "absolute z-30",
          "inset-x-2 mx-auto flex max-w-[640px] flex-col overflow-hidden",
          "rounded-(--ui-r-surface) bg-(color:--ui-overlay-bg) font-text text-ink shadow-overlay ring-1 ring-[color:var(--ui-overlay-ring)]",
          "transition-[height,translate] duration-(--a-dur-3) ease-atelier-out data-dragging:transition-none",
          className,
        )}
      >
        <OverlayTriggerStateContext.Provider value={overlayState}>
          <RACDialog
            aria-label={ariaLabel}
            className="flex h-full min-h-0 flex-col outline-hidden"
          >
            <div
              ref={headerRef}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={(e) => endDrag(e, false)}
              onPointerCancel={(e) => endDrag(e, true)}
              className="shrink-0 cursor-grab touch-none select-none active:cursor-grabbing"
            >
              <div className="flex justify-center pt-1.5">
                {multi ? (
                  <button
                    type="button"
                    data-sheet-handle
                    aria-label={atTop ? t("sheet.collapse") : t("sheet.expand")}
                    onClick={() => {
                      if (suppressClick.current) {
                        suppressClick.current = false;
                        return;
                      }
                      setSnap(atTop ? 0 : snapIndex + 1);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowUp") {
                        e.preventDefault();
                        setSnap(snapIndex + 1);
                      } else if (e.key === "ArrowDown") {
                        e.preventDefault();
                        setSnap(snapIndex - 1);
                      }
                    }}
                    className={cx(
                      "flex h-6 w-16 cursor-grab items-center justify-center rounded-pill",
                      nativeFocusRing,
                    )}
                  >
                    <span className="block h-[5px] w-9 rounded-pill bg-(color:--ui-tone-4)" />
                  </button>
                ) : (
                  <span aria-hidden data-sheet-handle className="flex h-6 w-16 items-center justify-center">
                    <span className="block h-[5px] w-9 rounded-pill bg-(color:--ui-tone-4)" />
                  </span>
                )}
              </div>
              {title || description || headerEnd || !hideClose ? (
                <div className="flex items-start gap-2 pt-0.5 pr-3 pb-2 pl-5">
                  <div className="min-w-0 flex-1 pt-1">
                    {title ? (
                      <Heading slot="title" className={cx("m-0 text-ink", titleClass)}>
                        {title}
                      </Heading>
                    ) : null}
                    {description ? (
                      <p className="m-0 mt-0.5 text-(length:--ui-fs-sm) text-ink-3">{description}</p>
                    ) : null}
                  </div>
                  {headerEnd ? <div className="flex shrink-0 items-center gap-1">{headerEnd}</div> : null}
                  {!hideClose ? (
                    <IconButton
                      label={t("close")}
                      icon={<Glyph name="close" />}
                      size="sm"
                      onPress={close}
                      className="pointer-coarse:size-11"
                    />
                  ) : null}
                </div>
              ) : null}
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              <div ref={contentRef} className={cx("px-5 pt-1 text-(length:--ui-fs-md) text-ink-2", footer ? "pb-3" : bottomPad)}>
                {typeof children === "function" ? children({ close, snap: snapIndex, setSnap }) : children}
              </div>
            </div>
            {footer ? (
              <div ref={footerRef} className={cx("flex shrink-0 items-center justify-end gap-2 px-5 pt-3", bottomPad)}>
                {footer}
              </div>
            ) : null}
          </RACDialog>
        </OverlayTriggerStateContext.Provider>
      </div>
    </div>
  );

  return portal ? createPortal(sheet, document.body) : sheet;
}
