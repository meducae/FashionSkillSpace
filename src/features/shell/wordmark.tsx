import Link from "next/link";
import { cx } from "./editorial";
import { routes } from "./routes";

/**
 * Typographic wordmark set in the display face. Replaced by atelier-identity's outlined SVG mark
 * (public/brand) when it lands; the accessible name stays "ATELIER 3D".
 */
export function Wordmark({ className, tone = "ink" }: { className?: string; tone?: "ink" | "inverse" }) {
  return (
    <Link
      href={routes.home}
      aria-label="ATELIER 3D"
      className={cx(
        "group inline-flex shrink-0 items-start gap-1 leading-none",
        tone === "inverse" ? "text-ink-inverse" : "text-ink",
        className,
      )}
    >
      <span aria-hidden="true" className="font-display text-[19px] tracking-[0.2em] uppercase">
        Atelier
      </span>
      <span aria-hidden="true" className="-mt-0.5 font-mono text-[9px] tracking-caps">
        3D
      </span>
    </Link>
  );
}
