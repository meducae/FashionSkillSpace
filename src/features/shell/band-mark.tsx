import { SKILL_BANDS, type SkillBand } from "@/contracts/skills";
import { cx } from "./editorial";

/**
 * Four ascending ticks filled up to the band — a quiet, comparable mark. Bands are ordinal (emerging → distinguished),
 * so they are drawn as steps, not as a percentage bar. Decorative: the band name is always written next to it.
 */
export function BandMark({ band, className }: { band: SkillBand; className?: string }) {
  const level = SKILL_BANDS.indexOf(band) + 1;
  return (
    <span aria-hidden="true" className={cx("inline-flex items-end gap-[2px]", className)}>
      {SKILL_BANDS.map((b, i) => (
        <span key={b} className={cx("w-[3px]", i < level ? "bg-ink" : "bg-line-strong")} style={{ height: 6 + i * 3 }} />
      ))}
    </span>
  );
}

/** Five ticks for a 1–5 criteria score; the number is written next to it for screen readers and clarity. */
export function ScoreTicks({ score, className }: { score: number; className?: string }) {
  return (
    <span aria-hidden="true" className={cx("inline-flex items-center gap-[3px]", className)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={cx("size-[5px] rounded-pill", n <= score ? "bg-ink" : "bg-line-strong")} />
      ))}
    </span>
  );
}
