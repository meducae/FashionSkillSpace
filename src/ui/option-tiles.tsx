"use client";
/**
 * OptionTiles: one choice among visual alternatives (necklines, cuffs, pockets…), each drawn as a flat.
 * OWNER: atelier-components. For the anatomy editor and the design builder (FDS, D-023).
 *
 *   <OptionTiles label="Neckline" items={[{ id: "crew", label: "Crew", thumbnail: <Flat … /> },
 *     { id: "hood", label: "Hood", thumbnail: …, isDisabled: true, disabledReason: "Shirts have collars, not hoods" }]}
 *     selectedKey={spec.neckline} onSelectionChange={setNeckline} />
 *
 * - Radio semantics (RAC RadioGroup): one Tab stop, arrow keys move and select, as native radios do. A garment that
 *   regenerates in 3D should debounce on its side; the flat can follow every step.
 * - An unavailable option is disabled (skipped by the arrows, like a native radio) and says why: its reason is
 *   visible text under the tile, always (so touch, mouse and keyboard users all see it), and the radio's
 *   aria-describedby. Its name stays the label alone.
 * - Phones (< 640 px): a horizontal rail with scroll-snap; the selected tile is scrolled into view. Wider: a wrapping
 *   grid. `layout` forces either. Tiles are at least 88 px wide.
 * - Thumbnails follow docs/design/flats.md §6: pass a mini flat whose viewBox is the option's region bbox + 35 % per
 *   side (the tile fits and centres it), context in --a-flat-ghost, the region in toile with a graphite outline.
 *   Garment-type tiles show the whole front silhouette.
 */
import { useTranslations } from "next-intl";
import { Label, Radio, RadioGroup } from "react-aria-components";
import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { cx } from "./cx";
import { focusRing } from "./focus";
import { Glyph } from "./glyphs";

export interface OptionTile {
  id: string;
  label: string;
  /** A small flat (SVG) of the option. Decorative: the label names it. */
  thumbnail: ReactNode;
  isDisabled?: boolean;
  /** Why it can't be chosen here. Shown under the tile and read as the radio's description. */
  disabledReason?: string;
}

export interface OptionTilesProps {
  /** Names the group (visible unless `labelHidden`). */
  label: string;
  labelHidden?: boolean;
  items: OptionTile[];
  selectedKey?: string | null;
  defaultSelectedKey?: string;
  onSelectionChange?: (id: string) => void;
  /** "auto" (default): rail on phones, wrapping grid from 640 px. */
  layout?: "auto" | "grid" | "rail";
  /** Tile width: sm 88 px, md 112 px (default). */
  size?: "sm" | "md";
  isDisabled?: boolean;
  className?: string;
}

const RAIL =
  "-mx-1 flex items-start snap-x snap-proximity gap-2 overflow-x-auto overscroll-x-contain scroll-px-1 px-1 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";
const GRID = "grid grid-cols-[repeat(auto-fill,minmax(var(--ui-option-w),1fr))] items-start gap-2";

const LIST = {
  grid: GRID,
  rail: RAIL,
  auto: `${RAIL} sm:mx-0 sm:grid sm:grid-cols-[repeat(auto-fill,minmax(var(--ui-option-w),1fr))] sm:items-start sm:overflow-visible sm:p-0`,
} as const;

const ITEM_W = {
  grid: "",
  rail: "w-(--ui-option-w) shrink-0 snap-start",
  auto: "w-(--ui-option-w) shrink-0 snap-start sm:w-auto",
} as const;

const OPTION_W = { sm: "[--ui-option-w:88px]", md: "[--ui-option-w:112px]" } as const;

export function OptionTiles({
  label,
  labelHidden = false,
  items,
  selectedKey,
  defaultSelectedKey,
  onSelectionChange,
  layout = "auto",
  size = "md",
  isDisabled = false,
  className,
}: OptionTilesProps) {
  const t = useTranslations("ui.options");
  const baseId = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const [own, setOwn] = useState<string | null>(defaultSelectedKey ?? null);
  const current = selectedKey !== undefined ? selectedKey : own;

  // Rail: keep the selected tile in view (instantly on mount, smoothly after), horizontally only.
  const firstRun = useRef(true);
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list || current == null || list.scrollWidth <= list.clientWidth) {
      firstRun.current = false;
      return;
    }
    const tile = list.querySelector<HTMLElement>(`[data-option="${CSS.escape(current)}"]`);
    if (tile) {
      const left = tile.offsetLeft - list.offsetLeft;
      const visible = left >= list.scrollLeft && left + tile.offsetWidth <= list.scrollLeft + list.clientWidth;
      if (!visible) {
        list.scrollTo({ left: Math.max(0, left - 8), behavior: firstRun.current ? "instant" : "smooth" });
      }
    }
    firstRun.current = false;
  }, [current]);

  return (
    <RadioGroup
      aria-label={labelHidden ? label : undefined}
      value={current}
      onChange={(id) => {
        if (selectedKey === undefined) setOwn(id);
        onSelectionChange?.(id);
      }}
      orientation="horizontal"
      isDisabled={isDisabled}
      className={cx("flex w-full min-w-0 flex-col gap-2", OPTION_W[size], className)}
    >
      {!labelHidden ? <Label className="text-(length:--ui-fs-sm) font-medium text-ink-2">{label}</Label> : null}
      <div ref={listRef} className={cx("relative min-w-0", LIST[layout])}>
        {items.map((item) => {
          const reasonId = `${baseId}-${item.id}-reason`;
          return (
            <Radio
              key={item.id}
              value={item.id}
              data-option={item.id}
              aria-label={item.label}
              aria-describedby={item.isDisabled ? reasonId : undefined}
              isDisabled={item.isDisabled}
              className={cx(
                "group/option relative flex cursor-default flex-col items-stretch gap-1.5 rounded-(--ui-r-media) p-1",
                "data-disabled:cursor-not-allowed",
                ITEM_W[layout],
                focusRing,
              )}
            >
              {/* flats.md §6: a surface-2 ground, media corners; the flat (cropped by its own viewBox) fills it */}
              <span
                className={cx(
                  "relative flex aspect-square items-center justify-center overflow-hidden rounded-(--ui-r-media) bg-surface-2 text-ink",
                  "outline-2 outline-offset-2 outline-transparent transition-[outline-color,box-shadow,opacity] duration-(--a-dur-1) ease-atelier-out",
                  "group-data-hovered/option:shadow-[inset_0_0_0_1px_var(--ui-tone-3)]",
                  "group-data-selected/option:outline-solid group-data-selected/option:outline-selection",
                  "group-data-disabled/option:opacity-40 [&>svg]:size-full",
                )}
              >
                {item.thumbnail}
                <span
                  aria-hidden
                  className="absolute top-1.5 right-1.5 flex size-5 scale-75 items-center justify-center rounded-pill bg-selection text-ink-inverse opacity-0 transition-[opacity,scale] duration-(--a-dur-1) ease-atelier-out group-data-selected/option:scale-100 group-data-selected/option:opacity-100"
                >
                  <Glyph name="check" size={12} />
                </span>
              </span>
              <span
                aria-hidden
                className={cx(
                  "line-clamp-2 px-0.5 text-center text-ui-sm leading-tight text-balance hyphens-none",
                  "text-ink-2 group-data-selected/option:font-medium group-data-selected/option:text-ink group-data-disabled/option:text-ink-3",
                )}
              >
                {item.label}
              </span>
              {item.isDisabled ? (
                <span id={reasonId} className="line-clamp-3 px-0.5 text-center text-(length:--ui-label-fs) leading-tight text-balance text-ink-3">
                  {item.disabledReason ?? t("unavailable")}
                </span>
              ) : null}
            </Radio>
          );
        })}
      </div>
    </RadioGroup>
  );
}
