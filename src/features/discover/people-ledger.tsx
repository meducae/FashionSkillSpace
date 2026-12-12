/**
 * People ordered by verified evidence (platform order), shown as a ledger: who they are, which skills reviewers
 * verified and at what band, and how much evidence stands behind it. No follower or activity counts.
 */
import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import type { TalentCardDTO } from "@/contracts/domain";
import { BandMark } from "@/features/shell/band-mark";
import { DemoDataMark } from "@/features/shell/editorial";
import { getRoleLabels, getSkillLabels } from "@/features/shell/labels-server";
import { Monogram } from "@/features/shell/monogram";
import { routes } from "@/features/shell/routes";

export async function PeopleLedger({ people, limit }: { people: TalentCardDTO[]; limit?: number }) {
  const [t, format, roles, skills] = await Promise.all([
    getTranslations("discover.person"),
    getFormatter(),
    getRoleLabels(),
    getSkillLabels(),
  ]);
  const list = limit ? people.slice(0, limit) : people;

  return (
    <ol className="border-t border-line">
      {list.map((p, i) => {
        const top = [...p.skills].sort((a, b) => b.score - a.score).slice(0, 3);
        return (
          <li
            key={p.user.id}
            className="group relative grid grid-cols-[2.25rem_auto_1fr] items-start gap-x-4 gap-y-3 border-b border-line py-5 lg:grid-cols-[3rem_auto_minmax(0,0.9fr)_minmax(0,1.4fr)_12rem]"
          >
            <span className="font-mono text-label leading-10 text-ink-3">{String(i + 1).padStart(2, "0")}</span>
            <Monogram name={p.user.name} avatarUrl={p.user.avatarUrl} size={40} />
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <Link
                  href={routes.folio(p.user.handle)}
                  className="font-display text-display-xs outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-solid focus-visible:outline-focus after:absolute after:inset-0 after:content-[''] group-hover:underline decoration-1 underline-offset-[5px] focus-visible:underline"
                >
                  {p.user.name}
                </Link>
                {p.user.isSeed ? <DemoDataMark /> : null}
              </p>
              <p className="mt-0.5 text-ui-md text-ink-2">
                {roles.name(p.user.primaryRole)}
                {p.user.location ? <span className="text-ink-3"> · {p.user.location}</span> : null}
              </p>
            </div>
            <div className="col-span-3 col-start-1 lg:col-span-1 lg:col-start-auto">
              <p className="sr-only">{t("skills")}</p>
              {top.length > 0 ? (
                <ul className="flex flex-col gap-1.5">
                  {top.map((s) => (
                    <li key={s.skillId} className="grid grid-cols-[1fr_auto] items-center gap-x-4 lg:grid-cols-[minmax(0,1fr)_7.5rem]">
                      <span className="truncate text-body-sm text-ink">{skills.name(s.skillId)}</span>
                      <span className="flex items-center gap-2 font-mono text-label text-ink-2 uppercase">
                        <BandMark band={s.band} />
                        {skills.band(s.band)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-ui-md text-ink-3">{t("noEvidence")}</p>
              )}
            </div>
            <div className="col-span-3 col-start-1 font-mono text-ui-sm text-ink-3 lg:col-span-1 lg:col-start-auto lg:text-right">
              <p>{t("basedOn", { items: p.verifiedItems, projects: p.verifiedProjects })}</p>
              {p.latestEvidenceAt ? (
                <p className="mt-1">
                  {t("latest", { date: format.dateTime(new Date(p.latestEvidenceAt), { month: "short", year: "numeric" }) })}
                </p>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
