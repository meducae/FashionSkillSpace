import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { BriefStatus } from "@/contracts/domain";
import { PROJECT_ROLES, type ProjectRole } from "@/contracts/roles";
import { BriefRow } from "@/features/discover/brief-row";
import { DiscoverSection } from "@/features/discover/section";
import { listBriefs } from "@/features/shell/data";
import { cx, Eyebrow, Frame } from "@/features/shell/editorial";
import { getRoleLabels } from "@/features/shell/labels-server";
import { PublicShell } from "@/features/shell/public-shell";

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
    <PublicShell>
      <Frame className="pt-10 pb-6 lg:pt-14">
        <Eyebrow>{t("eyebrow")}</Eyebrow>
        <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-end">
          <h1 className="max-w-[16ch] font-display text-display-lg lg:col-span-7">{t("title")}</h1>
          <p className="max-w-[52ch] text-body-md text-ink-2 lg:col-span-5">{t("lede")}</p>
        </div>
        <div className="mt-10 flex flex-col gap-4 border-t border-line pt-4 lg:flex-row lg:items-center lg:justify-between">
          <nav aria-label={t("statusLabel")}>
            <ul className="flex gap-1">
              {STATUSES.map((s) => (
                <li key={s}>
                  <Link
                    href={href({ status: s })}
                    aria-current={s === status ? "page" : undefined}
                    className={cx(
                      "inline-flex h-8 items-center px-2.5 text-ui-sm tracking-caps uppercase",
                      s === status ? "bg-ink text-ink-inverse" : "text-ink-2 hover:text-ink",
                    )}
                  >
                    {t(`status.${s}`)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <nav aria-label={td("filters.role")} className="overflow-x-auto">
            <ul className="flex min-w-max items-center gap-x-4 text-ui-md">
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
          state={state}
          emptyText={td("sections.briefs.empty")}
          errorText={td("sections.briefs.error")}
          retryLabel={td("sections.retry")}
          className="pt-4"
        >
          <div className="border-t border-line">
            {briefs.ok ? briefs.data.map((b, i) => <BriefRow key={b.id} brief={b} index={i} />) : null}
          </div>
        </DiscoverSection>
      </Frame>
    </PublicShell>
  );
}
