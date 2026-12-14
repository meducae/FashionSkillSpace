import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { BriefStatus } from "@/contracts/domain";
import { PROJECT_ROLES, type ProjectRole } from "@/contracts/roles";
import { BriefRow } from "@/features/discover/brief-row";
import { DiscoverSection } from "@/features/discover/section";
import { listBriefs } from "@/features/shell/data";
import { Frame, cx } from "@/features/shell/editorial";
import { getRoleLabels } from "@/features/shell/labels-server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("discover.briefsIndex");
  return { title: t("metaTitle") };
}

const STATUSES = ["open", "reviewing", "closed"] as const satisfies readonly BriefStatus[];
type IndexStatus = (typeof STATUSES)[number];

export default async function BriefsIndexPage({ searchParams }: PageProps<"/briefs">) {
  const sp = await searchParams;
  const rawStatus = Array.isArray(sp.status) ? sp.status[0] : sp.status;
  const rawRole = Array.isArray(sp.role) ? sp.role[0] : sp.role;
  const status: IndexStatus = (STATUSES as readonly string[]).includes(rawStatus ?? "") ? (rawStatus as IndexStatus) : "open";
  const role = (PROJECT_ROLES as readonly string[]).includes(rawRole ?? "") ? (rawRole as ProjectRole) : null;

  const [t, td, roles, briefs] = await Promise.all([
    getTranslations("discover.briefsIndex"),
    getTranslations("discover"),
    getRoleLabels(),
    listBriefs({ status: [status], role: role ?? undefined }),
  ]);
  const href = (next: { status?: IndexStatus; role?: ProjectRole | null }) => {
    const q = new URLSearchParams();
    const s = next.status ?? status;
    const r = next.role === undefined ? role : next.role;
    if (s !== "open") q.set("status", s);
    if (r) q.set("role", r);
    const qs = q.toString();
    return qs ? `/briefs?${qs}` : "/briefs";
  };
  const state = !briefs.ok ? "error" : briefs.data.length === 0 ? "empty" : "ready";

  return (
    <>
      <Frame className="pt-10 pb-6 lg:pt-14">
        <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-end">
          <h1 className="font-display text-display-md font-bold text-balance sm:text-display-lg lg:col-span-8">{t("title")}</h1>
        </div>
        <div className="mt-10 flex flex-col gap-4 border-t border-line pt-4 lg:flex-row lg:items-center lg:justify-between">
          <nav aria-label={t("statusLabel")}>
            {/* Phones: the three states fill the width, each by its label's length (ru «Идёт отбор» is the longest), so
                none is cut at 320 px; wider screens: their own size. */}
            <ul className="flex w-full gap-1 rounded-pill bg-surface p-1 sm:w-max">
              {STATUSES.map((s) => (
                <li key={s} className="min-w-0 flex-auto sm:flex-none">
                  <Link
                    href={href({ status: s })}
                    aria-current={s === status ? "page" : undefined}
                    className={cx(
                      "inline-flex h-8 w-full items-center justify-center truncate rounded-pill px-2 text-ui-md transition-colors outline-none sm:px-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-focus",
                      s === status ? "bg-surface-2 text-ink" : "text-ink-2 hover:text-ink",
                    )}
                  >
                    {t(`status.${s}`)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          {/* Phones: the role filters wrap (no hidden choices); wider screens: one row that scrolls with an edge fade. */}
          <nav
            aria-label={td("filters.role")}
            className="sm:snap-x sm:snap-proximity sm:overflow-x-auto sm:scroll-px-4 sm:[mask-image:linear-gradient(90deg,#000_calc(100%-24px),transparent)] lg:[mask-image:none]"
          >
            <ul className="flex flex-wrap items-center gap-x-4 gap-y-2 text-ui-md sm:min-w-max sm:flex-nowrap">
              <li>
                <Link
                  href={href({ role: null })}
                  aria-current={!role ? "true" : undefined}
                  className={cx(!role ? "text-ink underline underline-offset-4" : "text-ink-3 hover:text-ink")}
                >
                  {td("filters.any")}
                </Link>
              </li>
              {PROJECT_ROLES.filter((r) => r !== "brand_rep" && r !== "mentor").map((r) => (
                <li key={r}>
                  <Link
                    href={href({ role: r })}
                    aria-current={role === r ? "true" : undefined}
                    className={cx(role === r ? "text-ink underline underline-offset-4" : "text-ink-3 hover:text-ink")}
                  >
                    {roles.short(r)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </Frame>
      <Frame>
        <DiscoverSection
          id="briefs-list"
          title={t(`status.${status}`)}
          titleHidden
          state={state}
          emptyText={td("sections.briefs.empty")}
          errorText={td("sections.briefs.error")}
          retryLabel={td("sections.retry")}
          className="pt-4"
        >
          <div className="border-t border-line">
            {briefs.ok ? briefs.data.map((b) => <BriefRow key={b.id} brief={b} />) : null}
          </div>
        </DiscoverSection>
      </Frame>
    </>
  );
}
