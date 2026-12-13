import Link from "next/link";
import { Wordmark as WordmarkMark } from "@/icons/wordmark";
import { cx } from "./editorial";
import { routes } from "./routes";

/**
 * The ATELIER 3D wordmark (atelier-identity's outlined SVG, currentColor) as the home link. The accessible name is the
 * screen-reader text "ATELIER 3D", matching the visible mark (WCAG 2.5.3 label in name).
 */
export function Wordmark({
  className,
  tone = "ink",
  height = 15,
}: {
  className?: string;
  tone?: "ink" | "inverse";
  height?: number;
}) {
  return (
    <Link
      href={routes.home}
      className={cx(
        "group inline-flex shrink-0 items-center leading-none",
        tone === "inverse" ? "text-ink-inverse" : "text-ink",
        className,
      )}
    >
      <WordmarkMark height={height} decorative />
      <span className="sr-only">ATELIER 3D</span>
    </Link>
  );
}
