/**
 * Person mark: the photo when the person uploaded one, otherwise their initials set in the display face —
 * a monogram, the way a house marks a garment, rather than a generic grey avatar circle.
 */
import { cx } from "./editorial";

export function initialsOf(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter((w) => /\p{L}/u.test(w));
  const first = words[0]?.match(/\p{L}/u)?.[0] ?? "";
  const last = words.length > 1 ? (words[words.length - 1]?.match(/\p{L}/u)?.[0] ?? "") : "";
  return (first + last).toLocaleUpperCase();
}

export function Monogram({
  name,
  avatarUrl,
  size = 32,
  className,
  labelled = false,
}: {
  name: string;
  avatarUrl: string | null;
  size?: number;
  className?: string;
  /** Keep the initials in the accessibility tree (when they are part of a control's visible label). */
  labelled?: boolean;
}) {
  const style = { width: size, height: size };
  if (avatarUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- avatars come from the authorised blob route; next/image would proxy and cache them
      <img
        src={avatarUrl}
        alt=""
        width={size}
        height={size}
        style={style}
        className={cx("shrink-0 rounded-pill bg-surface-2 object-cover", className)}
      />
    );
  }
  return (
    <span
      aria-hidden={labelled ? undefined : true}
      style={{ ...style, fontSize: Math.max(10, Math.round(size * 0.38)) }}
      className={cx(
        "inline-flex shrink-0 items-center justify-center rounded-pill bg-surface-inverse font-display leading-none tracking-[0.04em] text-ink-inverse",
        className,
      )}
    >
      {initialsOf(name)}
    </span>
  );
}
