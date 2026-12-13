"use client";
/**
 * SwatchRail: one horizontal row of colours or fabrics to choose from, for phones and narrow panels.
 * OWNER: atelier-components.
 *
 *   <SwatchRail label="Fabric" items={fabrics.map((f) => ({ id: f.id, name: f.name, src: f.thumb, tint }))}
 *     selectedKey={fabricId} onSelectionChange={setFabricId} />
 *
 * A RAC ListBox in horizontal orientation: one Tab stop, Arrow keys move AND select (live preview), typeahead by
 * name, Home/End. Swatches are 44 px (sm) or 56 px (md) touch targets. The selected swatch scrolls into view on mount
 * and whenever the selection changes from outside. Edge fades show there is more; fine pointers also get
 * previous/next buttons (touch scrolls natively). The label row reads "Fabric · Washed linen".
 */
import { useTranslations } from "next-intl";
import { ListBox, ListBoxItem, type Key, type Selection } from "react-aria-components";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { cx } from "./cx";
import { focusRing } from "./focus";
import { Glyph } from "./glyphs";
import { IconButton } from "./icon-button";
import { swatchRing } from "./swatch";

export interface SwatchItem {
  id: string;
  name: string;
  /** Solid colour (#hex), or the fabric's base colour under its thumbnail. */
  color?: string | null;
  /** Fabric thumbnail. */
  src?: string | null;
  /** Multiplied over the thumbnail to preview a tintable fabric in a colour. */
  tint?: string | null;
  /** Shown beside the name in the label row when selected (e.g. "Linen · 210 g/m²"). */
  meta?: string;
  isDisabled?: boolean;
}

export interface SwatchRailProps {
  /** Visible label (and the listbox's accessible name). */
  label: string;
  labelHidden?: boolean;
  items: SwatchItem[];
  selectedKey?: string | null;
  defaultSelectedKey?: string;
  onSelectionChange?: (id: string) => void;
  /** sm = 44 px, md = 56 px (default). */
  size?: "sm" | "md";
  /** Default: circle for colours, square for thumbnails. */
  shape?: "circle" | "square";
  /** Names under the swatches. */
  showNames?: boolean;
  className?: string;
}

const SIZE = { sm: "size-11", md: "size-14" } as const;
const NAME_W = { sm: "w-14", md: "w-[68px]" } as const;

function firstKey(selection: Selection): string | null {
  if (selection === "all") return null;
  const [k] = selection as Set<Key>;
  return k == null ? null : String(k);
}

export function SwatchRail({
  label,
  labelHidden = false,
  items,
  selectedKey,
  defaultSelectedKey,
  onSelectionChange,
  size = "md",
  shape,
  showNames = false,
  className,
}: SwatchRailProps) {
  const t = useTranslations("ui");
  const labelId = useId();
  const railRef = useRef<HTMLDivElement>(null);
  const [own, setOwn] = useState<string | null>(defaultSelectedKey ?? null);
  const current = selectedKey !== undefined ? selectedKey : own;
  const selected = items.find((i) => i.id === current);
  const [edges, setEdges] = useState({ start: false, end: false });

  const readEdges = useCallback(() => {
    const el = railRef.current;
    if (!el) return;
    const start = el.scrollLeft > 2;
    const end = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
    setEdges((prev) => (prev.start === start && prev.end === end ? prev : { start, end }));
  }, []);

  useEffect(() => {
    const el = railRef.current;
    if (!el) return;
    readEdges();
    const ro = new ResizeObserver(readEdges);
    ro.observe(el);
    el.addEventListener("scroll", readEdges, { passive: true });
    return () => {
      ro.disconnect();
      el.removeEventListener("scroll", readEdges);
    };
  }, [readEdges, items.length]);

  // Keep the selected swatch in view: instantly on mount, smoothly when the selection changes from outside.
  // Horizontal only, so the page never jumps vertically.
  const firstRun = useRef(true);
  useLayoutEffect(() => {
    const rail = railRef.current;
    if (!rail || current == null) return;
    const item = Array.from(rail.querySelectorAll<HTMLElement>("[data-key]")).find((el) => el.dataset.key === current);
    if (!item) return;
    const left = item.offsetLeft - rail.offsetLeft;
    const visible = left >= rail.scrollLeft && left + item.offsetWidth <= rail.scrollLeft + rail.clientWidth;
    if (!visible) {
      rail.scrollTo({
        left: Math.max(0, left - (rail.clientWidth - item.offsetWidth) / 2),
        behavior: firstRun.current ? "instant" : "smooth",
      });
    }
    firstRun.current = false;
  }, [current]);

  const page = (dir: 1 | -1) => {
    const rail = railRef.current;
    if (rail) rail.scrollBy({ left: dir * rail.clientWidth * 0.8, behavior: "smooth" });
  };

  const fade = 20;
  const mask: CSSProperties | undefined =
    edges.start || edges.end
      ? {
          maskImage: `linear-gradient(to right, ${edges.start ? "transparent" : "#000"}, #000 ${fade}px, #000 calc(100% - ${fade}px), ${edges.end ? "transparent" : "#000"})`,
        }
      : undefined;

  return (
    <div className={cx("flex min-w-0 flex-col gap-2", className)}>
      {!labelHidden || edges.start || edges.end ? (
        <div className="flex min-h-6 items-center gap-2">
          <p id={labelId} className={cx("m-0 min-w-0 flex-1 truncate text-(length:--ui-fs-sm)", labelHidden && "sr-only")}>
            <span className="font-medium text-ink-2">{label}</span>
            {selected ? (
              <>
                <span aria-hidden className="text-ink-3"> · </span>
                <span className="text-ink">{selected.name}</span>
                {selected.meta ? <span className="text-ink-3"> · {selected.meta}</span> : null}
              </>
            ) : null}
          </p>
          <span className="flex shrink-0 gap-1 pointer-coarse:hidden">
            {edges.start || edges.end ? (
              <>
                <IconButton
                  label={t("rail.previous")}
                  icon={<Glyph name="chevron-left" />}
                  size="sm"
                  isDisabled={!edges.start}
                  onPress={() => page(-1)}
                />
                <IconButton
                  label={t("rail.next")}
                  icon={<Glyph name="chevron-right" />}
                  size="sm"
                  isDisabled={!edges.end}
                  onPress={() => page(1)}
                />
              </>
            ) : null}
          </span>
        </div>
      ) : (
        <span id={labelId} className="sr-only">
          {label}
        </span>
      )}
      <ListBox
        ref={railRef}
        aria-labelledby={labelId}
        items={items}
        orientation="horizontal"
        layout="stack"
        selectionMode="single"
        selectionBehavior="replace"
        disallowEmptySelection
        selectedKeys={current != null ? [current] : []}
        onSelectionChange={(keys) => {
          const k = firstKey(keys);
          if (k == null) return;
          if (selectedKey === undefined) setOwn(k);
          onSelectionChange?.(k);
        }}
        style={mask}
        className={cx(
          "-mx-1 flex snap-x snap-proximity gap-1.5 overflow-x-auto overscroll-x-contain scroll-px-1 px-1 py-1.5 outline-hidden",
          "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        )}
      >
        {(item) => {
          const round = (shape ?? (item.src ? "square" : "circle")) === "circle";
          return (
            <ListBoxItem
              id={item.id}
              textValue={item.name}
              isDisabled={item.isDisabled}
              className={cx(
                "group/swatch flex shrink-0 snap-start flex-col items-center gap-1.5 rounded-(--ui-r-control) p-1",
                "cursor-default data-disabled:opacity-40",
                focusRing,
              )}
            >
              <span
                className={cx(
                  "relative block shrink-0 overflow-hidden bg-(color:--ui-tone-2)",
                  SIZE[size],
                  round ? "rounded-pill" : "rounded-(--ui-r-control)",
                  swatchRing,
                  "outline-2 outline-offset-2 outline-transparent transition-[outline-color,scale] duration-(--a-dur-1) ease-atelier-out",
                  "group-data-selected/swatch:outline-solid group-data-selected/swatch:outline-selection",
                  "group-data-pressed/swatch:scale-95",
                )}
                style={item.color ? { backgroundColor: item.color } : undefined}
              >
                {item.src ? (
                  // eslint-disable-next-line @next/next/no-img-element -- library thumbnails of known small size
                  <img src={item.src} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
                ) : null}
                {item.src && item.tint ? (
                  <span aria-hidden className="absolute inset-0 mix-blend-multiply" style={{ backgroundColor: item.tint }} />
                ) : null}
              </span>
              {showNames ? (
                <span
                  className={cx(
                    "truncate text-center text-(length:--ui-label-fs) text-ink-3 group-data-selected/swatch:text-ink",
                    NAME_W[size],
                  )}
                >
                  {item.name}
                </span>
              ) : null}
            </ListBoxItem>
          );
        }}
      </ListBox>
    </div>
  );
}
