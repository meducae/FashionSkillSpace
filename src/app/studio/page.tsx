import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import type { EvidenceDTO } from "@/contracts/domain";
import {
  getFolio,
  listBrands,
  listMyHouseBriefs,
  listMyInvitations,
  listMyProjects,
  listMyReviews,
  type Result,
} from "@/features/shell/data";
import { cx, DemoDataMark, Eyebrow, Frame } from "@/features/shell/editorial";
import { getRoleLabels } from "@/features/shell/labels-server";
import { Monogram } from "@/features/shell/monogram";
import { RetryButton } from "@/features/shell/retry-button";
import { routes } from "@/features/shell/routes";
import { getPublicViewer } from "@/features/shell/viewer";
import { InvitationActions } from "@/features/studio/invitation-actions";
import { STUDIO_TOOLS } from "@/features/studio/flags";
import { PublishDialog } from "@/features/studio/publish-dialog";
import { buttonStyles } from "@/ui/button-styles";
import { StatusTag } from "@/ui/status";

function Block({
  id,
  title,
  children,
  aside,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
  aside?: React.ReactNode;
}) {
  return (
    <section aria-labelledby={`${id}-title`} className="py-8">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-ink pb-3">
        <h2 id={`${id}-title`} className="font-display text-display-sm">
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

async function Failed({ result }: { result: Result<unknown> }) {
  const t = await getTranslations("studio");
  if (result.ok) return null;
  return (
    <p role="alert" className="flex flex-wrap items-center gap-3 py-6 text-body-sm text-ink-2">
      {t("error")} <RetryButton label={t("retry")} />
    </p>
  );
}

export default async function StudioPage() {
  const viewer = await getPublicViewer();
  if (!viewer) return null; // the layout renders the signed-out state
  const isRep = viewer.brandIds.length > 0;

  const [t, format, roles, reviews, invitations, projects, folio, houseBriefs, brands] = await Promise.all([
    getTranslations("studio"),
    getFormatter(),
    getRoleLabels(),
    listMyReviews("reviewer"),
    listMyInvitations(),
    listMyProjects(),
    getFolio(viewer.handle),
    isRep ? listMyHouseBriefs() : null,
    isRep ? listBrands() : null,
  ]);
  const td = await getTranslations("discover.brief");
  const date = (iso: string) => format.dateTime(new Date(iso), { day: "numeric", month: "short", year: "numeric" });
  const houseNames =
    brands?.ok ? brands.data.filter((b) => viewer.brandIds.includes(b.id)).map((b) => b.name) : [];

  // Approved versions the viewer is credited on that are not yet on their Folio.
  const published = new Set(folio.ok && folio.data ? folio.data.portfolio.map((p) => p.version.id) : []);
  const candidates: EvidenceDTO[] = [];
  if (folio.ok && folio.data) {
    const seen = new Set<string>();
    for (const e of folio.data.evidence) {
      if (e.kind !== "approved_version" || e.redacted || !e.version || !e.project) continue;
      if (published.has(e.version.id) || seen.has(e.version.id)) continue;
      seen.add(e.version.id);
      candidates.push(e);
    }
  }
  const attentionCount = (reviews.ok ? reviews.data.length : 0) + (invitations.ok ? invitations.data.length : 0);

  return (
    <>
      <Frame className="grid grid-cols-1 gap-6 border-b border-line pt-10 pb-10 lg:grid-cols-12 lg:items-end lg:pt-14">
        <div className="flex items-center gap-5 lg:col-span-8">
          <Monogram name={viewer.name} avatarUrl={viewer.avatarUrl} size={72} className="text-display-xs" />
          <div className="min-w-0">
            <Eyebrow>{t("header.eyebrow")}</Eyebrow>
            <h1 className="mt-1 font-display text-display-lg">{viewer.name}</h1>
            <p className="mt-1 text-body-md text-ink-2">
              {roles.name(viewer.primaryRole)}
              {houseNames.length > 0 ? <span> · {t("header.house", { house: houseNames.join(", ") })}</span> : null}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-3 lg:col-span-4 lg:justify-end">
          {isRep && (STUDIO_TOOLS.newBrief || STUDIO_TOOLS.talent) ? (
            <>
              {STUDIO_TOOLS.newBrief ? (
                <Link href={routes.studioNewBrief} className={buttonStyles({ variant: "primary", size: "lg" })}>
                  {t("briefs.write")}
                </Link>
              ) : null}
              {STUDIO_TOOLS.talent ? (
                <Link href={routes.studioTalent} className={buttonStyles({ variant: "secondary", size: "lg" })}>
                  {t("briefs.talent")}
                </Link>
              ) : null}
            </>
          ) : (
            <>
              <Link href={routes.briefs} className={buttonStyles({ variant: "primary", size: "lg" })}>
                {t("header.findBrief")}
              </Link>
              <Link href={routes.folio(viewer.handle)} className={buttonStyles({ variant: "secondary", size: "lg" })}>
                {t("publish.viewFolio")}
              </Link>
            </>
          )}
        </div>
      </Frame>

      <Frame className="grid grid-cols-1 gap-x-12 pb-16 lg:grid-cols-12">
        <div className="lg:col-span-7">
          {isRep && houseBriefs ? (
            <Block id="house-briefs" title={t("briefs.title")}>
              <Failed result={houseBriefs} />
              {houseBriefs.ok ? (
                houseBriefs.data.length === 0 ? (
                  <p className="py-6 text-body-sm text-ink-2">{t("briefs.empty")}</p>
                ) : (
                  <ul>
                    {houseBriefs.data.map((b) => (
                      <li key={b.id} className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 border-b border-line py-4">
                        <div className="min-w-0">
                          <p className="flex flex-wrap items-center gap-2">
                            <StatusTag tone={b.status === "open" ? "info" : b.status === "draft" ? "neutral" : "muted"}>
                              {td(`status.${b.status}`)}
                            </StatusTag>
                            {b.isSeed ? <DemoDataMark /> : null}
                          </p>
                          <Link href={routes.brief(b.id)} className="mt-1.5 block font-display text-display-xs hover:underline decoration-1 underline-offset-[5px]">
                            {b.title}
                          </Link>
                          <p className="mt-1 font-mono text-ui-sm text-ink-2">
                            {td("closes", { date: date(b.timeline.submissionDeadline) })} · {td("teams", { count: b.teamsCount })}
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-2">
                          {b.status === "draft" ? (
                            STUDIO_TOOLS.newBrief ? (
                              <Link href={`${routes.studioNewBrief}?draft=${encodeURIComponent(b.id)}`} className={buttonStyles({ size: "sm" })}>
                                {t("briefs.continue")}
                              </Link>
                            ) : null
                          ) : (
                            <>
                              <Link href={`${routes.brief(b.id)}#submissions`} className={buttonStyles({ size: "sm" })}>
                                {t("briefs.review")}
                              </Link>
                              {STUDIO_TOOLS.talent ? (
                                <Link href={`${routes.studioTalent}?brief=${encodeURIComponent(b.id)}`} className={buttonStyles({ variant: "quiet", size: "sm" })}>
                                  {t("briefs.talent")}
                                </Link>
                              ) : null}
                            </>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )
              ) : null}
            </Block>
          ) : null}

          <Block id="projects" title={t("projects.title")}>
            <Failed result={projects} />
            {projects.ok ? (
              projects.data.length === 0 ? (
                <div className="flex flex-wrap items-center gap-4 py-6">
                  <p className="text-body-sm text-ink-2">{t("projects.empty")}</p>
                  <Link href={routes.briefs} className={buttonStyles({ size: "sm" })}>
                    {t("projects.emptyAction")}
                  </Link>
                </div>
              ) : (
                <ul>
                  {projects.data.map((p) => (
                    <li key={p.id} className="grid grid-cols-1 gap-x-6 gap-y-2 border-b border-line py-4 sm:grid-cols-[1fr_auto]">
                      <div className="min-w-0">
                        <Link href={routes.project(p.id)} className="font-display text-display-xs hover:underline decoration-1 underline-offset-[5px]">
                          {p.title}
                        </Link>
                        <p className="mt-1 text-ui-md text-ink-2">
                          {p.brief ? `${p.brief.brand.name} · ${p.brief.title}` : t(`projects.visibility.${p.visibility}`)}
                        </p>
                        <p className="mt-1 font-mono text-ui-sm text-ink-2">
                          {t("projects.pieces", { count: p.designsCount })} · {t("projects.updated", { date: date(p.updatedAt) })}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 sm:flex-col sm:items-end">
                        <StatusTag tone={p.status === "active" ? "info" : p.status === "submitted" ? "success" : "muted"}>
                          {t(`projects.status.${p.status}`)}
                        </StatusTag>
                        <ul className="flex -space-x-1.5" aria-label={p.members.map((m) => m.user.name).join(", ")}>
                          {p.members.slice(0, 5).map((m) => (
                            <li key={m.user.id}>
                              <Monogram name={m.user.name} avatarUrl={m.user.avatarUrl} size={22} className="ring-2 ring-bg" />
                            </li>
                          ))}
                        </ul>
                        {p.isSeed ? <DemoDataMark /> : null}
                      </div>
                    </li>
                  ))}
                </ul>
              )
            ) : null}
          </Block>
        </div>

        <div className="lg:col-span-5">
          <Block
            id="attention"
            title={t("attention.title")}
            aside={attentionCount > 0 ? <span className="font-mono text-ui-sm text-ink">{attentionCount}</span> : null}
          >
            <Failed result={reviews} />
            <Failed result={invitations} />
            {attentionCount === 0 && reviews.ok && invitations.ok ? (
              <p className="py-6 text-body-sm text-ink-2">{t("attention.empty")}</p>
            ) : null}
            {reviews.ok && reviews.data.length > 0 ? (
              <div className="pt-4">
                <Eyebrow as="h3">{t("attention.reviews")}</Eyebrow>
                <ul className="mt-2">
                  {reviews.data.map((r) => (
                    <li key={r.id} className="border-b border-line py-3">
                      <Link href={routes.review(r.projectId, r.id)} className="text-body-sm text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
                        {r.title}
                      </Link>
                      <p className="mt-0.5 text-ui-md text-ink-2">
                        {t("attention.version", { number: r.version.number })} · {t("attention.requestedBy", { name: r.requestedBy.name })} ·{" "}
                        {date(r.createdAt)}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {invitations.ok && invitations.data.length > 0 ? (
              <div className="pt-6">
                <Eyebrow as="h3">{t("attention.invitations")}</Eyebrow>
                <ul className="mt-2">
                  {invitations.data.map((inv) => {
                    const href =
                      inv.kind === "project" && inv.project
                        ? routes.project(inv.project.id)
                        : inv.brief
                          ? `${routes.brief(inv.brief.id)}/start`
                          : routes.studio;
                    return (
                      <li key={inv.id} className="flex flex-col gap-2 border-b border-line py-3">
                        <p className="text-body-sm text-ink">
                          {inv.kind === "project"
                            ? t("invitation.toProject", { name: inv.invitedBy.name })
                            : t("invitation.toBrief", { house: inv.brief?.brand.name ?? inv.invitedBy.name })}{" "}
                          <span className="font-display">{inv.project?.title ?? inv.brief?.title}</span>
                        </p>
                        <p className="text-ui-md text-ink-2">
                          {t("invitation.as", { roles: inv.roles.map((r) => roles.name(r)).join(", ") })}
                          {inv.isSeed ? <DemoDataMark className="ml-2" /> : null}
                        </p>
                        {inv.message ? <p className="border-l border-line-strong pl-3 text-ui-md text-ink-2">{inv.message}</p> : null}
                        <InvitationActions invitationId={inv.id} openHref={href} />
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}
          </Block>

          <Block id="publish" title={t("publish.title")}>
            <p className="pt-4 text-ui-md text-ink-2">{t("publish.lede")}</p>
            <Failed result={folio} />
            {folio.ok ? (
              candidates.length === 0 ? (
                <p className="py-4 text-body-sm text-ink-2">{t("publish.empty")}</p>
              ) : (
                <ul className="mt-2">
                  {candidates.map((e) => (
                    <li key={e.id} className="flex items-center justify-between gap-4 border-b border-line py-3">
                      <div className="min-w-0">
                        <p className="text-body-sm text-ink">
                          {e.project?.title} <span className="font-mono text-ui-sm text-ink-2">V{e.version?.number}</span>
                        </p>
                        <p className={cx("text-ui-md text-ink-2")}>
                          {t("publish.approvedOn", { date: date(e.createdAt) })}
                          {e.verifier ? ` · ${e.verifier.name}` : ""}
                        </p>
                      </div>
                      {e.version ? (
                        <PublishDialog versionId={e.version.id} defaultTitle={`${e.project?.title ?? ""} — V${e.version.number}`} />
                      ) : null}
                    </li>
                  ))}
                </ul>
              )
            ) : null}
          </Block>
        </div>
      </Frame>
    </>
  );
}
