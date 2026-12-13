import { cx } from "@/features/shell/editorial";

/**
 * A house's palette as content: swatches with their hex values. The colours are the house's data (like a photograph),
 * not interface colours, so they are applied inline.
 */
export function PaletteStrip({
  palette,
  names,
  size = "md",
  showHex = true,
  className,
}: {
  palette: string[];
  /** The house's own names for its colours, by index (BrandIdentity.paletteNames). */
  names?: readonly (string | null | undefined)[];
  size?: "sm" | "md" | "band";
  showHex?: boolean;
  className?: string;
}) {
  if (palette.length === 0) return null;
  if (size === "band") {
    return (
      <div aria-hidden="true" className={cx("flex h-2 w-full", className)}>
        {palette.map((hex, i) => (
          <span key={`${hex}-${i}`} className="h-full flex-1" style={{ backgroundColor: hex }} />
        ))}
      </div>
    );
  }
  return (
    <ul className={cx("flex flex-wrap gap-3", className)}>
      {palette.map((hex, i) => (
        <li key={`${hex}-${i}`} className="flex flex-col gap-1.5">
          <span
            className={cx("block rounded-control border border-line", size === "sm" ? "h-6 w-10" : "h-14 w-20")}
            style={{ backgroundColor: hex }}
          />
          {names?.[i]?.trim() ? <span className="max-w-20 text-ui-sm text-ink">{names[i]!.trim()}</span> : null}
          {showHex ? <span className="font-mono text-ui-xs text-ink-2 uppercase">{hex}</span> : null}
        </li>
      ))}
    </ul>
  );
}
