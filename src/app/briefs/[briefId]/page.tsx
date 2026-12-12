import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { BriefBody, BriefMasthead, BriefPlan, BriefTeams, type BriefAction } from "@/features/house/brief-sections";
import { BriefSubmissions } from "@/features/house/submissions";
import { getBrief, listBriefTeams, listMyProjects, listSubmissions } from "@/features/shell/data";
import { Frame } from "@/features/shell/editorial";
import { PublicShell } from "@/features/shell/public-shell";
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
      <PublicShell>
        <StatusPage
          eyebrow={t("eyebrow")}
          title={t("error")}
          body={ts("body")}
          actions={[]}
          aside={<RetryButton label={t("retry")} />}
        />
      </PublicShell>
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

  const startHref = `${routes.brief(brief.id)}/start`;
  const action: BriefAction =
    brief.status === "draft"
      ? { kind: "draft" }
      : isBrandRep
        ? { kind: "manage", href: "#submissions" }
        : mine[0]
          ? { kind: "yourProject", href: routes.project(mine[0].id) }
          : brief.status !== "open"
            ? { kind: "closed" }
            : !viewer
              ? { kind: "signIn", href: `${routes.signin}?next=${encodeURIComponent(startHref)}` }
              : { kind: "start", href: startHref };

  return (
    <PublicShell>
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
        {submissions ? (
          submissions.ok ? (
            <BriefSubmissions submissions={submissions.data} canDecide={isBrandRep} ownOnly={!isBrandRep} />
          ) : (
            <p role="alert" className="border-t border-line py-8 text-body-sm text-ink-2">
              {t("submissions.error")} <RetryButton label={t("retry")} />
            </p>
          )
        ) : null}
      </Frame>
    </PublicShell>
  );
}
