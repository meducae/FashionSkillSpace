/**
 * Project page — the team's shared overview: the brief, the line (every piece side by side), the plan, sign-off,
 * the credits masthead, members, mentor verification and what happened recently.
 */
import { getLocale, getTranslations } from "next-intl/server";
import { DemoDataMark, Eyebrow, Frame } from "@/features/shell/editorial";
import { Breadcrumbs, Breadcrumb } from "@/ui/breadcrumbs";
import type { ProjectPageData } from "./data/types";
import { buildMasthead } from "./logic/masthead";
import { CreatePieceDialog } from "./components/CreatePieceDialog";
import { LineBoard } from "./components/LineBoard";
import { MentorVerification } from "./components/MentorVerification";
import { ActivityFeed, BriefStrip, Masthead, Members, PlanBoard, SectionTitle, SignoffQueue } from "./components/Sections";

export async function ProjectPage({ data }: { data: ProjectPageData }) {
  const t = await getTranslations("project");
  const locale = (await getLocale()) as "uz" | "ru" | "en";
  const { project, brief, pieces, viewer } = data;
  const caps = project.viewerCapabilities;
  const users = new Map(project.members.map((m) => [m.user.id, m.user]));
  for (const v of data.versions) if (!users.has(v.author.id)) users.set(v.author.id, v.author);
  const masthead = buildMasthead(data.versions, project.members, (id) => users.get(id));
  const headApproved = Object.fromEntries(data.versions.map((v) => [v.id, v.approved]));

  return (
    <Frame className="flex flex-col gap-12 pt-6 pb-24">
      <header className="flex flex-col gap-5">
        <Breadcrumbs>
          <Breadcrumb href="/studio">{t("crumbs.studio")}</Breadcrumb>
          <Breadcrumb>{project.title}</Breadcrumb>
        </Breadcrumbs>
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="flex max-w-3xl flex-col gap-3">
            <Eyebrow>
              {t(`visibility.${project.visibility}`)} · {t(`status.${project.status}`)}
              {project.brief ? ` · ${project.brief.brand.name}` : ""}
            </Eyebrow>
            <h1 className="font-display text-display-lg text-ink">{project.title}</h1>
            {project.description && <p className="text-body-lg text-ink-2">{project.description}</p>}
            {project.isSeed && <DemoDataMark />}
          </div>
          {caps.includes("design.create") && (
            <CreatePieceDialog projectId={project.id} garments={data.garments} initialGarment={data.newPiece} locale={locale} />
          )}
        </div>
      </header>

      {brief && <BriefStrip brief={brief} />}

      <section aria-labelledby="line-h">
        <SectionTitle id="line-h" meta={t("line.count", { count: pieces.length })}>
          {t("line.title")}
        </SectionTitle>
        <p className="-mt-2 mb-6 max-w-prose text-ui-md text-ink-3">{t("line.help")}</p>
        <LineBoard projectId={project.id} pieces={pieces} capabilities={caps} headApproved={headApproved} />
      </section>

      <div className="grid gap-14 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-14">
          {project.plan && project.plan.tasks.length > 0 ? (
            <PlanBoard plan={project.plan} />
          ) : (
            <section aria-labelledby="plan-h">
              <SectionTitle id="plan-h">{t("plan.title")}</SectionTitle>
              <p className="text-ui-md text-ink-3">{t("plan.empty")}</p>
            </section>
          )}
          <ActivityFeed activity={data.activity} />
        </div>
        <aside className="flex min-w-0 flex-col gap-14" aria-label={t("aside")}>
          <SignoffQueue projectId={project.id} reviews={data.reviews} viewerId={viewer?.id ?? null} />
          <Masthead masthead={masthead} />
          <Members members={project.members} viewerId={viewer?.id ?? null} />
          <MentorVerification
            projectId={project.id}
            viewerId={viewer?.id ?? null}
            canVerify={caps.includes("evidence.verify")}
            members={project.members}
            evidence={data.mentorEvidence}
          />
        </aside>
      </div>
    </Frame>
  );
}
