import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { FolioDTO } from "@/contracts/domain";
import { cx, DemoDataMark, Eyebrow, Frame } from "@/features/shell/editorial";
import { getRoleLabels } from "@/features/shell/labels-server";
import { Monogram } from "@/features/shell/monogram";
import { routes, safeExternalUrl } from "@/features/shell/routes";
import type { Standing } from "./standing";

/**
 * The Folio opener, set like a magazine profile: the name large, the role and city as a dateline, then two lines that
 * carry the product's position — what is verified, and what is recorded but deliberately not counted.
 */
export async function FolioMasthead({
  folio,
  standing,
  isOwner,
}: {
  folio: FolioDTO;
  standing: Standing;
  isOwner: boolean;
}) {
  const [t, roles] = await Promise.all([getTranslations("folio.masthead"), getRoleLabels()]);
  const { user } = folio;
  const reviewOnly = folio.evidence.length > 0 && folio.evidence.every((e) => e.kind === "review_given");

  return (
    <header className="border-b border-line">
      <Frame className="grid grid-cols-1 gap-x-6 gap-y-10 pt-10 pb-12 lg:grid-cols-12 lg:pt-16 lg:pb-16">
        <div className="lg:col-span-9">
          <h1 className="font-display text-display-xl font-bold text-balance max-[359px]:text-display-lg">{user.name}</h1>
          <p className="mt-5 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-body-lg">
            <span>{roles.name(user.primaryRole)}</span>
            {user.location ? <span className="text-ink-2">{user.location}</span> : null}
            <span className="font-mono text-ui-sm text-ink-3">@{user.handle}</span>
            {user.isSeed ? (
              <span className="text-ui-md text-ink-2">
                <DemoDataMark />
              </span>
            ) : null}
          </p>
          {user.headline ? <p className="mt-2 max-w-[60ch] text-body-md text-ink-2">{user.headline}</p> : null}
        </div>
        <div className="hidden items-start gap-4 lg:col-span-3 lg:flex lg:justify-end">
          <Monogram name={user.name} avatarUrl={user.avatarUrl} size={112} className="text-display-md" />
        </div>

        <div className="grid grid-cols-1 gap-6 border-t border-line pt-6 lg:col-span-12 lg:grid-cols-12">
          <p className="font-display text-display-xs lg:col-span-7">
            {[
              // A reviewer's Folio holds reviews they gave, which nobody else verified (product): say so.
              reviewOnly ? t("reviewsGiven", { count: standing.items }) : t("items", { count: standing.items }),
              ...(standing.items > 0
                ? [
                    t("projects", { count: standing.projects }),
                    // Nobody verified review-only Folios: no "verified by 0 people" (and no dangling separator).
                    ...(standing.reviewers > 0 ? [t("people", { count: standing.reviewers })] : []),
                    ...(standing.houses > 0 ? [t("houses", { count: standing.houses })] : []),
                    ...(standing.schools > 0 ? [t("schools", { count: standing.schools })] : []),
                  ]
                : []),
            ].join(" · ")}
          </p>
          <p className="hidden text-body-sm text-ink-3 lg:col-span-5 lg:block lg:text-right">
            {t("notCounted", { versions: folio.activity.versionsSaved, notes: folio.activity.notesWritten })}
          </p>
        </div>

        <FolioAbout folio={folio} isOwner={isOwner} className="hidden lg:grid" />
      </Frame>
    </header>
  );
}

/**
 * Bio, disciplines, links and (for the owner) where to add work. Under the name on desktop; on phones it follows the
 * selected work (UX v3: a portfolio leads with the work), with the recorded-but-not-counted line that the phone
 * masthead leaves out.
 */
export async function FolioAbout({
  folio,
  isOwner,
  className,
  withActivity = false,
}: {
  folio: FolioDTO;
  isOwner: boolean;
  className?: string;
  /** Also say what is recorded but not counted (phones, where the masthead keeps only the standing). */
  withActivity?: boolean;
}) {
  if (!(folio.bio || folio.disciplines.length > 0 || folio.links.length > 0 || isOwner || withActivity)) return null;
  const t = await getTranslations("folio.masthead");
  const activity = withActivity
    ? t("notCounted", { versions: folio.activity.versionsSaved, notes: folio.activity.notesWritten })
    : null;
  return (
    // The caller sets display (one copy per breakpoint), so no two display utilities ever meet on one element.
    <div className={cx("grid-cols-1 gap-8 lg:col-span-12 lg:grid-cols-12", className ?? "grid")}>
      {activity ? <p className="text-body-sm text-ink-3">{activity}</p> : null}
      {folio.bio ? <p className="max-w-[62ch] text-body-md text-ink-2 lg:col-span-6">{folio.bio}</p> : null}
      {folio.disciplines.length > 0 ? (
        <div className="lg:col-span-3">
          <Eyebrow as="h2">{t("disciplines")}</Eyebrow>
          <p className="mt-2 text-body-sm text-ink">{folio.disciplines.join(" · ")}</p>
        </div>
      ) : null}
      <div className="flex flex-col gap-4 lg:col-span-3">
        {folio.links.length > 0 ? (
          <div>
            <Eyebrow as="h2">{t("links")}</Eyebrow>
            <ul className="mt-2 flex flex-col gap-1">
              {folio.links
                .flatMap((l) => {
                  const href = safeExternalUrl(l.url);
                  return href ? [{ ...l, href }] : [];
                })
                .map((l) => (
                  <li key={l.href}>
                    <a
                      href={l.href}
                      rel="noopener noreferrer nofollow"
                      target="_blank"
                      className="text-body-sm text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink"
                    >
                      {l.label}
                    </a>
                  </li>
                ))}
            </ul>
          </div>
        ) : null}
        {isOwner ? (
          <p className="text-body-sm text-ink-2">
            {t("own")}{" "}
            <Link href={routes.studio} className="text-ink underline underline-offset-4">
              {t("manage")}
            </Link>
          </p>
        ) : null}
      </div>
    </div>
  );
}
