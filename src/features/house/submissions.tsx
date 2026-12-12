import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import type { SubmissionDTO } from "@/contracts/domain";
import { cx, DemoDataMark } from "@/features/shell/editorial";
import { routes } from "@/features/shell/routes";
import { SubmissionDecision } from "./submission-decision";

function thumb(versions: SubmissionDTO["versions"][number]) {
  const p = versions.previews;
  return (p.find((x) => x.view === "three_quarter") ?? p.find((x) => x.view === "front") ?? p[0])?.url ?? null;
}

/** Submissions to a brief: the house sees every team's; a team sees its own. Decisions are the house's. */
export async function BriefSubmissions({
  submissions,
  canDecide,
  ownOnly,
}: {
  submissions: SubmissionDTO[];
  canDecide: boolean;
  ownOnly: boolean;
}) {
  const [t, format] = await Promise.all([getTranslations("house.brief.submissions"), getFormatter()]);
  return (
    <section id="submissions" aria-labelledby="submissions-title" className="scroll-mt-28 py-14 lg:py-16">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-end">
        <h2 id="submissions-title" className="font-display text-display-md lg:col-span-7">
          {ownOnly ? t("own") : t("title")}
        </h2>
        {canDecide ? <p className="max-w-[52ch] text-body-sm text-ink-2 lg:col-span-5 lg:text-right">{t("lede")}</p> : null}
      </div>
      {submissions.length === 0 ? (
        <p className="mt-6 border-t border-line py-8 text-body-sm text-ink-2">{t("empty")}</p>
      ) : (
        <ul className="mt-6 border-t border-line">
          {submissions.map((s) => (
            <li key={s.id} className="grid grid-cols-1 gap-x-6 gap-y-5 border-b border-line py-6 lg:grid-cols-12">
              <div className="lg:col-span-4">
                <p className="flex flex-wrap items-center gap-3">
                  <span
                    className={cx(
                      "inline-flex border px-2 py-0.5 font-mono text-label uppercase",
                      s.status === "selected"
                        ? "border-ink bg-ink text-ink-inverse"
                        : s.status === "shortlisted"
                          ? "border-ink text-ink"
                          : s.status === "declined"
                            ? "border-line text-ink-2 line-through"
                            : "border-line-strong text-ink-2",
                    )}
                  >
                    {t(`status.${s.status}`)}
                  </span>
                  {s.project.isSeed ? <DemoDataMark /> : null}
                </p>
                <Link href={routes.project(s.project.id)} className="mt-3 block font-display text-display-sm hover:underline decoration-1 underline-offset-[5px]">
                  {s.project.title}
                </Link>
                <p className="mt-1 text-ui-md text-ink-2">
                  {t("submittedBy", { name: s.submittedBy.name })} ·{" "}
                  {format.dateTime(new Date(s.createdAt), { dateStyle: "medium" })}
                </p>
              </div>
              <div className="lg:col-span-5">
                {s.statement ? (
                  <>
                    <p className="font-mono text-label text-ink-2 uppercase">{t("statement")}</p>
                    <p className="mt-1.5 line-clamp-6 text-body-sm text-ink">{s.statement}</p>
                  </>
                ) : null}
                {s.versions.length > 0 ? (
                  <>
                    <p className="mt-4 font-mono text-label text-ink-2 uppercase">{t("versions")}</p>
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {s.versions.map((v) => {
                        const url = thumb(v);
                        return (
                          <li key={v.id} className="flex flex-col items-start gap-1">
                            <span className="block size-20 overflow-hidden bg-surface-2">
                              {url ? (
                                // eslint-disable-next-line @next/next/no-img-element -- previews come from the authorised blob route
                                <img src={url} alt="" className="h-full w-full object-contain" loading="lazy" />
                              ) : null}
                            </span>
                            <span className="font-mono text-ui-xs text-ink-2">V{v.number}</span>
                          </li>
                        );
                      })}
                    </ul>
                  </>
                ) : null}
                {s.brandFeedback ? (
                  <div className="mt-4 border-l border-line-strong pl-4">
                    <p className="font-mono text-label text-ink-2 uppercase">{t("feedback")}</p>
                    <p className="mt-1 text-body-sm text-ink">{s.brandFeedback}</p>
                  </div>
                ) : null}
              </div>
              <div className="lg:col-span-3 lg:justify-self-end">
                {canDecide ? <SubmissionDecision submissionId={s.id} projectTitle={s.project.title} current={s.status} /> : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
