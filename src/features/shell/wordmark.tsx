import Link from "next/link";
import { cx } from "./editorial";
import { routes } from "./routes";

/**
 * Typographic placeholder for the ATELIER 3D wordmark (atelier-identity delivers the outlined SVG mark in
 * public/brand). The link's accessible name comes from its visible text, "Atelier 3D" (WCAG 2.5.3 label in name).
 */
export function Wordmark({ className, tone = "ink" }: { className?: string; tone?: "ink" | "inverse" }) {
  return (
    <Link
      href={routes.home}
      className={cx(
        "group inline-flex shrink-0 items-center leading-none",
        tone === "inverse" ? "text-ink-inverse" : "text-ink",
        className,
      )}
    >
      <span className="font-text text-ui-lg font-semibold tracking-[0.16em] uppercase">Atelier 3D</span>
    </Link>
  );
}
