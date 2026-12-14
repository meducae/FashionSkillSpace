/**
 * Project page — the team's shared overview (UX v3: the work first): the pieces side by side with the way to create
 * one, then the brief, the plan, reviews, the credits masthead, members, mentor verification and recent activity.
 */
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { buttonStyles } from "@/ui";
import { Icon } from "@/icons";
import { DemoDataMark, Frame } from "@/features/shell/editorial";
import { Breadcrumbs, Breadcrumb } from "@/ui/breadcrumbs";
import type { ProjectPageData } from "./data/types";
import { UploadPieceDialog } from "./components/UploadPieceDialog";
import { InviteButton } from "./components/InviteButton";
import { LineBoard } from "./components/LineBoard";
import { MentorVerification } from "./components/MentorVerification";
import { ActivityFeed, BriefStrip, Masthead, Members, PlanBoard, SectionTitle, SignoffQueue } from "./components/Sections";

export async function ProjectPage({ data, openUpload = false }: { data: ProjectPageData; openUpload?: boolean }) {
  const t = await getTranslations("project");
  const { project, brief, pieces, viewer } = data;
  const caps = project.viewerCapabilities;
  const headApproved = Object.fromEntries(data.versions.map((v) => [v.id, v.approved]));
  const quietStart = data.reviews.length === 0 && data.masthead.every((r) => r.people.every((p) => p.versions === 0 && p.approved === 0));

  return (
    <Frame className="flex flex-col gap-12 pt-6 pb-24">
      <header className="flex flex-col gap-5">
        <Breadcrumbs>
          <Breadcrumb href="/studio">{t("crumbs.studio")}</Breadcrumb>
          <Breadcrumb>{project.title}</Breadcrumb>
        </Breadcrumbs>
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="flex max-w-3xl flex-col gap-3">
            <p className="text-ui-md text-ink-3">
              {t(`visibility.${project.visibility}`)} · {t(`status.${project.status}`)}
              {project.brief ? ` · ${project.brief.brand.name}` : ""}
              {project.isSeed && (
                <>
                  {" · "}
                  <DemoDataMark />
                </>
              )}
            </p>
            <h1 className="font-display text-display-lg text-ink">{project.title}</h1>
            {project.description && <p className="text-body-lg text-ink-2">{project.description}</p>}
          </div>
          {caps.includes("design.create") && (
            // The builder first (primary); your own file is the second way in.
            <div className="flex flex-wrap items-center gap-2">
              <Link href={`/create?project=${encodeURIComponent(project.id)}`} className={buttonStyles({ variant: "primary", size: "md" })}>
                <Icon name="plus" size={16} />
                {t("create.open")}
              </Link>
              <UploadPieceDialog projectId={project.id} initialOpen={openUpload} />
            </div>
          )}
        </div>
      </header>

      <section aria-labelledby="line-h">
        <SectionTitle id="line-h" meta={t("line.count", { count: pieces.length })}>
          {t("line.title")}
        </SectionTitle>
        <LineBoard projectId={project.id} pieces={pieces} capabilities={caps} headApproved={headApproved} />
      </section>

      {brief && (
        <BriefStrip
          brief={brief}
          canSubmit={brief.status === "open" && !!viewer && project.members.some((m) => m.user.id === viewer.id)}
        />
      )}

      <div className="grid gap-14 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-14">
          {project.plan && project.plan.tasks.length > 0 ? (
            <PlanBoard plan={project.plan} />
          ) : project.brief ? (
            <section aria-labelledby="plan-h">
              <SectionTitle id="plan-h">{t("plan.title")}</SectionTitle>
              <p className="text-ui-md text-ink-3">{t("plan.empty")}</p>
            </section>
          ) : null}
          <ActivityFeed activity={data.activity} />
        </div>
        <aside className="flex min-w-0 flex-col gap-14" aria-label={t("aside")}>
          {quietStart ? (
            // A project that has not been reviewed or credited yet: one line with the next step, not two empty sections.
            <section aria-labelledby="start-h" className="flex flex-col gap-3">
              <SectionTitle id="start-h">{t("quietStart.title")}</SectionTitle>
              <p className="text-ui-md text-ink-2">{t("quietStart.body")}</p>
              {pieces[0] ? (
                <Link href={`/projects/${project.id}/atelier/${pieces[0].design.id}`} className="w-fit text-ui-md text-ink underline-offset-4 hover:underline">
                  {t("line.openAtelier")}
                </Link>
              ) : caps.includes("design.create") ? (
                <Link href={`/create?project=${encodeURIComponent(project.id)}`} className="w-fit text-ui-md text-ink underline-offset-4 hover:underline">
                  {t("create.open")}
                </Link>
              ) : null}
            </section>
          ) : (
            <>
              <SignoffQueue projectId={project.id} reviews={data.reviews} viewerId={viewer?.id ?? null} />
              <Masthead masthead={data.masthead} />
            </>
          )}
          <Members
            members={project.members}
            viewerId={viewer?.id ?? null}
            invite={caps.includes("member.manage") ? <InviteButton projectId={project.id} /> : undefined}
          />
          {(data.mentorEvidence.length > 0 || caps.includes("evidence.verify")) && (
            <MentorVerification
              projectId={project.id}
              viewerId={viewer?.id ?? null}
              canVerify={caps.includes("evidence.verify")}
              members={project.members}
              evidence={data.mentorEvidence}
            />
          )}
        </aside>
      </div>
    </Frame>
  );
}
