import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { BriefBody, BriefMasthead, BriefPlan, BriefTeams, type BriefAction } from "@/features/house/brief-sections";
import { BriefSubmissions } from "@/features/house/submissions";
import { SubmitWork, type SubmittableProject } from "@/features/house/submit-work";
import { getBrief, listBriefTeams, listMyProjects, listProjectDesigns, listSubmissions } from "@/features/shell/data";
import { Frame } from "@/features/shell/editorial";
import { RetryButton } from "@/features/shell/retry-button";
import { routes } from "@/features/shell/routes";
import { StatusPage } from "@/features/shell/status-page";
import { getPublicViewer } from "@/features/shell/viewer";

export async function generateMetadata({ params }: PageProps<"/briefs/[briefId]">): Promise<Metadata> {
  const { briefId } = await params;
  const [t, brief] = await Promise.all([getTranslations("house.brief"), getBrief(briefId)]);
  if (!brief.ok || !brief.data) return {};
  return {
    title: brief.data.title,
    description: t("metaDescription", { house: brief.data.brand.name, title: brief.data.title }),
  };
}

export default async function BriefPage({ params }: PageProps<"/briefs/[briefId]">) {
  const { briefId } = await params;
  const [t, ts, briefResult, viewer] = await Promise.all([
    getTranslations("house.brief"),
    getTranslations("shell.error"),
    getBrief(briefId),
    getPublicViewer(),
  ]);

  if (!briefResult.ok) {
    return (
      <>
        <StatusPage
          title={t("error")}
          body={ts("body")}
          actions={[]}
          aside={<RetryButton label={t("retry")} />}
        />
      </>
    );
  }
  const brief = briefResult.data;
  if (!brief) notFound();

  const isBrandRep = !!viewer && viewer.brandIds.includes(brief.brand.id);
  if (brief.status === "draft" && !isBrandRep) notFound();

  const [teams, myProjects] = await Promise.all([listBriefTeams(brief.id), viewer ? listMyProjects() : null]);
  const mine = myProjects?.ok ? myProjects.data.filter((p) => p.brief?.id === brief.id) : [];
  const myProjectIds = new Set(mine.map((p) => p.id));
  const showSubmissions = isBrandRep || mine.length > 0;
  const submissions = showSubmissions ? await listSubmissions(brief.id) : null;

  // Team members whose project has not submitted yet can submit while the brief is open (anchor #submit).
  const submittedProjectIds = new Set(submissions?.ok ? submissions.data.map((x) => x.project.id) : []);
  const toSubmit = brief.status === "open" ? mine.filter((p) => !submittedProjectIds.has(p.id)) : [];
  const submittable: SubmittableProject[] = (
    await Promise.all(
      toSubmit.map(async (p) => {
        const designs = await listProjectDesigns(p.id);
        return {
          id: p.id,
          title: p.title,
          pieces: designs.ok
            ? designs.data.flatMap((d) =>
                d.line ? [{ designId: d.id, title: d.title, versionId: d.line.id, number: d.line.number, approved: d.line.approved }] : [],
              )
            : [],
        };
      }),
    )
  ).filter(Boolean);
  const tsub = await getTranslations("house.brief.submit");

  const startHref = `${routes.brief(brief.id)}/start`;
  const action: BriefAction =
    brief.status === "draft"
      ? { kind: "draft" }
      : isBrandRep
        ? { kind: "manage", href: "#submissions" }
        : mine[0]
          ? {
              kind: "yourProject",
              href: routes.project(mine[0].id),
              createHref: routes.createFrom({ brief: brief.id, project: mine[0].id }),
            }
          : brief.status !== "open"
            ? { kind: "closed" }
            : !viewer
              ? { kind: "signIn", href: `${routes.signin}?next=${encodeURIComponent(startHref)}` }
              : { kind: "start", href: startHref };

  return (
    <>
      <BriefMasthead brief={brief} action={action} />
      <BriefBody brief={brief} />
      <BriefPlan brief={brief} />
      <Frame>
        {teams.ok ? (
          <BriefTeams teams={teams.data.teams} hiddenCount={teams.data.hiddenCount} myProjectIds={myProjectIds} />
        ) : (
          <p role="alert" className="border-t border-line py-8 text-body-sm text-ink-2">
            {t("error")} <RetryButton label={t("retry")} />
          </p>
        )}
        {submittable.length > 0 ? (
          <section id="submit" aria-labelledby="submit-title" className="scroll-mt-28 border-t border-line py-14 lg:py-16">
            <div className="grid grid-cols-1 gap-x-[var(--a-grid-gap)] gap-y-6 lg:grid-cols-12">
              <div className="lg:col-span-4">
                <h2 id="submit-title" className="font-display text-display-md font-bold">
                  {tsub("title")}
                </h2>
                <p className="mt-3 max-w-[44ch] text-body-sm text-ink-2">{tsub("lede")}</p>
              </div>
              <div className="lg:col-span-7 lg:col-start-6">
                <SubmitWork
                  key={submittable.map((p) => p.id).join("|")}
                  briefId={brief.id}
                  house={brief.brand.name}
                  projects={submittable}
                />
              </div>
            </div>
          </section>
        ) : null}
        {submissions && (isBrandRep || !submissions.ok || submissions.data.length > 0) ? (
          submissions.ok ? (
            <BriefSubmissions submissions={submissions.data} canDecide={isBrandRep} ownOnly={!isBrandRep} />
          ) : (
            <p role="alert" className="border-t border-line py-8 text-body-sm text-ink-2">
              {t("submissions.error")} <RetryButton label={t("retry")} />
            </p>
          )
        ) : null}
      </Frame>
    </>
  );
}
