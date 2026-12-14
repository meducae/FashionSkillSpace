import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { SkillScore } from "@/contracts/domain";
import type { SkillId } from "@/contracts/skills";
import { BandMark } from "@/features/shell/band-mark";
import { cx } from "@/features/shell/editorial";
import { getSkillLabels } from "@/features/shell/labels-server";

/**
 * Verified skills: band (ordinal), a relative-strength rule, and the evidence count that produced it — each line links
 * to the ledger filtered to that skill. The method paragraph is always on the page, not behind a tooltip.
 */
export async function SkillBands({
  skills,
  handle,
  activeSkill,
}: {
  skills: SkillScore[];
  handle: string;
  activeSkill: SkillId | null;
}) {
  const [t, labels] = await Promise.all([getTranslations("folio.skills"), getSkillLabels()]);
  const ordered = [...skills].sort((a, b) => b.score - a.score);
  const method = labels.method();

  return (
    <section id="skills" aria-labelledby="skills-title" className="scroll-mt-28 py-14 lg:py-20">
      <div className="grid grid-cols-1 gap-x-6 gap-y-8 lg:grid-cols-12">
        <header className="lg:col-span-4">
          <h2 id="skills-title" className="mt-3 font-display text-display-md font-bold text-balance lg:text-display-sm max-[359px]:text-display-sm">
            {t("title")}
          </h2>
          {method ? (
            <details className="group mt-6 border-t border-line pt-4">
              <summary className="cursor-pointer list-none text-ui-md text-ink marker:hidden">
                <span className="mr-2 inline-block transition-transform group-open:rotate-45">+</span>
                {t("method")}
              </summary>
              <p className="mt-3 max-w-[46ch] text-body-sm text-ink-2">{method}</p>
            </details>
          ) : null}
        </header>

        <div className="lg:col-span-8">
          {ordered.length === 0 ? (
            <p className="border-t border-line py-8 text-body-sm text-ink-3">{t("empty")}</p>
          ) : (
            <ul className="border-t border-line">
              {ordered.map((s) => {
                const active = activeSkill === s.skillId;
                const evidenceNote = labels.evidence(s.skillId);
                return (
                  <li
                    key={s.skillId}
                    className={cx(
                      "grid grid-cols-[minmax(0,1fr)_auto] gap-x-6 gap-y-2 border-b border-line py-4 lg:grid-cols-[minmax(0,1.2fr)_9rem_minmax(0,1fr)]",
                      active && "bg-surface-2 -mx-3 px-3",
                    )}
                  >
                    <div className="min-w-0">
                      <p className="font-display text-display-xs">{labels.name(s.skillId)}</p>
                      {evidenceNote ? <p className="mt-1 text-ui-md text-ink-3">{evidenceNote}</p> : null}
                    </div>
                    <p className="flex items-center gap-2 self-start pt-1.5 text-ui-md text-ink lg:justify-start">
                      <BandMark band={s.band} />
                      {labels.band(s.band)}
                    </p>
                    <div className="col-span-2 flex flex-col gap-2 lg:col-span-1 lg:pt-1.5">
                      <div
                        className="relative h-px w-full bg-line-strong"
                        role="img"
                        aria-label={`${t("relative")}: ${Math.round(s.score)}`}
                      >
                        <span className="absolute inset-y-[-1px] left-0 bg-ink" style={{ width: `${Math.max(2, Math.min(100, s.score))}%` }} />
                      </div>
                      <p className="flex flex-wrap items-baseline justify-between gap-x-4 text-ui-md text-ink-2">
                        <span>
                          {/* Critique is computed only from reviews a person gave: not "verified items". */}
                          {t(s.skillId === "critique" ? "basedOnReviews" : "basedOn", { items: s.evidenceCount, projects: s.projectCount })}
                        </span>
                        <Link
                          href={`/u/${encodeURIComponent(handle)}?skill=${s.skillId}#evidence`}
                          scroll={false}
                          className="text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink"
                        >
                          {t("seeEvidence")}
                        </Link>
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
