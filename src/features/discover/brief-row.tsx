/**
 * A brief as a line in a call-for-work board: house, title, what it asks for, who it needs, when it closes.
 * Server component (formats dates with the request locale).
 */
import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import type { BriefDTO } from "@/contracts/domain";
import { DemoDataMark, MetaLine, cx } from "@/features/shell/editorial";
import { getRoleLabels } from "@/features/shell/labels-server";
import { routes } from "@/features/shell/routes";

export async function BriefRow({
  brief,
  compact = false,
  layout = "row",
}: {
  brief: BriefDTO;
  compact?: boolean;
  layout?: "row" | "stack";
}) {
  const [t, format, roles] = await Promise.all([getTranslations("discover.brief"), getFormatter(), getRoleLabels()]);
  const deadline = format.dateTime(new Date(brief.timeline.submissionDeadline), { day: "numeric", month: "short" });
  const roleList = brief.requiredRoles.map((r) => roles.short(r.role)).join(" · ");

  if (layout === "stack") {
    return (
      <article className="group relative border-b border-line py-5">
        <MetaLine items={[brief.brand.name, brief.brand.city, brief.isSeed ? <DemoDataMark key="demo" className="relative z-10" /> : null]} />
        <h3 className="mt-2 font-display text-display-sm text-balance">
          <Link
            href={routes.brief(brief.id)}
            className="outline-none after:absolute after:inset-0 after:content-[''] group-hover:underline decoration-1 underline-offset-[6px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-solid focus-visible:outline-focus"
          >
            {brief.title}
          </Link>
        </h3>
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-ui-md text-ink-2">
          <span>{t(`status.${brief.status}`)}</span>
          <span>{t("closes", { date: deadline })}</span>
          {roleList ? <span>{roleList}</span> : null}
          <span>{t(`compensation.${brief.compensation.kind}`)}</span>
        </p>
      </article>
    );
  }

  return (
    <article className="group relative grid grid-cols-1 gap-x-8 border-b border-line py-7 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_10rem]">
      <div className="min-w-0">
        <MetaLine items={[brief.brand.name, brief.brand.city, brief.isSeed ? <DemoDataMark key="demo" className="relative z-10" /> : null]} />
        <h3 className="mt-2 font-display text-display-sm text-balance">
          <Link
            href={routes.brief(brief.id)}
            className="outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-solid focus-visible:outline-focus after:absolute after:inset-0 after:content-[''] focus-visible:underline group-hover:underline decoration-1 underline-offset-[6px]"
          >
            {brief.title}
          </Link>
        </h3>
        {!compact ? <p className="mt-2 line-clamp-2 max-w-[60ch] text-body-sm text-ink-2">{brief.summary}</p> : null}
      </div>
      <dl className={cx("mt-4 grid grid-cols-2 gap-x-6 gap-y-3 text-ui-md lg:mt-0 lg:grid-cols-1", compact && "hidden lg:grid")}>
        <div>
          <dt className="text-ui-md text-ink-3">{t("roles")}</dt>
          <dd className="mt-1 text-ink-2">{roleList || "—"}</dd>
        </div>
        <div>
          <dt className="text-ui-md text-ink-3">{t("offer")}</dt>
          <dd className="mt-1 text-ink-2">{t(`compensation.${brief.compensation.kind}`)}</dd>
        </div>
      </dl>
      <div className="mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-1 lg:mt-0 lg:flex-col lg:items-end lg:text-right">
        <p className="text-ui-md text-ink">{t(`status.${brief.status}`)}</p>
        <p className="text-ui-md text-ink-2">{t("closes", { date: deadline })}</p>
        <p className="text-ui-md text-ink-2">{t("teams", { count: brief.teamsCount })}</p>
      </div>
    </article>
  );
}
