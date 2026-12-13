/**
 * Server-rendered sections of the project page. Fashion vocabulary, editorial hierarchy, dense where it is data.
 */
import { getFormatter, getTranslations } from "next-intl/server";
import type { ActivityDTO, BriefDTO, ProjectDetail, ReviewDTO, TaskDTO } from "@/contracts/domain";
import { Icon } from "@/icons";
import { Avatar } from "@/ui/avatar";
import { Link } from "@/ui/link";
import { EmptyState } from "@/ui/states";
import { StatusTag } from "@/ui/status";
import { cx } from "@/ui/cx";
import type { MastheadRole } from "../logic/masthead";

export async function SectionTitle({ id, children, meta }: { id: string; children: React.ReactNode; meta?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-col gap-2 border-t border-ink pt-3">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id={id} className="font-display text-display-xs text-ink">
          {children}
        </h2>
        {meta && <span className="text-ui-sm text-ink-3">{meta}</span>}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

export async function BriefStrip({ brief, canSubmit }: { brief: BriefDTO; canSubmit: boolean }) {
  const t = await getTranslations("project");
  const format = await getFormatter();
  const deadline = new Date(brief.timeline.submissionDeadline);
  return (
    <section aria-labelledby="brief-h" className="grid gap-6 border-y border-line py-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <div className="flex flex-col gap-3">
        <p className="text-ui-sm font-medium text-ink-2">
          {t("brief.label", { brand: brief.brand.name })}
        </p>
        <h2 id="brief-h" className="font-display text-display-sm text-ink">
          <Link href={`/briefs/${brief.id}`} variant="quiet">
            {brief.title}
          </Link>
        </h2>
        <p className="max-w-prose text-body-md text-ink-2">{brief.creativeDirection}</p>
        {canSubmit && (
          <Link href={`/briefs/${brief.id}#submit`} variant="quiet" className="self-start text-ui-md">
            {t("brief.submit")}
          </Link>
        )}
        {brief.identity.palette.length > 0 && (
          <div className="flex items-center gap-2" role="img" aria-label={t("brief.palette", { colours: brief.identity.palette.join(", ") })}>
            {brief.identity.palette.map((hex) => (
              <span key={hex} className="size-5 rounded-mark border border-line" style={{ backgroundColor: hex }} title={hex} />
            ))}
          </div>
        )}
      </div>
      <dl className="grid grid-cols-[auto_1fr] content-start gap-x-4 gap-y-2 text-ui-md">
        <dt className="text-ink-3">{t("brief.deadline")}</dt>
        <dd className="text-ink">
          {format.dateTime(deadline, { dateStyle: "medium" })}{" "}
          <span className="text-ink-3">· {format.relativeTime(deadline, new Date())}</span>
        </dd>
        <dt className="text-ink-3">{t("brief.compensation")}</dt>
        <dd className="text-ink">{brief.compensation.detail}</dd>
        <dt className="text-ink-3">{t("brief.criteria")}</dt>
        <dd>
          <ul className="flex flex-col gap-1">
            {brief.evaluationCriteria.map((c) => (
              <li key={c.id} className="flex justify-between gap-3 text-ink">
                <span>{c.name}</span>
                <span className="tabular-nums text-ink-3">{c.weight}%</span>
              </li>
            ))}
          </ul>
        </dd>
      </dl>
    </section>
  );
}

/* ------------------------------------------------------------------ */

const STATUS_ORDER: TaskDTO["status"][] = ["doing", "review", "todo", "done"];

export async function PlanBoard({ plan }: { plan: NonNullable<ProjectDetail["plan"]> }) {
  const t = await getTranslations("project");
  const tr = await getTranslations("roles");
  const format = await getFormatter();
  const milestones = [...plan.milestones].sort((a, b) => a.order - b.order);
  const loose = plan.tasks.filter((task) => !task.milestoneId || !milestones.some((m) => m.id === task.milestoneId));
  const groups = [...milestones.map((m) => ({ m, tasks: plan.tasks.filter((x) => x.milestoneId === m.id) })), ...(loose.length ? [{ m: null, tasks: loose }] : [])];
  const done = plan.tasks.filter((x) => x.status === "done").length;

  return (
    <section aria-labelledby="plan-h">
      <SectionTitle id="plan-h" meta={t("plan.progress", { done, total: plan.tasks.length })}>
        {t("plan.title")}
      </SectionTitle>
      {plan.tasks.some((x) => x.sourceAiRunId) && <p className="-mt-2 mb-4 text-ui-sm text-ink-3">{t("plan.fromArchitect")}</p>}
      <ol className="flex flex-col gap-6">
        {groups.map(({ m, tasks }) => (
          <li key={m?.id ?? "loose"} className="grid gap-3 md:grid-cols-[12rem_minmax(0,1fr)]">
            <div className="flex flex-col gap-0.5">
              <h3 className="text-ui-lg text-ink">{m?.title ?? t("plan.unscheduled")}</h3>
              {m?.dueAt && <p className="text-ui-sm text-ink-3">{t("plan.due", { date: format.dateTime(new Date(m.dueAt), { dateStyle: "medium" }) })}</p>}
            </div>
            <ul className="flex flex-col">
              {[...tasks]
                .sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status))
                .map((task) => (
                  <li key={task.id} className="grid grid-cols-[1rem_minmax(0,1fr)_auto] items-start gap-3 border-b border-line py-2 text-ui-md">
                    <span
                      className={cx(
                        "mt-0.5",
                        task.status === "done" && "text-success",
                        task.status === "review" && "text-warning",
                        task.status === "doing" && "text-ink",
                        task.status === "todo" && "text-ink-3",
                      )}
                    >
                      <Icon
                        name={task.status === "done" ? "check" : task.status === "review" ? "approve" : task.status === "doing" ? "clock" : "minus"}
                        size={16}
                      />
                    </span>
                    <span className={cx("min-w-0", task.status === "done" ? "text-ink-3" : "text-ink")}>
                      {task.title}
                      <span className="ml-2 text-ui-xs text-ink-3">{t(`plan.status.${task.status}`)}</span>
                    </span>
                    <span className="flex items-baseline gap-2 text-ui-sm text-ink-3">
                      <span>{tr(`roles.${task.role}.short`)}</span>
                      <span className="text-ink-2">{task.assignee?.name ?? t("plan.unassigned")}</span>
                    </span>
                  </li>
                ))}
            </ul>
          </li>
        ))}
      </ol>
    </section>
  );
}

/* ------------------------------------------------------------------ */

export async function SignoffQueue({ projectId, reviews, viewerId }: { projectId: string; reviews: ReviewDTO[]; viewerId: string | null }) {
  const t = await getTranslations("project");
  const format = await getFormatter();
  const open = reviews.filter((r) => r.status === "open").sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
  const decided = reviews
    .filter((r) => r.status !== "open")
    .sort((a, b) => ((a.decidedAt ?? a.createdAt) < (b.decidedAt ?? b.createdAt) ? 1 : -1))
    .slice(0, 3);
  return (
    <section aria-labelledby="signoff-h">
      <SectionTitle id="signoff-h" meta={t("signoff.openCount", { count: open.length })}>
        {t("signoff.title")}
      </SectionTitle>
      {open.length === 0 && decided.length === 0 ? (
        <EmptyState size="compact" align="start" title={t("signoff.empty")} description={t("signoff.emptyHelp")} />
      ) : (
        <ul className="flex flex-col">
          {[...open, ...decided].map((r) => {
            const mine = viewerId !== null && r.reviewers.some((u) => u.id === viewerId) && r.status === "open";
            return (
              <li key={r.id} className="border-b border-line py-3">
                <Link href={`/projects/${projectId}/reviews/${r.id}`} variant="quiet" className="flex flex-col gap-1">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="text-ui-md text-ink">{r.title}</span>
                    <StatusTag status={r.status} />
                  </span>
                  <span className="text-ui-sm text-ink-3">
                    {t("signoff.requested", {
                      name: r.requestedBy.name,
                      when: format.relativeTime(new Date(r.createdAt), new Date()),
                    })}
                    {r.reviewers.length > 0 && ` · ${t("signoff.reviewers", { names: r.reviewers.map((u) => u.name).join(", ") })}`}
                  </span>
                  {mine && <span className="text-ui-sm text-ink">{t("signoff.yourTurn")}</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */

export async function Masthead({ masthead }: { masthead: MastheadRole[] }) {
  const t = await getTranslations("project");
  const tr = await getTranslations("roles");
  return (
    <section aria-labelledby="masthead-h">
      <SectionTitle id="masthead-h">
        {t("masthead.title")}
      </SectionTitle>
      <dl className="grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2">
        {masthead.map((r) => (
          <div key={r.role} className="flex flex-col gap-1.5">
            <dt className="text-ui-sm font-medium text-ink-2">{tr(`roles.${r.role}.name`)}</dt>
            {r.people.map((p) => (
              <dd key={p.user.id} className="flex flex-col">
                <Link href={`/u/${p.user.handle}`} variant="quiet" className="font-display text-body-lg text-ink">
                  {p.user.name}
                </Link>
                <span className="text-ui-sm text-ink-3">
                  {p.approved > 0 ? t("masthead.approved", { count: p.approved }) : p.versions > 0 ? t("masthead.credited") : t("masthead.noCredits")}
                </span>
                {p.highlight && <span className="text-ui-sm text-ink-2">“{p.highlight.text}”</span>}
              </dd>
            ))}
          </div>
        ))}
      </dl>
    </section>
  );
}

/* ------------------------------------------------------------------ */

export async function Members({
  members,
  viewerId,
  invite,
}: {
  members: ProjectDetail["members"];
  viewerId: string | null;
  /** The Invite action (a client island), when the viewer may invite. */
  invite?: React.ReactNode;
}) {
  const t = await getTranslations("project");
  const tr = await getTranslations("roles");
  return (
    <section aria-labelledby="members-h">
      <SectionTitle id="members-h" meta={t("members.count", { count: members.length })}>
        {t("members.title")}
      </SectionTitle>
      {invite && <div className="-mt-2 mb-3">{invite}</div>}
      <ul className="flex flex-col">
        {members.map((m) => (
          <li key={m.user.id} className="flex items-center gap-3 border-b border-line py-2">
            <Avatar name={m.user.name} src={m.user.avatarUrl} userId={m.user.id} size="sm" />
            <span className="flex min-w-0 flex-1 flex-col">
              <Link href={`/u/${m.user.handle}`} variant="quiet" className="truncate text-ui-md text-ink">
                {m.user.name}
                {m.user.id === viewerId ? ` · ${t("members.you")}` : ""}
              </Link>
              <span className="truncate text-ui-sm text-ink-3">{m.roles.map((r) => tr(`roles.${r}.short`)).join(" · ")}</span>
            </span>
            {m.isOwner && <span className="text-ui-xs text-ink-3">{t("members.owner")}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ------------------------------------------------------------------ */

const ACTIVITY_SHOWN = 8;

export async function ActivityFeed({ activity }: { activity: ActivityDTO[] }) {
  const t = await getTranslations("project");
  const format = await getFormatter();
  const now = new Date();
  const row = (a: ActivityDTO) => (
    <li key={a.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 border-b border-line py-2 text-ui-md">
      <span className="min-w-0 text-ink-2">
        <span className="text-ink">{a.actor?.name ?? t("activity.system")}</span> {t(`activity.verb.${a.verb.replace(".", "_")}` as never)}{" "}
        <span className="text-ink">{a.summary}</span>
      </span>
      <time dateTime={a.createdAt} className="text-ui-sm whitespace-nowrap text-ink-3">
        {format.relativeTime(new Date(a.createdAt), now)}
      </time>
    </li>
  );
  return (
    <section aria-labelledby="activity-h">
      <SectionTitle id="activity-h">
        {t("activity.title")}
      </SectionTitle>
      {activity.length === 0 ? (
        <EmptyState size="compact" align="start" title={t("activity.empty")} />
      ) : (
        <>
          <ol className="flex flex-col">{activity.slice(0, ACTIVITY_SHOWN).map(row)}</ol>
          {activity.length > ACTIVITY_SHOWN && (
            <details className="group">
              <summary className="mt-3 w-fit cursor-pointer list-none rounded-control px-1 text-ui-sm text-ink-2 outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-focus group-open:hidden">
                {t("activity.showAll", { count: activity.length })}
              </summary>
              <ol className="flex flex-col">{activity.slice(ACTIVITY_SHOWN).map(row)}</ol>
            </details>
          )}
        </>
      )}
    </section>
  );
}

