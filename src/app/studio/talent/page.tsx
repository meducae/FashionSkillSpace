import type { Metadata } from "next";
import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import { PROJECT_ROLES, type ProjectRole } from "@/contracts/roles";
import {
  SKILL_BANDS,
  SKILLS,
  type SkillBand,
  type SkillId,
} from "@/contracts/skills";
import { BandMark } from "@/features/shell/band-mark";
import {
  getBrandBySlug,
  listMyHouseBriefs,
  listShortlist,
  listTalent,
} from "@/features/shell/data";
import { DemoDataMark, Frame } from "@/features/shell/editorial";
import { getRoleLabels, getSkillLabels } from "@/features/shell/labels-server";
import { Monogram } from "@/features/shell/monogram";
import { Icon } from "@/icons";
import { RetryButton } from "@/features/shell/retry-button";
import { routes } from "@/features/shell/routes";
import { StatusPage } from "@/features/shell/status-page";
import { getPublicViewer } from "@/features/shell/viewer";
import { TalentAi } from "@/features/studio/talent-ai";
import {
  InviteToBrief,
  ShortlistToggle,
} from "@/features/studio/talent-actions";
import { buttonStyles } from "@/ui/button-styles";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("studio.meta");
  return { title: t("talent") };
}

const pick = (v: string | string[] | undefined) =>
  Array.isArray(v) ? v[0] : v;

const selectClass =
  "h-11 w-full appearance-none rounded-field border-0 bg-surface-2 pr-10 pl-4 text-ui-lg text-ink outline-hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-focus";

export default async function TalentPage({
  searchParams,
}: PageProps<"/studio/talent">) {
  const sp = await searchParams;
  const viewer = await getPublicViewer();
  const t = await getTranslations("studio");
  if (!viewer) return null;
  if (viewer.brandIds.length === 0) {
    return (
      <StatusPage
        title={t("notRep.title")}
        body={t("notRep.body")}
        actions={[
          { label: t("header.findBrief"), href: routes.briefs, primary: true },
        ]}
      />
    );
  }

  const roleParam = pick(sp.role);
  const explicitRole = (PROJECT_ROLES as readonly string[]).includes(
    roleParam ?? "",
  )
    ? (roleParam as ProjectRole)
    : null;
  const skill = (SKILLS as readonly string[]).includes(pick(sp.skill) ?? "")
    ? (pick(sp.skill) as SkillId)
    : null;
  const minBand = (SKILL_BANDS as readonly string[]).includes(
    pick(sp.band) ?? "",
  )
    ? (pick(sp.band) as SkillBand)
    : null;

  const [tp, format, roles, skills, briefs] = await Promise.all([
    getTranslations("discover.person"),
    getFormatter(),
    getRoleLabels(),
    getSkillLabels(),
    listMyHouseBriefs(),
  ]);
  const recruiting = briefs.ok
    ? briefs.data.filter((b) => b.status === "open" || b.status === "reviewing")
    : [];
  const brief =
    recruiting.find((b) => b.id === pick(sp.brief)) ?? recruiting[0] ?? null;
  const briefRoles = brief ? brief.requiredRoles.map((r) => r.role) : [];
  // A brief recruits for its required roles: until the person picks a role (or "Any"), search those roles.
  const searchRoles: (ProjectRole | undefined)[] = explicitRole
    ? [explicitRole]
    : (roleParam === undefined || roleParam === "brief") &&
        briefRoles.length > 0
      ? briefRoles
      : [undefined];

  const filters = {
    skill: skill ?? undefined,
    minBand: minBand ?? undefined,
    limit: 24,
  };
  const [shortlist, house, ...byRole] = await Promise.all([
    brief ? listShortlist(brief.id) : null,
    brief ? getBrandBySlug(brief.brand.slug) : null,
    ...searchRoles.map((r) => listTalent({ ...filters, role: r })),
  ]);
  // The house's own people are not candidates for its own brief; neither is the person searching.
  const excluded = new Set<string>([
    viewer.id,
    ...(house?.ok && house.data
      ? house.data.members.map((m) => m.user.id)
      : []),
  ]);
  const candidates = byRole.some((r) => !r.ok)
    ? ({ ok: false, error: "listTalent" } as const)
    : {
        ok: true as const,
        data: (() => {
          const seen = new Set<string>();
          // Interleave per-role results so every required role is represented near the top, in evidence order.
          const lists = byRole.map((r) => (r.ok ? r.data : []));
          const out = [];
          for (let i = 0; i < Math.max(0, ...lists.map((l) => l.length)); i++) {
            for (const list of lists) {
              const c = list[i];
              if (c && !seen.has(c.user.id) && !excluded.has(c.user.id)) {
                seen.add(c.user.id);
                out.push(c);
              }
            }
          }
          return out.slice(0, 24);
        })(),
      };
  const shortlisted = new Set(
    shortlist?.ok ? shortlist.data.map((s) => s.user.id) : [],
  );
  const role = explicitRole;

  return (
    <Frame className="pt-10 pb-20 lg:pt-14">
      <div className="mt-3 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-end">
        <h1 className="font-display text-display-md font-bold text-balance sm:text-display-lg lg:col-span-7 lg:text-display-md xl:text-display-lg max-[359px]:text-display-sm">
          {t("talent.title")}
        </h1>
        <p className="max-w-[54ch] text-body-md text-ink-2 lg:col-span-5">
          {t("talent.lede")}
        </p>
      </div>

      {!briefs.ok ? (
        <p
          role="alert"
          className="mt-10 flex items-center gap-3 text-body-sm text-ink-2"
        >
          {t("error")} <RetryButton label={t("retry")} />
        </p>
      ) : recruiting.length === 0 ? (
        <div className="mt-10 border-t border-line pt-6">
          <p className="text-body-md text-ink-2">{t("talent.noBriefs")}</p>
        </div>
      ) : (
        <form
          method="get"
          className="mt-10 grid grid-cols-1 gap-4 border-y border-line py-5 sm:grid-cols-2 lg:grid-cols-12 lg:items-end"
        >
          <label className="flex flex-col gap-1.5 lg:col-span-4">
            <span className="text-ui-md font-medium text-ink">
              {t("talent.brief")}
            </span>
            <span className="relative block">
              <select
                name="brief"
                defaultValue={brief?.id}
                className={selectClass}
              >
                {recruiting.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.title}
                  </option>
                ))}
              </select>
              <Icon
                name="chevron-down"
                size={16}
                className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-ink-3"
              />
            </span>
          </label>
          <label className="flex flex-col gap-1.5 lg:col-span-2">
            <span className="text-ui-md font-medium text-ink">
              {t("talent.role")}
            </span>
            <span className="relative block">
              <select
                name="role"
                defaultValue={role ?? (roleParam === "" ? "" : "brief")}
                className={selectClass}
              >
                {briefRoles.length > 0 ? (
                  <option value="brief">{t("talent.briefRoles")}</option>
                ) : null}
                <option value="">{t("talent.any")}</option>
                {PROJECT_ROLES.filter((r) => r !== "brand_rep").map((r) => (
                  <option key={r} value={r}>
                    {roles.name(r)}
                  </option>
                ))}
              </select>
              <Icon
                name="chevron-down"
                size={16}
                className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-ink-3"
              />
            </span>
          </label>
          <label className="flex flex-col gap-1.5 lg:col-span-2">
            <span className="text-ui-md font-medium text-ink">
              {t("talent.skill")}
            </span>
            <span className="relative block">
              <select
                name="skill"
                defaultValue={skill ?? ""}
                className={selectClass}
              >
                <option value="">{t("talent.any")}</option>
                {SKILLS.map((s) => (
                  <option key={s} value={s}>
                    {skills.name(s)}
                  </option>
                ))}
              </select>
              <Icon
                name="chevron-down"
                size={16}
                className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-ink-3"
              />
            </span>
          </label>
          <label className="flex flex-col gap-1.5 lg:col-span-2">
            <span className="text-ui-md font-medium text-ink">
              {t("talent.minBand")}
            </span>
            <span className="relative block">
              <select
                name="band"
                defaultValue={minBand ?? ""}
                className={selectClass}
              >
                <option value="">{t("talent.any")}</option>
                {SKILL_BANDS.map((b) => (
                  <option key={b} value={b}>
                    {skills.band(b)}
                  </option>
                ))}
              </select>
              <Icon
                name="chevron-down"
                size={16}
                className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-ink-3"
              />
            </span>
          </label>
          <div className="flex items-end gap-2 lg:col-span-2">
            <button
              type="submit"
              className={buttonStyles({
                variant: "primary",
                size: "md",
                className: "w-full",
              })}
            >
              {t("talent.search")}
            </button>
          </div>
        </form>
      )}

      {brief ? (
        <div className="mt-10 grid grid-cols-1 gap-x-12 gap-y-12 lg:grid-cols-12">
          <section aria-labelledby="ai-title" className="lg:col-span-8">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3 border-b border-line pb-3">
              <h2
                id="ai-title"
                className="font-display text-display-sm font-bold"
              >
                {t("talent.recommendations")}
              </h2>
            </div>
            {!candidates.ok ? (
              <p
                role="alert"
                className="flex items-center gap-3 text-body-sm text-ink-2"
              >
                {t("error")} <RetryButton label={t("retry")} />
              </p>
            ) : candidates.data.length > 0 ? (
              <TalentAi
                briefId={brief.id}
                candidateIds={candidates.data
                  .slice(0, 12)
                  .map((c) => c.user.id)}
                shortlistedIds={[...shortlisted]}
              />
            ) : (
              <p className="text-body-sm text-ink-2">
                {t("talent.candidatesLede", { count: 0 })}
              </p>
            )}
          </section>

          <section
            aria-labelledby="candidates-title"
            className="lg:col-span-8 lg:col-start-1"
          >
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-3">
              <h2
                id="candidates-title"
                className="font-display text-display-sm font-bold"
              >
                {t("talent.candidates")}
              </h2>
              {candidates.ok ? (
                <p className="text-ui-md text-ink-2">
                  {t("talent.candidatesLede", {
                    count: candidates.data.length,
                  })}
                </p>
              ) : null}
            </div>
            {!candidates.ok ? (
              <p
                role="alert"
                className="flex items-center gap-3 py-6 text-body-sm text-ink-2"
              >
                {t("error")} <RetryButton label={t("retry")} />
              </p>
            ) : (
              <ol>
                {candidates.data.map((c) => {
                  const top = [...c.skills]
                    .sort((a, b) => b.score - a.score)
                    .slice(0, 3);
                  return (
                    <li
                      key={c.user.id}
                      className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-3 border-b border-line py-5 sm:grid-cols-[auto_1fr_auto]"
                    >
                      <Monogram
                        name={c.user.name}
                        avatarUrl={c.user.avatarUrl}
                        size={44}
                      />
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <Link
                            href={routes.folio(c.user.handle)}
                            className="font-display text-display-xs hover:underline decoration-1 underline-offset-[5px]"
                          >
                            {c.user.name}
                          </Link>
                          {c.user.isSeed ? (
                            <span className="text-ui-md text-ink-2">
                              <DemoDataMark />
                            </span>
                          ) : null}
                        </p>
                        <p className="mt-0.5 text-ui-md text-ink-2">
                          {roles.name(c.user.primaryRole)}
                          {c.user.location ? ` · ${c.user.location}` : ""}
                        </p>
                        <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
                          {top.map((s) => (
                            <li
                              key={s.skillId}
                              className="flex items-center gap-2 text-ui-md text-ink"
                            >
                              <BandMark band={s.band} />
                              {skills.name(s.skillId)}
                              <span className="text-ui-md text-ink-2">
                                {skills.band(s.band)}
                              </span>
                            </li>
                          ))}
                        </ul>
                        <p className="mt-1.5 text-ui-md text-ink-2">
                          {tp("basedOn", {
                            items: c.verifiedItems,
                            projects: c.verifiedProjects,
                          })}
                          {c.latestEvidenceAt
                            ? ` · ${tp("latest", { date: format.dateTime(new Date(c.latestEvidenceAt), { month: "short", year: "numeric" }) })}`
                            : ""}
                        </p>
                      </div>
                      <div className="col-span-2 flex flex-wrap items-center gap-2 sm:col-span-1 sm:flex-col sm:items-end">
                        <ShortlistToggle
                          briefId={brief.id}
                          userId={c.user.id}
                          shortlisted={shortlisted.has(c.user.id)}
                        />
                        <InviteToBrief
                          briefId={brief.id}
                          userId={c.user.id}
                          name={c.user.name}
                          roles={
                            briefRoles.length > 0
                              ? briefRoles
                              : [c.user.primaryRole]
                          }
                          defaultRole={c.user.primaryRole}
                        />
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          <aside
            aria-labelledby="shortlist-title"
            className="lg:col-span-4 lg:col-start-9 lg:row-span-2 lg:row-start-1"
          >
            <div className="lg:sticky lg:top-24">
              <div className="flex items-end justify-between gap-3 border-b border-line pb-3">
                <h2
                  id="shortlist-title"
                  className="font-display text-display-sm font-bold"
                >
                  {t("talent.shortlisted")}
                </h2>
                <Link
                  href={routes.brief(brief.id)}
                  className="text-ui-md text-ink-2 underline underline-offset-4 hover:text-ink"
                >
                  {brief.title}
                </Link>
              </div>
              {!shortlist || !shortlist.ok ? (
                <p role="alert" className="py-6 text-body-sm text-ink-2">
                  {t("error")}
                </p>
              ) : shortlist.data.length === 0 ? (
                <p className="py-6 text-body-sm text-ink-2">
                  {t("talent.shortlistEmpty")}
                </p>
              ) : (
                <ul>
                  {shortlist.data.map((s) => (
                    <li
                      key={s.id}
                      className="flex items-start gap-3 border-b border-line py-3"
                    >
                      <Monogram
                        name={s.user.name}
                        avatarUrl={s.user.avatarUrl}
                        size={32}
                      />
                      <div className="min-w-0 flex-1">
                        <Link
                          href={routes.folio(s.user.handle)}
                          className="text-body-sm text-ink hover:underline"
                        >
                          {s.user.name}
                        </Link>
                        <p className="text-ui-md text-ink-2">
                          {t("talent.addedBy", {
                            name: s.addedBy.name,
                            date: format.dateTime(new Date(s.createdAt), {
                              day: "numeric",
                              month: "short",
                            }),
                          })}
                        </p>
                        {s.aiRunId ? (
                          <p className="mt-0.5 flex items-center gap-1.5 text-ui-sm text-ink-2">
                            <span
                              aria-hidden="true"
                              className="size-1.5 rounded-pill bg-ai"
                            />
                            {t("talent.fromAi")}
                          </p>
                        ) : null}
                        {s.note ? (
                          <p className="mt-1 text-ui-md text-ink">{s.note}</p>
                        ) : null}
                      </div>
                      <ShortlistToggle
                        briefId={brief.id}
                        userId={s.user.id}
                        shortlisted
                      />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>
        </div>
      ) : null}
    </Frame>
  );
}
