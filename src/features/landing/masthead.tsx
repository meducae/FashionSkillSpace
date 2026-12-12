import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import type { PublicPieceDTO, VersionSummary } from "@/contracts/domain";
import { cx, DemoDataMark, Frame } from "@/features/shell/editorial";
import { getRoleLabels } from "@/features/shell/labels-server";
import { routes } from "@/features/shell/routes";
import { buttonStyles } from "@/ui/button-styles";

const CHAPTERS = ["create", "collaborate", "prove", "hired"] as const;

/**
 * The opening band, composed as an editorial cover (design-system "masthead" board): the condensed Didone masthead,
 * a mono issue line whose four verbs are the page's table of contents, then the thesis, a credits block taken from a
 * real signed-off piece, and (when imagery exists) a captioned photograph.
 */
export async function LandingMasthead({
  piece,
  versions,
  signedIn,
  figure,
}: {
  piece: PublicPieceDTO | null;
  versions: VersionSummary[];
  signedIn: boolean;
  figure?: React.ReactNode;
}) {
  const [t, tc, tm, roles, format] = await Promise.all([
    getTranslations("landing"),
    getTranslations("common"),
    getTranslations("landing.opening.manifesto"),
    getRoleLabels(),
    getFormatter(),
  ]);
  const parent = piece ? versions.find((v) => v.id === piece.version.parentId) ?? null : null;
  const short = (hash: string) => hash.slice(0, 7);

  return (
    <section aria-labelledby="landing-title" className="pt-6 lg:pt-8">
      <Frame>
        {/* The nameplate is fitted to the column like a printed masthead: size follows the container width
            (measured advance of "ATELIER 3D" in Noto Serif Display, extra-condensed light ≈ 4.19 em). */}
        <div className="[container-type:inline-size]">
          <h1
            id="landing-title"
            className="font-display font-light whitespace-nowrap font-stretch-extra-condensed text-[calc(100cqw/4.24)] leading-[0.8] tracking-[-0.005em]"
          >
            {tc("brand")}
          </h1>
        </div>
        <div className="mt-4 grid grid-cols-1 items-baseline gap-x-6 gap-y-1 border-y border-ink py-2 lg:grid-cols-3">
          <p className="font-mono text-label text-ink uppercase">{t("masthead.issue")}</p>
          <p className="font-mono text-label text-ink-2 uppercase lg:text-center">{t("masthead.dateline")}</p>
          <nav aria-label={t("chapters.label")} className="flex lg:justify-end">
            <ul className="flex flex-wrap gap-x-2 font-mono text-label text-ink uppercase">
              {CHAPTERS.map((c, i) => (
                <li key={c} className="inline-flex gap-2">
                  {i > 0 ? <span aria-hidden="true">·</span> : null}
                  <a href={`#${c}`} className="underline-offset-4 hover:underline">
                    {tm(c).replace(/\.$/, "")}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="grid grid-cols-1 gap-x-[var(--a-grid-gap)] gap-y-10 pt-7 pb-14 lg:grid-cols-12 lg:pt-8 lg:pb-20">
          <div className={cx(figure ? "lg:col-span-5" : "lg:col-span-6")}>
            <h2 className="font-display text-display-md font-light">{t("masthead.headline")}</h2>
            <p className="mt-5 max-w-[54ch] text-body-md text-ink-2">{t("opening.lede")}</p>
            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-4">
              <Link
                href={signedIn ? routes.studio : routes.signin}
                className={buttonStyles({ variant: "primary", size: "lg" })}
              >
                {signedIn ? t("opening.primarySignedIn") : t("opening.primary")}
              </Link>
              <Link
                href={routes.briefs}
                className="border-b border-ink pb-1 text-body-md text-ink transition-colors hover:border-accent hover:text-accent"
              >
                {t("opening.secondary")}
              </Link>
            </div>
          </div>

          <div
            className={cx(
              "border-line lg:border-l lg:pl-[var(--a-grid-gap)]",
              figure ? "lg:col-span-3" : "lg:col-span-5 lg:col-start-8",
            )}
          >
            {piece ? (
              <figure aria-labelledby="credits-title">
                <figcaption className="flex flex-wrap items-center gap-2">
                  <span id="credits-title" className="font-mono text-label text-ink-2 uppercase">
                    {t("masthead.creditsTitle", { piece: piece.design.title, number: piece.version.number })}
                  </span>
                  {piece.isSeed ? <DemoDataMark /> : null}
                </figcaption>
                <dl className="mt-4 flex flex-col gap-2.5">
                  {piece.credits.map((c) => (
                    <div key={`${c.user.id}-${c.role}`} className="grid grid-cols-[7.5rem_1fr] gap-3 text-body-sm">
                      <dt className="text-ink-2">{roles.short(c.role)}</dt>
                      <dd className="text-ink">
                        <Link href={routes.folio(c.user.handle)} className="hover:underline decoration-1 underline-offset-4">
                          {c.user.name}
                        </Link>
                        {c.contribution ? <span className="block text-ui-md text-ink-2">{c.contribution}</span> : null}
                      </dd>
                    </div>
                  ))}
                  {piece.approval ? (
                    <div className="grid grid-cols-[7.5rem_1fr] gap-3 text-body-sm">
                      <dt className="text-ink-2">{t("masthead.signoff")}</dt>
                      <dd className="text-ink">
                        <span aria-hidden="true" className="mr-1.5 inline-block size-1.5 -translate-y-px rounded-pill bg-accent" />
                        {piece.approval.reviewer.name}, {roles.short(piece.approval.reviewerRole)}
                        <span className="block font-mono text-ui-sm text-ink-2">
                          {format.dateTime(new Date(piece.approval.decidedAt), { dateStyle: "medium" })}
                        </span>
                      </dd>
                    </div>
                  ) : null}
                </dl>
                <p className="mt-5 font-mono text-ui-sm text-ink-2">
                  {parent
                    ? t("masthead.chain", { from: short(parent.hash), to: short(piece.version.hash) })
                    : t("masthead.chainRoot", { to: short(piece.version.hash) })}
                </p>
              </figure>
            ) : (
              <p className="text-body-sm text-ink-2">{t("masthead.noPiece")}</p>
            )}
          </div>

          {figure ? <div className="lg:col-span-4">{figure}</div> : null}
        </div>
      </Frame>
    </section>
  );
}
