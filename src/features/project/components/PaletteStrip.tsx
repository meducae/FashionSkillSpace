/** A piece's dominant colours as a proportional strip — read like a fabric card. Server-safe (no hooks). */
import { cx } from "@/ui/cx";
import type { PaletteSwatch } from "../logic/palette";

export function PaletteStrip({
  palette,
  label,
  className,
  height = 8,
}: {
  palette: PaletteSwatch[];
  label: string;
  className?: string;
  height?: number;
}) {
  if (palette.length === 0) return null;
  return (
    <div role="img" aria-label={label} className={cx("flex w-full overflow-hidden rounded-mark", className)} style={{ height }}>
      {palette.map((s) => (
        <span key={s.hex} title={`${s.hex} · ${s.parts.join(", ")}`} style={{ backgroundColor: s.hex, flexGrow: s.share, flexBasis: 0 }} />
      ))}
    </div>
  );
}

/** Large palette block used as a piece "cover" when no rendered preview exists yet. */
export function PaletteBlock({ palette, className }: { palette: PaletteSwatch[]; className?: string }) {
  if (palette.length === 0) return <div aria-hidden className={cx("bg-surface-2", className)} />;
  return (
    <div aria-hidden className={cx("flex", className)}>
      {palette.map((s) => (
        <span key={s.hex} style={{ backgroundColor: s.hex, flexGrow: s.share, flexBasis: 0 }} />
      ))}
    </div>
  );
}
