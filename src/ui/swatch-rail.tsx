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
  /** Previews a tintable fabric in a colour: the colour times the thumbnail's luminance, as the 3D engine does. */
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
  /**
   * Lines a name may take under its swatch before it is cut (centred, hyphenated). Default 2. Fabric names
   * are long in ru/uz: 3 fits every library fabric in all three locales; 2 still cuts a few three-word names. The label
   * row always shows the selected name in full.
   */
  nameLines?: 1 | 2 | 3;
  className?: string;
}

const SIZE = { sm: "size-11", md: "size-14" } as const;
// Names take the width of their longest unbreakable word, clamped: md 76–88 px, sm 56–64 px. Capitalised words are
// never auto-hyphenated and Uzbek has no hyphenation dictionary, so a fixed column hard-split "Pomegranat|e" (68 px)
// and "Choʻziluvcha|n" (76 px at 12 px type). Hyphenatable words (en/ru) still wrap with a hyphen at the minimum.
const NAME_W = { sm: "w-min min-w-14 max-w-16", md: "w-min min-w-[76px] max-w-[88px]" } as const;
const ARROW_TOP = { sm: "top-8", md: "top-[38px]" } as const;
const NAME_LINES = {
  1: "truncate",
  2: "line-clamp-2 leading-tight hyphens-auto break-words",
  3: "line-clamp-3 leading-tight hyphens-auto break-words",
} as const;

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
  nameLines = 2,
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

  // A mask only reads alpha: "black" = shown, "transparent" = faded out at an edge that can still scroll.
  const fade = 20;
  const mask: CSSProperties | undefined =
    edges.start || edges.end
      ? {
          maskImage: `linear-gradient(to right, ${edges.start ? "transparent" : "black"}, black ${fade}px, black calc(100% - ${fade}px), ${edges.end ? "transparent" : "black"})`,
        }
      : undefined;

  return (
    <div className={cx("flex w-full min-w-0 flex-col gap-2", className)}>
      {/* The listbox is named by the label alone; the selected name beside it is for sighted users. */}
      <p className={cx("m-0 min-w-0 truncate text-(length:--ui-fs-sm)", labelHidden && "sr-only")}>
        <span id={labelId} className="font-medium text-ink-2">
          {label}
        </span>
        {selected && !labelHidden ? (
          <>
            <span aria-hidden className="text-ink-3"> · </span>
            <span className="text-ink">{selected.name}</span>
            {selected.meta ? <span className="text-ink-3"> · {selected.meta}</span> : null}
          </>
        ) : null}
      </p>
      <div className="relative min-w-0">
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
          "relative -mx-1 flex snap-x snap-proximity gap-1.5 overflow-x-auto overscroll-x-contain scroll-px-1 px-1 py-1.5 outline-hidden",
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
                  "relative isolate block shrink-0 overflow-hidden bg-(color:--ui-tone-2)",
                  SIZE[size],
                  round ? "rounded-pill" : "rounded-(--ui-r-control)",
                  swatchRing,
                  "outline-2 outline-offset-2 outline-transparent transition-[outline-color,scale] duration-(--a-dur-1) ease-atelier-out",
                  "group-data-selected/swatch:outline-solid group-data-selected/swatch:outline-selection",
                  "group-data-pressed/swatch:scale-95",
                )}
                style={
                  item.src && item.tint
                    ? { backgroundColor: item.tint }
                    : item.color
                      ? { backgroundColor: item.color }
                      : undefined
                }
              >
                {item.src ? (
                  // tint: the colour times the thumbnail's luminance, as the 3D engine applies it (see MaterialTile)
                  // eslint-disable-next-line @next/next/no-img-element -- library thumbnails of known small size
                  <img
                    src={item.src}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className={cx("size-full object-cover", item.tint && "mix-blend-multiply grayscale")}
                  />
                ) : null}
              </span>
              {!showNames ? <span className="sr-only">{item.name}</span> : null}
              {showNames ? (
                <span
                  title={item.name}
                  className={cx(
                    "text-center text-(length:--ui-label-fs) text-ink-3 group-data-selected/swatch:text-ink",
                    NAME_W[size],
                    NAME_LINES[nameLines],
                  )}
                >
                  {item.name}
                </span>
              ) : null}
            </ListBoxItem>
          );
        }}
      </ListBox>
        {/* Fine pointers only (touch swipes): previous/next over the faded edges, centred on the swatches. */}
        {edges.start ? (
          // positioned on a wrapper: the Button's own `relative` would win over `absolute` (no class merging)
          <span className={cx("absolute left-0 z-10 -translate-y-1/2 rounded-pill bg-(color:--ui-overlay-bg) shadow-[var(--ui-shadow-float)] pointer-coarse:hidden", ARROW_TOP[size])}>
            <IconButton
              label={t("rail.previous")}
              icon={<Glyph name="chevron-left" />}
              size="xs"
              variant="secondary"
              excludeFromTabOrder
              onPress={() => page(-1)}
            />
          </span>
        ) : null}
        {edges.end ? (
          // positioned on a wrapper: the Button's own `relative` would win over `absolute` (no class merging)
          <span className={cx("absolute right-0 z-10 -translate-y-1/2 rounded-pill bg-(color:--ui-overlay-bg) shadow-[var(--ui-shadow-float)] pointer-coarse:hidden", ARROW_TOP[size])}>
            <IconButton
              label={t("rail.next")}
              icon={<Glyph name="chevron-right" />}
              size="xs"
              variant="secondary"
              excludeFromTabOrder
              onPress={() => page(1)}
            />
          </span>
        ) : null}
      </div>
    </div>
  );
}
