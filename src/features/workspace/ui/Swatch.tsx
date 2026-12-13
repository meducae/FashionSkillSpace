/**
 * Fabric/colour swatch. A tintable fabric's rendered swatch is multiplied by the chosen colour, so the chip shows
 * "this fabric in this colour" the way the viewport will. Unknown values show a neutral hatch, never a fake colour.
 */
import { cx } from "@/ui/cx";

export function Swatch({
  color,
  thumbnail,
  tint = true,
  size = 20,
  label,
  className,
}: {
  color?: string | null;
  thumbnail?: string | null;
  tint?: boolean;
  size?: number;
  label?: string;
  className?: string;
}) {
  const hatch = !color && !thumbnail;
  return (
    <span
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cx("relative inline-block shrink-0 overflow-hidden border border-line-strong", !className?.includes("rounded-") && (size < 28 ? "rounded-mark" : "rounded-media"), className)}
      style={{
        width: size,
        height: size,
        backgroundColor: color ?? undefined,
        backgroundImage: hatch
          ? "repeating-linear-gradient(135deg, var(--a-line-strong) 0 1px, transparent 1px 4px)"
          : undefined,
      }}
    >
      {thumbnail && (
        // eslint-disable-next-line @next/next/no-img-element -- tiny library swatches, already optimised WebP
        <img
          src={thumbnail}
          alt=""
          width={size}
          height={size}
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover"
          style={{ mixBlendMode: color && tint ? "multiply" : undefined }}
        />
      )}
    </span>
  );
}
