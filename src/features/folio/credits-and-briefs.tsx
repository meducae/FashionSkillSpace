import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import type { FolioDTO } from "@/contracts/domain";
import { cx, DemoDataMark, Eyebrow } from "@/features/shell/editorial";
import { getRoleLabels } from "@/features/shell/labels-server";
import { routes } from "@/features/shell/routes";

/** Project credits set like a magazine masthead: project, the roles played, the house it was for. */
export async function CreditsMasthead({ credits }: { credits: FolioDTO["credits"] }) {
  const [t, roles] = await Promise.all([getTranslations("folio.credits"), getRoleLabels()]);
  return (
    <section id="credits" aria-labelledby="credits-title" className="scroll-mt-28 py-14 lg:py-20">
      <Eyebrow>{t("eyebrow")}</Eyebrow>
      <h2 id="credits-title" className="mt-3 font-display text-display-md">
        {t("title")}
      </h2>
      {credits.length === 0 ? (
        <p className="mt-6 border-t border-line py-8 text-body-sm text-ink-2">{t("empty")}</p>
      ) : (
        <ul className="mt-6 border-t border-line">
          {credits.map(({ project, roles: played, versions }) => (
            <li key={project.id} className="grid grid-cols-1 gap-x-6 gap-y-1 border-b border-line py-4 sm:grid-cols-[minmax(0,1fr)_auto] lg:grid-cols-12">
              <p className="font-display text-display-xs lg:col-span-5">
                {project.visibility === "public" ? (
                  <Link href={routes.project(project.id)} className="hover:underline decoration-1 underline-offset-[5px]">
                    {project.title}
                  </Link>
                ) : (
                  project.title
                )}
              </p>
              <p className="text-body-sm text-ink lg:col-span-3">{played.map((r) => roles.name(r)).join(" · ")}</p>
              <p className="text-ui-md text-ink-2 lg:col-span-3">
                {project.brief ? project.brief.brand.name : null}
              </p>
              <p className="flex items-center gap-2 font-mono text-ui-sm text-ink-2 sm:justify-end lg:col-span-1">
                {project.isSeed ? <DemoDataMark /> : null}
                <span>{t("versions", { count: versions })}</span>
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export async function BriefOutcomes({ briefs }: { briefs: FolioDTO["briefs"] }) {
  const [t, format] = await Promise.all([getTranslations("folio.briefs"), getFormatter()]);
  return (
    <section id="briefs" aria-labelledby="briefs-title" className="scroll-mt-28 py-14 lg:py-20">
      <Eyebrow>{t("eyebrow")}</Eyebrow>
      <h2 id="briefs-title" className="mt-3 font-display text-display-md">
        {t("title")}
      </h2>
      {briefs.length === 0 ? (
        <p className="mt-6 border-t border-line py-8 text-body-sm text-ink-2">{t("empty")}</p>
      ) : (
        <ul className="mt-6 border-t border-line">
          {briefs.map(({ brief, outcome }) => (
            <li key={brief.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-6 gap-y-1 border-b border-line py-4 lg:grid-cols-12">
              <div className="min-w-0 lg:col-span-7">
                <Link href={routes.brief(brief.id)} className="font-display text-display-xs hover:underline decoration-1 underline-offset-[5px]">
                  {brief.title}
                </Link>
                <p className="mt-0.5 text-ui-md text-ink-2">
                  {brief.brand.name} ·{" "}
                  {format.dateTime(new Date(brief.timeline.submissionDeadline), { month: "short", year: "numeric" })}
                </p>
              </div>
              <p className="self-center lg:col-span-5 lg:text-right">
                <span
                  className={cx(
                    "inline-flex items-center border px-2 py-0.5 font-mono text-label uppercase",
                    outcome === "selected" ? "border-ink bg-ink text-ink-inverse" : outcome === "shortlisted" ? "border-ink text-ink" : "border-line-strong text-ink-2",
                  )}
                >
                  {t(`outcome.${outcome}`)}
                </span>
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
