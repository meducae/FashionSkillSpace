/**
 * MaterialTile — choose materials visually: a thumbnail (texture render, swatch photo, or a flat colour) + the
 * material's name + optional meta (composition, weight). Server-compatible presentational content.
 *
 * Put it inside a GridListItem with indicator="content": the list provides selection, keyboard (2D arrows) and
 * screen-reader semantics; the tile draws the selected state on its thumbnail (chalk-blue ring + check).
 *
 *   <GridList aria-label="Fabrics" layout="grid" columns={96} selectionMode="single" items={fabrics}>
 *     {(f) => (
 *       <GridListItem id={f.id} textValue={f.name} indicator="content">
 *         <MaterialTile name={f.name} meta="100% linen · 210 g/m²" src={f.thumbnailUrl} color={f.baseColor} />
 *       </GridListItem>
 *     )}
 *   </GridList>
 */
import type { ReactNode } from "react";
import { cx } from "./cx";
import { Glyph } from "./glyphs";
import { swatchRing } from "./swatch";

export interface MaterialTileProps {
  name: string;
  /** Short functional detail: composition, weight, finish. */
  meta?: ReactNode;
  /** Thumbnail image (a texture render or swatch photo). */
  src?: string | null;
  /** Flat colour when there is no image (or behind a transparent PNG). */
  color?: string | null;
  /**
   * Preview a tintable fabric in a colour (e.g. the selected part's current colour): the colour times the thumbnail's
   * luminance (greyscale), like the 3D material's base colour × neutral base map. Use it only for tintable fabrics.
   */
  tint?: string | null;
  /** Small marker over the thumbnail (e.g. the "AI" mark on a suggested material). */
  badge?: ReactNode;
  size?: "sm" | "md";
  className?: string;
}

export function MaterialTile({ name, meta, src, color, tint, badge, size = "md", className }: MaterialTileProps) {
  return (
    <span className={cx("flex min-w-0 flex-col gap-1.5", className)}>
      <span
        className={cx(
          "relative isolate block aspect-square w-full overflow-hidden rounded-(--ui-r-media) bg-(color:--ui-tone-2)",
          swatchRing,
          "transition-shadow duration-(--a-dur-1) ease-atelier-out",
          // Selected (inside GridListItem): a chalk-blue ring with a gap, drawn outside the thumbnail.
          "group-data-selected/tile:shadow-[0_0_0_2px_var(--a-bg),0_0_0_4px_var(--a-selection)]",
        )}
        style={src && tint ? { backgroundColor: tint } : color ? { backgroundColor: color } : undefined}
      >
        {src ? (
          // Tinted the way the 3D engine does it: the colour times the thumbnail's luminance. Demo thumbnails of
          // tintable fabrics are coloured, so multiplying over them as-is would show their hue, not the chosen colour.
          // eslint-disable-next-line @next/next/no-img-element -- library/blob thumbnails of known small size
          <img
            src={src}
            alt=""
            loading="lazy"
            decoding="async"
            className={cx(
              "size-full object-cover transition-[scale] duration-(--a-dur-3) ease-atelier-out group-data-hovered/tile:scale-[1.04]",
              tint && "mix-blend-multiply grayscale",
            )}
          />
        ) : null}
        {!src && !color ? (
          <span className="flex size-full items-center justify-center text-ink-3">
            <Glyph name="fabric" size={size === "sm" ? 16 : 20} />
          </span>
        ) : null}
        {badge ? <span className="absolute top-1.5 left-1.5">{badge}</span> : null}
        <span
          aria-hidden
          className="absolute top-1.5 right-1.5 flex size-5 scale-75 items-center justify-center rounded-pill bg-selection text-ink-inverse opacity-0 transition-[opacity,scale] duration-(--a-dur-1) ease-atelier-out group-data-selected/tile:scale-100 group-data-selected/tile:opacity-100"
        >
          <Glyph name="check" size={12} />
        </span>
      </span>
      <span className="flex min-w-0 flex-col gap-0.5 px-0.5">
        <span className={cx("truncate font-medium text-ink", size === "sm" ? "text-(length:--ui-label-fs)" : "text-(length:--ui-fs-sm)")}>
          {name}
        </span>
        {meta ? <span className="truncate text-(length:--ui-label-fs) text-ink-3">{meta}</span> : null}
      </span>
    </span>
  );
}
