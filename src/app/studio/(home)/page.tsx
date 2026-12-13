import Link from "next/link";
import { getFormatter, getNow, getTranslations } from "next-intl/server";
import type { EvidenceDTO } from "@/contracts/domain";
import { discoverHref } from "@/features/discover/params";
import { getAttention, getBrief, getFolio, listBrands, listMyHouseBriefs, listMyProjects, type Result } from "@/features/shell/data";
import { DemoDataMark, Frame, cx, phoneStack } from "@/features/shell/editorial";
import { getRoleLabels } from "@/features/shell/labels-server";
import { Monogram } from "@/features/shell/monogram";
import { RetryButton } from "@/features/shell/retry-button";
import { routes } from "@/features/shell/routes";
import { getPublicViewer } from "@/features/shell/viewer";
import { AttentionList, attentionCount } from "@/features/studio/attention";
import { STUDIO_TOOLS } from "@/features/studio/flags";
import { PublishDialog } from "@/features/studio/publish-dialog";
import { LiveRefresh } from "@/features/studio/live-refresh";
import { NewProject } from "@/features/studio/new-project";
import { buttonStyles } from "@/ui/button-styles";
import { StatusTag } from "@/ui/status";

function Block({
  id,
  title,
  children,
  aside,
  titleHidden = false,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
  aside?: React.ReactNode;
  /** The page title already names it ("Projects" over "Your projects"): keep the heading for screen readers only. */
  titleHidden?: boolean;
}) {
  return (
    <section aria-labelledby={`${id}-title`} className={titleHidden ? "pb-8" : "py-8"}>
      {titleHidden ? (
        <h2 id={`${id}-title`} className="sr-only">
          {title}
        </h2>
      ) : (
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-3">
          <h2 id={`${id}-title`} className="font-display text-display-sm font-bold">
            {title}
          </h2>
          {aside}
        </div>
      )}
      {children}
    </section>
  );
}

async function Failed({ result }: { result: Result<unknown> }) {
  if (result.ok) return null;
  const t = await getTranslations("studio");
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

  const [t, td, tp, format, requestTime, roles, attention, projects, folio, houseBriefs, brands] = await Promise.all([
    getTranslations("studio"),
    getTranslations("discover.brief"),
    getTranslations("discover.piece"),
    getFormatter(),
    getNow(), // the request's time, from the i18n config (render stays pure)
    getRoleLabels(),
    getAttention(),
    listMyProjects(),
    getFolio(viewer.handle),
    isRep ? listMyHouseBriefs() : null,
    isRep ? listBrands() : null,
  ]);
  const date = (iso: string) => format.dateTime(new Date(iso), { day: "numeric", month: "short", year: "numeric" });
  const houseNames = brands?.ok ? brands.data.filter((b) => viewer.brandIds.includes(b.id)).map((b) => b.name) : [];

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

  // A brief's IP terms decide when its work may go on a Folio (architecture §5): say so before anyone clicks Publish.
  const briefIds = [...new Set(candidates.map((e) => e.brief?.id).filter((id): id is string => !!id))];
  const briefTerms = new Map(
    (await Promise.all(briefIds.map((id) => getBrief(id)))).flatMap((r) => (r.ok && r.data ? [[r.data.id, r.data] as const] : [])),
  );
  const now = requestTime.getTime();
  const publishBlock = (e: EvidenceDTO): string | null => {
    const b = e.brief ? briefTerms.get(e.brief.id) : undefined;
    if (!b) return null;
    if (b.portfolioPolicy === "not_allowed") return t("publish.notAllowedBy", { house: b.brand.name });
    if (b.portfolioPolicy === "after_decision") {
      const decided = b.status === "closed" || (b.decisionAt !== null && new Date(b.decisionAt).getTime() <= now);
      if (!decided) {
        return t("publish.afterDecision", {
          house: b.brand.name,
          date: b.decisionAt ? format.dateTime(new Date(b.decisionAt), { day: "numeric", month: "short", year: "numeric" }) : "—",
        });
      }
    }
    return null;
  };

  // The first action follows the person's role and what is waiting for them (product walkthrough P1-5).
  const queue = attention.ok ? attention.data.signOffQueue : [];
  const changes = attention.ok ? attention.data.changesRequested : [];
  const primary =
    queue.length > 0
      ? { href: routes.review(queue[0]!.projectId, queue[0]!.id), label: t("header.reviewQueue", { count: queue.length }) }
      : changes.length > 0
        ? { href: routes.atelier(changes[0]!.projectId, changes[0]!.designId), label: t("header.continuePiece") }
        : isRep && STUDIO_TOOLS.newBrief
          ? { href: routes.studioNewBrief, label: t("briefs.write") }
          : !isRep
            ? { href: routes.create, label: t("header.createGarment") }
            : null;

  return (
    <>
      <LiveRefresh />
      {/* The page is the place the nav names (Projects; houses: Briefs). Who you are is one quiet line, not the title:
          your portfolio is Profile. Talent and Create live in the nav, so the actions here are only what is next. */}
      <Frame className="grid grid-cols-1 gap-6 pt-10 pb-8 lg:grid-cols-12 lg:items-end lg:pt-14">
        <div className="min-w-0 lg:col-span-7">
          <h1 className="font-display text-display-lg font-bold text-balance hyphens-manual">
            {t(isRep ? "header.title.briefs" : "header.title.projects")}
          </h1>
          <p className="mt-2 text-body-md text-ink-2">
            {viewer.name} · {roles.name(viewer.primaryRole)}
            {houseNames.length > 0 ? <span> · {t("header.house", { house: houseNames.join(", ") })}</span> : null}
          </p>
        </div>
        <div className="flex flex-wrap gap-3 lg:col-span-5 lg:justify-end">
          {primary ? (
            <Link href={primary.href} className={cx(buttonStyles({ variant: "primary", size: "lg" }), phoneStack)}>
              {primary.label}
            </Link>
          ) : null}
          {!isRep ? <NewProject defaultRole={viewer.primaryRole} className={phoneStack} /> : null}
        </div>
      </Frame>

      <Frame className="grid grid-cols-1 gap-x-12 pb-16 lg:grid-cols-12">
        <div className="lg:col-span-7">
          {isRep && houseBriefs ? (
            <Block id="house-briefs" title={t("briefs.title")} titleHidden>
              <Failed result={houseBriefs} />
              {houseBriefs.ok ? (
                houseBriefs.data.length === 0 ? (
                  <p className="py-6 text-body-sm text-ink-2">{t("briefs.empty")}</p>
                ) : (
                  <ul>
                    {houseBriefs.data.map((b) => (
                      <li key={b.id} className="grid grid-cols-1 gap-x-4 gap-y-3 border-b border-line py-4 sm:grid-cols-[1fr_auto]">
                        <div className="min-w-0">
                          <p className="flex flex-wrap items-center gap-2">
                            <StatusTag tone={b.status === "open" ? "info" : b.status === "draft" ? "neutral" : "muted"}>
                              {td(`status.${b.status}`)}
                            </StatusTag>
                            {b.isSeed ? (
                              <span className="text-ui-md text-ink-2">
                                <DemoDataMark />
                              </span>
                            ) : null}
                          </p>
                          <Link href={routes.brief(b.id)} className="mt-1.5 block font-display text-display-xs hover:underline decoration-1 underline-offset-[5px]">
                            {b.title}
                          </Link>
                          <p className="mt-1 text-ui-md text-ink-2">
                            {td("closes", { date: date(b.timeline.submissionDeadline) })} · {td("teams", { count: b.teamsCount })}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 sm:flex-col sm:items-end">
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

          <Block id="projects" title={t("projects.title")} titleHidden={!isRep}>
            <Failed result={projects} />
            {projects.ok ? (
              projects.data.length === 0 ? (
                <div className="flex flex-wrap items-center gap-4 py-6">
                  <p className="text-body-sm text-ink-2">{t("projects.empty")}</p>
                  {!isRep ? (
                    <>
                      <Link href={routes.create} className={buttonStyles({ size: "sm" })}>
                        {t("header.createGarment")}
                      </Link>
                      <Link href={routes.createTemplate} className={buttonStyles({ variant: "quiet", size: "sm" })}>
                        {t("header.useTemplate")}
                      </Link>
                    </>
                  ) : null}
                  <Link href={discoverHref({ view: "briefs" })} className={buttonStyles({ variant: "quiet", size: "sm" })}>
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
                        <p className="mt-1 text-ui-md text-ink-2">
                          {t("projects.pieces", { count: p.designsCount })} · {t("projects.updated", { date: date(p.updatedAt) })}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 sm:flex-col sm:items-end">
                        <StatusTag tone={p.status === "active" ? "info" : p.status === "submitted" ? "success" : "muted"}>
                          {t(`projects.status.${p.status}`)}
                        </StatusTag>
                        <ul className="flex items-center gap-1" aria-label={p.members.map((m) => m.user.name).join(", ")}>
                          {p.members.slice(0, 3).map((m) => (
                            <li key={m.user.id}>
                              <Monogram name={m.user.name} avatarUrl={m.user.avatarUrl} size={24} />
                            </li>
                          ))}
                          {p.members.length > 3 ? (
                            <li aria-hidden="true" className="pl-1 text-ui-md text-ink-2">
                              +{p.members.length - 3}
                            </li>
                          ) : null}
                        </ul>
                        {p.isSeed ? (
                          <p className="text-ui-md text-ink-2">
                            <DemoDataMark />
                          </p>
                        ) : null}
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
            aside={
              attention.ok && attentionCount(attention.data) > 0 ? (
                <span className="text-ui-md text-ink tabular-nums">{attentionCount(attention.data)}</span>
              ) : null
            }
          >
            <Failed result={attention} />
            {attention.ok ? <AttentionList attention={attention.data} /> : null}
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
                          {e.project?.title} <span className="text-ui-md text-ink-2">{tp("version", { number: e.version?.number ?? 0 })}</span>
                        </p>
                        <p className="text-ui-md text-ink-2">
                          {t("publish.approvedOn", { date: date(e.createdAt) })}
                          {e.verifier ? ` · ${e.verifier.name}` : ""}
                        </p>
                      </div>
                      {e.version ? (
                        publishBlock(e) ? (
                          <p className="max-w-[16rem] text-right text-ui-md text-ink-2">{publishBlock(e)}</p>
                        ) : (
                          <PublishDialog versionId={e.version.id} defaultTitle={`${e.project?.title ?? ""} — V${e.version.number}`} />
                        )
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
