/**
 * The brief page, composed as a printed brief: masthead with the house's palette, then every field the founder's brief
 * requires of a Brand Challenge (§04), the structured project the house approved, and who is taking part.
 */
import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import type { BriefDTO, ProjectSummary } from "@/contracts/domain";
import { DemoDataMark, Frame, MetaLine, cx, phoneStack } from "@/features/shell/editorial";
import { buttonStyles } from "@/ui/button-styles";
import { getRoleLabels } from "@/features/shell/labels-server";
import { Monogram } from "@/features/shell/monogram";
import { routes } from "@/features/shell/routes";
import { PaletteStrip } from "./palette";

/** createHref: the builder in the brief's palette (/create?brief=…, with &project= once you are on its team). */
export type BriefAction =
  | { kind: "start"; href: string; createHref: string }
  | { kind: "signIn"; href: string; createHref: string }
  | { kind: "yourProject"; href: string; createHref: string }
  | { kind: "manage"; href: string }
  | { kind: "closed" }
  | { kind: "draft" };

const primaryClass = cx(buttonStyles({ variant: "primary", size: "lg" }), phoneStack);
const secondaryClass = cx(buttonStyles({ variant: "secondary", size: "lg" }), phoneStack);

export async function BriefMasthead({ brief, action }: { brief: BriefDTO; action: BriefAction }) {
  const [t, td, format] = await Promise.all([
    getTranslations("house.brief"),
    getTranslations("discover.brief"),
    getFormatter(),
  ]);
  const date = (iso: string) => format.dateTime(new Date(iso), { day: "numeric", month: "long", year: "numeric" });

  return (
    <header className="border-b border-line">
      <PaletteStrip palette={brief.identity.palette} size="band" />
      <Frame className="grid grid-cols-1 gap-x-6 gap-y-10 pt-10 pb-12 lg:grid-cols-12 lg:pt-14">
        <div className="lg:col-span-8">
          <MetaLine
            className="text-body-md"
            items={[
              <span key="from">
                {t("from")}{" "}
                <Link href={routes.house(brief.brand.slug)} className="text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
                  {brief.brand.name}
                </Link>
              </span>,
              brief.brand.city,
              td(`status.${brief.status}`),
              brief.isSeed ? <DemoDataMark key="demo" /> : null,
            ]}
          />
          <h1 className="mt-3 font-display text-display-xl font-bold text-balance max-[359px]:text-display-lg">{brief.title}</h1>
          {brief.summary ? <p className="mt-6 max-w-[62ch] text-body-lg text-ink-2">{brief.summary}</p> : null}
        </div>

        <aside className="flex flex-col gap-6 lg:col-span-4 lg:pt-12">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-5 border-t border-line pt-5">
            <div>
              <dt className="text-ui-md text-ink-2">{t("timeline.deadline")}</dt>
              <dd className="mt-1 text-body-sm text-ink">{date(brief.timeline.submissionDeadline)}</dd>
            </div>
            <div>
              <dt className="text-ui-md text-ink-2">{t("facts.teams")}</dt>
              <dd className="mt-1 text-body-sm text-ink">{td("teams", { count: brief.teamsCount })}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-ui-md text-ink-2">{t("facts.offer")}</dt>
              <dd className="mt-1 text-body-sm text-ink">{td(`compensation.${brief.compensation.kind}`)}</dd>
            </div>
          </dl>
          <BriefActionView action={action} />
        </aside>
      </Frame>
    </header>
  );
}

async function BriefActionView({ action }: { action: BriefAction }) {
  const t = await getTranslations("house.brief.actions");
  switch (action.kind) {
    // Making a garment comes first; forming a team (start) or signing in stays one tap away.
    case "start":
    case "signIn":
      return (
        <div className="flex flex-wrap items-center gap-3">
          <Link href={action.createHref} className={primaryClass}>
            {t("createGarment")}
          </Link>
          <Link href={action.href} className={secondaryClass}>
            {t(action.kind)}
          </Link>
        </div>
      );
    case "yourProject":
      // In the brief's project already: the next thing is a garment, in the brief's palette, saved to that project.
      return (
        <div className="flex flex-wrap items-center gap-3">
          <Link href={action.createHref} className={primaryClass}>
            {t("createGarment")}
          </Link>
          <Link href={action.href} className={secondaryClass}>
            {t("yourProject")}
          </Link>
        </div>
      );
    case "manage":
      return (
        <div className="flex flex-col gap-2">
          <p className="text-ui-md text-ink-2">{t("houseRep")}</p>
          <a href={action.href} className={primaryClass}>
            {t("manage")}
          </a>
        </div>
      );
    case "closed":
      return <p className="border border-line-strong px-4 py-3 text-ui-md text-ink-2">{t("closed")}</p>;
    case "draft":
      return <p className="border border-warning px-4 py-3 text-ui-md text-ink">{t("draft")}</p>;
  }
}

function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={cx("grid grid-cols-1 gap-x-6 gap-y-3 border-t border-line py-8 lg:grid-cols-12", className)}>
      <h2 className="text-ui-md text-ink-2 lg:col-span-3">{label}</h2>
      <div className="lg:col-span-9">{children}</div>
    </div>
  );
}

function Prose({ text }: { text: string }) {
  return (
    <div className="flex max-w-[68ch] flex-col gap-4 text-body-lg text-ink">
      {text
        .split(/\n{2,}/)
        .filter(Boolean)
        .map((para, i) => (
          <p key={i}>{para}</p>
        ))}
    </div>
  );
}

export async function BriefBody({ brief }: { brief: BriefDTO }) {
  const [t, th, td, format, roles] = await Promise.all([
    getTranslations("house.brief"),
    getTranslations("house.house"),
    getTranslations("discover.brief"),
    getFormatter(),
    getRoleLabels(),
  ]);
  const date = (iso: string) => format.dateTime(new Date(iso), { day: "numeric", month: "long", year: "numeric" });
  const { identity } = brief;
  const totalWeight = brief.evaluationCriteria.reduce((sum, c) => sum + c.weight, 0) || 100;

  return (
    <Frame className="py-6">
      {brief.creativeDirection ? (
        <Field label={t("sections.direction")}>
          <Prose text={brief.creativeDirection} />
        </Field>
      ) : null}
      {brief.targetAudience ? (
        <Field label={t("sections.audience")}>
          <Prose text={brief.targetAudience} />
        </Field>
      ) : null}

      <Field label={t("sections.identity")}>
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
          {identity.palette.length > 0 ? (
            <div className="md:col-span-2">
              <p className="text-ui-md text-ink-2">{th("identity.palette")}</p>
              <PaletteStrip palette={identity.palette} names={identity.paletteNames} className="mt-3" />
            </div>
          ) : null}
          {identity.values.length > 0 ? (
            <div>
              <p className="text-ui-md text-ink-2">{th("identity.values")}</p>
              <ul className="mt-2 flex flex-col gap-1 font-display text-display-xs">
                {identity.values.map((v) => (
                  <li key={v}>{v}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {identity.voice ? (
            <div>
              <p className="text-ui-md text-ink-2">{th("identity.voice")}</p>
              <p className="mt-2 text-body-md text-ink">{identity.voice}</p>
            </div>
          ) : null}
          {identity.references.length > 0 ? (
            <div className="md:col-span-2">
              <p className="text-ui-md text-ink-2">{th("identity.references")}</p>
              <p className="mt-2 text-body-md text-ink-2">{identity.references.join(" · ")}</p>
            </div>
          ) : null}
        </div>
      </Field>

      {brief.requirements.length > 0 ? (
        <Field label={t("sections.requirements")}>
          <ol className="flex flex-col gap-3">
            {brief.requirements.map((r, i) => (
              <li key={i} className="grid grid-cols-[2.5rem_1fr] text-body-md">
                <span className="text-ui-md text-ink-3 tabular-nums">{i + 1}</span>
                <span>{r}</span>
              </li>
            ))}
          </ol>
        </Field>
      ) : null}

      {brief.deliverables.length > 0 ? (
        <Field label={t("sections.deliverables")}>
          <ul className="grid grid-cols-1 gap-x-8 gap-y-3 md:grid-cols-2">
            {brief.deliverables.map((d, i) => (
              <li key={i} className="border-b border-line pb-3 text-body-md">
                {d}
              </li>
            ))}
          </ul>
        </Field>
      ) : null}

      <Field label={t("timeline.title")}>
        <ol className="grid grid-cols-1 gap-6 sm:grid-cols-3">
          {[
            { key: "opens", at: brief.timeline.opensAt },
            { key: "deadline", at: brief.timeline.submissionDeadline },
            { key: "review", at: brief.timeline.reviewDate },
          ].map((step) => (
            <li key={step.key} className="border-t border-line-strong pt-3">
              <p className="text-ui-md text-ink-2">{t(`timeline.${step.key}`)}</p>
              <p className="mt-1 font-display text-display-xs">{step.at ? date(step.at) : t("timeline.tbd")}</p>
            </li>
          ))}
        </ol>
      </Field>

      {brief.requiredRoles.length > 0 ? (
        <Field label={t("sections.roles")}>
          <ul className="grid grid-cols-1 gap-x-8 md:grid-cols-2">
            {brief.requiredRoles.map((r) => (
              <li key={r.role} className="grid grid-cols-[1fr_auto] gap-x-4 border-b border-line py-3">
                <span className="text-body-md text-ink">{roles.name(r.role)}</span>
                <span className="text-ui-md text-ink-2">{t("roleCount", { count: r.count })}</span>
                {roles.responsibility(r.role) ? (
                  <span className="col-span-2 mt-1 text-ui-md text-ink-2">{roles.responsibility(r.role)}</span>
                ) : null}
              </li>
            ))}
          </ul>
        </Field>
      ) : null}

      {brief.evaluationCriteria.length > 0 ? (
        <Field label={t("sections.criteria")}>
          <p className="mb-4 max-w-[60ch] text-body-sm text-ink-2">{t("criteriaNote")}</p>
          <div aria-hidden="true" className="mb-5 flex h-2 w-full gap-[2px]">
            {brief.evaluationCriteria.map((c, i) => (
              <span
                key={c.id}
                className={cx("h-full", i % 2 === 0 ? "bg-ink" : "bg-ink-2")}
                style={{ width: `${(c.weight / totalWeight) * 100}%` }}
              />
            ))}
          </div>
          <ul className="flex flex-col">
            {brief.evaluationCriteria.map((c) => (
              <li key={c.id} className="grid grid-cols-[1fr_auto] gap-x-6 border-b border-line py-3">
                <span className="text-body-md text-ink">{c.name}</span>
                <span className="text-body-sm text-ink tabular-nums">{t("weight", { weight: c.weight })}</span>
                {c.description ? <span className="col-span-2 mt-1 text-ui-md text-ink-2">{c.description}</span> : null}
              </li>
            ))}
          </ul>
        </Field>
      ) : null}

      <Field label={t("sections.compensation")}>
        <p className="font-display text-display-xs">{td(`compensation.${brief.compensation.kind}`)}</p>
        {brief.compensation.detail ? <p className="mt-2 max-w-[62ch] text-body-md text-ink-2">{brief.compensation.detail}</p> : null}
      </Field>

      {brief.ipTerms ? (
        <Field label={t("sections.ip")}>
          <Prose text={brief.ipTerms} />
        </Field>
      ) : null}
    </Frame>
  );
}

export async function BriefPlan({ brief }: { brief: BriefDTO }) {
  const [t, roles] = await Promise.all([getTranslations("house.brief.plan"), getRoleLabels()]);
  const plan = brief.plan;

  return (
    <section aria-labelledby="plan-title" className="border-y border-line bg-surface">
      <Frame className="py-14 lg:py-20">
        <div className="grid grid-cols-1 gap-x-6 gap-y-6 lg:grid-cols-12">
          <header className="lg:col-span-4">
            <h2 id="plan-title" className="font-display text-display-md font-bold max-[359px]:text-display-sm">
              {plan?.title || t("title")}
            </h2>
            {plan && brief.planApprovedBy ? (
              <p className="mt-4 flex items-start gap-2 text-ui-md text-ink-2">
                <span aria-hidden="true" className="mt-[7px] size-1.5 shrink-0 rounded-pill bg-ai" />
                {brief.aiPlanRunId
                  ? t("attribution", { name: brief.planApprovedBy.name })
                  : t("attributionHuman", { name: brief.planApprovedBy.name })}
              </p>
            ) : null}
            {plan?.summary ? <p className="mt-4 max-w-[46ch] text-body-sm text-ink-2">{plan.summary}</p> : null}
          </header>

          <div className="lg:col-span-8">
            {!plan ? (
              <p className="border-t border-line py-8 text-body-sm text-ink-2">{t("none")}</p>
            ) : (
              <div className="flex flex-col gap-12">
                <div>
                  <h3 className="text-ui-md text-ink-2">{t("roles")}</h3>
                  <ul className="mt-3 grid grid-cols-1 gap-x-8 border-t border-line md:grid-cols-2">
                    {plan.roles.map((r) => (
                      <li key={r.role} className="border-b border-line py-3">
                        <p className="flex items-baseline justify-between gap-4">
                          <span className="text-body-md text-ink">{roles.name(r.role)}</span>
                          <span className="text-ui-md text-ink-2 tabular-nums">×{r.count}</span>
                        </p>
                        <p className="mt-1 text-ui-md text-ink-2">{r.responsibility}</p>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h3 className="text-ui-md text-ink-2">{t("milestones")}</h3>
                  <ol className="mt-3 border-t border-line">
                    {plan.milestones.map((m, mi) => {
                      const tasks = plan.tasks.filter((task) => task.milestoneKey === m.key);
                      const taskTitle = new Map(plan.tasks.map((task) => [task.key, task.title]));
                      return (
                        <li key={m.key} className="grid grid-cols-1 gap-x-6 border-b border-line py-5 md:grid-cols-[9rem_1fr]">
                          <div>
                            <p className="text-ui-md text-ink-3 tabular-nums">{mi + 1}</p>
                            <p className="text-ui-md text-ink-2">{t("due", { days: m.dueInDays })}</p>
                          </div>
                          <div>
                            <p className="font-display text-display-xs">{m.title}</p>
                            {tasks.length > 0 ? (
                              <ul className="mt-3 flex flex-col gap-2">
                                {tasks.map((task) => (
                                  <li key={task.key} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 text-ui-md">
                                    <span className="text-ink">{task.title}</span>
                                    <span className="text-ui-md text-ink-2">{roles.short(task.role)}</span>
                                    {task.dependsOn.length > 0 ? (
                                      <span className="col-span-2 text-ui-sm text-ink-2">
                                        {t("dependsOn", {
                                          tasks: task.dependsOn.map((k) => taskTitle.get(k) ?? k).join(", "),
                                        })}
                                      </span>
                                    ) : null}
                                  </li>
                                ))}
                              </ul>
                            ) : null}
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </div>

                {plan.risks.length > 0 || plan.questionsForBrand.length > 0 ? (
                  <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
                    {plan.risks.length > 0 ? (
                      <div>
                        <h3 className="text-ui-md text-ink-2">{t("risks")}</h3>
                        <ul className="mt-3 flex flex-col gap-2 text-ui-md text-ink">
                          {plan.risks.map((r, i) => (
                            <li key={i} className="border-l border-line-strong pl-3">
                              {r}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                    {plan.questionsForBrand.length > 0 ? (
                      <div>
                        <h3 className="text-ui-md text-ink-2">{t("questions")}</h3>
                        <ul className="mt-3 flex flex-col gap-2 text-ui-md text-ink">
                          {plan.questionsForBrand.map((q, i) => (
                            <li key={i} className="border-l border-line-strong pl-3">
                              {q}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            )}
          </div>
        </div>
      </Frame>
    </section>
  );
}

export async function BriefTeams({
  teams,
  hiddenCount,
  myProjectIds,
}: {
  teams: ProjectSummary[];
  hiddenCount: number;
  myProjectIds: Set<string>;
}) {
  const [t, roles] = await Promise.all([getTranslations("house.brief.teams"), getRoleLabels()]);
  return (
    <section aria-labelledby="teams-title" className="py-14 lg:py-16">
      <h2 id="teams-title" className="font-display text-display-md font-bold max-[359px]:text-display-sm">
        {t("title")}
      </h2>
      {teams.length === 0 && hiddenCount === 0 ? (
        <p className="mt-6 border-t border-line py-8 text-body-sm text-ink-2">{t("empty")}</p>
      ) : (
        <>
          <ul className="mt-6 border-t border-line">
            {teams.map((team) => (
              <li key={team.id} className="grid grid-cols-1 gap-x-6 gap-y-3 border-b border-line py-5 lg:grid-cols-12">
                <div className="lg:col-span-4">
                  <p className="flex flex-wrap items-center gap-3">
                    {team.visibility === "public" || myProjectIds.has(team.id) ? (
                      <Link href={routes.project(team.id)} className="font-display text-display-xs hover:underline decoration-1 underline-offset-[5px]">
                        {team.title}
                      </Link>
                    ) : (
                      <span className="font-display text-display-xs">{team.title}</span>
                    )}
                    {myProjectIds.has(team.id) ? (
                      <span className="rounded-control bg-surface-2 px-2 py-0.5 text-ui-sm text-ink">{t("yours")}</span>
                    ) : null}
                  </p>
                  <p className="mt-1 text-ui-md text-ink-2">{t(`status.${team.status}`)}</p>
                </div>
                <ul className="flex flex-wrap gap-x-6 gap-y-3 lg:col-span-8">
                  {team.members.map((m) => (
                    <li key={m.user.id} className="flex items-center gap-2.5">
                      <Monogram name={m.user.name} avatarUrl={m.user.avatarUrl} size={28} />
                      <span className="flex flex-col">
                        <Link href={routes.folio(m.user.handle)} className="text-ui-md text-ink hover:underline">
                          {m.user.name}
                        </Link>
                        <span className="text-ui-md text-ink-2">
                          {m.roles.map((r) => roles.short(r)).join(" · ")}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
          {hiddenCount > 0 ? <p className="mt-4 text-body-sm text-ink-2">{t("hidden", { count: hiddenCount })}</p> : null}
        </>
      )}
    </section>
  );
}
