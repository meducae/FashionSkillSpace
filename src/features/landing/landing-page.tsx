/**
 * The public landing, composed as an editorial issue (design-system "Paper, Ink & Studio"):
 * masthead → the signature sequence (paper into studio) → four chapters, each with a live product moment →
 * the workflow → the problem as the research states it (attributed claims) → who it is for → recent work → closing.
 */
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { BriefRow } from "@/features/discover/brief-row";
import { PieceGrid } from "@/features/discover/piece-grid";
import { getFeaturedEvidence, listBriefs, listDesignVersions, listPublicPieces } from "@/features/shell/data";
import { cx, Frame } from "@/features/shell/editorial";
import { routes } from "@/features/shell/routes";
import { getPublicViewer } from "@/features/shell/viewer";
import { buttonStyles } from "@/ui/button-styles";
import { IssueLine } from "./issue-line";
import { LandingMasthead } from "./masthead";
import { EditorialFigure } from "./imagery";
import { EvidenceMoment, VersionTrail } from "./moments";
import { Reveal } from "./reveal";
import { Workflow } from "./workflow";

const STEPS = ["brief", "plan", "piece", "versions", "signoff", "evidence", "hired"] as const;
const SEQUENCE = ["image", "pattern", "piece", "atelier"] as const;
const CLAIMS = ["employers", "connected", "samples", "authorship", "uzbekistan"] as const;
const AUDIENCES = [
  { key: "talent", href: routes.signup },
  { key: "houses", href: routes.briefs },
  { key: "educators", href: `${routes.signup}?role=mentor` },
] as const;

const linkUnderline =
  "border-b border-ink pb-0.5 text-body-md text-ink transition-colors hover:border-accent hover:text-accent";

function Chapter({
  id,
  issue,
  numeral,
  verb,
  title,
  body,
  children,
  figure,
  flip = false,
}: {
  figure?: React.ReactNode;
  id: string;
  issue: string;
  numeral: string;
  verb: string;
  title: string;
  body: string;
  children: React.ReactNode;
  flip?: boolean;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-20 pt-14 pb-10 lg:pt-20 lg:pb-14">
      <Frame>
        <IssueLine aside={verb}>{issue}</IssueLine>
        <Reveal className="mt-8 grid grid-cols-1 gap-x-[var(--a-grid-gap)] gap-y-12 lg:mt-12 lg:grid-cols-12">
          <div className={cx("lg:col-span-5", flip && "lg:order-2 lg:col-start-8")}>
            <p data-reveal aria-hidden="true" className="font-display font-light font-stretch-extra-condensed text-display-xl text-ink-2">
              {numeral}
            </p>
            <h2 id={`${id}-title`} data-reveal className="mt-2 font-display text-display-md font-light text-balance">
              {title}
            </h2>
            <p data-reveal className="mt-5 max-w-[50ch] text-body-lg text-ink-2">
              {body}
            </p>
            {figure ? (
              <div data-reveal className="mt-10 max-w-[26rem]">
                {figure}
              </div>
            ) : null}
          </div>
          <div data-reveal className={cx("lg:col-span-6", flip ? "lg:order-1 lg:col-start-1" : "lg:col-start-7")}>
            {children}
          </div>
        </Reveal>
      </Frame>
    </section>
  );
}

export async function LandingPage() {
  const [t, viewer, briefs, pieces] = await Promise.all([
    getTranslations("landing"),
    getPublicViewer(),
    listBriefs({ status: ["open"], limit: 3 }),
    listPublicPieces({ limit: 8 }),
  ]);
  const featured = pieces.ok ? (pieces.data[0] ?? null) : null;
  const [versions, evidence] = await Promise.all([
    featured ? listDesignVersions(featured.design.id) : null,
    getFeaturedEvidence(featured),
  ]);
  const versionList = versions?.ok ? versions.data : [];
  const issue = (n: number, title: string) => t("issue", { n: String(n).padStart(2, "0"), title });

  return (
    <>
      <LandingMasthead
        piece={featured}
        versions={versionList}
        signedIn={!!viewer}
        failed={!pieces.ok}
        figure={<EditorialFigure image="robeIkat" sizes="(min-width: 1024px) 30vw, 100vw" aspect="4 / 5" position="center 28%" priority />}
      />

      {/* Paper → studio: the band turns into the neutral atelier surface (design-system §1, the signature transition).
          The interactive 3D sequence (@/three/landing, LandingSequenceProps) mounts into this band when it ships. */}
      <section id="sequence" aria-labelledby="sequence-title" data-surface="atelier" className="bg-bg text-ink">
        <Frame className="grid grid-cols-1 gap-x-[var(--a-grid-gap)] gap-y-12 py-16 lg:grid-cols-12 lg:py-24">
          <div className="flex flex-col lg:col-span-6">
            <h2 id="sequence-title" className="font-display text-display-lg font-light font-stretch-condensed text-balance">
              {t("sequence.title")}
            </h2>
            <Reveal className="mt-10 grid grid-cols-1 gap-x-[var(--a-grid-gap)] gap-y-8 sm:grid-cols-2 lg:mt-14">
              {SEQUENCE.map((step, i) => (
                <div key={step} data-reveal className="border-t border-line-strong pt-3">
                  <p className="font-mono text-label text-ink-2 uppercase">{String(i + 1).padStart(2, "0")}</p>
                  <p className="mt-2 font-display text-display-sm">{t(`sequence.steps.${step}.name`)}</p>
                  <p className="mt-2 max-w-[34ch] text-body-sm text-ink-2">{t(`sequence.steps.${step}.body`)}</p>
                </div>
              ))}
            </Reveal>
          </div>
          <div className="lg:col-span-5 lg:col-start-8">
            <EditorialFigure image="ensembleIkat" tone="studio" aspect="1 / 1" position="center 35%" sizes="(min-width: 1024px) 38vw, 100vw" />
          </div>
        </Frame>
      </section>

      <Chapter
        id="create"
        issue={issue(2, t("chapters.create.verb"))}
        numeral={t("chapters.create.numeral")}
        verb={`${t("chapters.create.numeral")} / IV`}
        title={t("chapters.create.title")}
        body={t("chapters.create.body")}
      >
        <EditorialFigure image="coatChoga" sizes="(min-width: 1024px) 45vw, 100vw" className="mb-8" />
        <ol className="border-t border-ink">
          {(["formats", "fabrics", "notes"] as const).map((k, i) => (
            <li key={k} className="grid grid-cols-[3rem_1fr] border-b border-line py-5">
              <span className="font-mono text-ui-md text-ink-2">{String(i + 1).padStart(2, "0")}</span>
              <span className="font-display text-display-xs">{t(`chapters.create.points.${k}`)}</span>
            </li>
          ))}
        </ol>
      </Chapter>

      <Chapter
        id="collaborate"
        issue={issue(3, t("chapters.collaborate.verb"))}
        numeral={t("chapters.collaborate.numeral")}
        verb={`${t("chapters.collaborate.numeral")} / IV`}
        title={t("chapters.collaborate.title")}
        body={t("chapters.collaborate.body")}
        flip
      >
        <p className="mb-3 font-mono text-label text-ink-2 uppercase">{t("chapters.collaborate.momentLabel")}</p>
        <VersionTrail piece={featured} versions={versionList} />
      </Chapter>

      <Chapter
        id="prove"
        issue={issue(4, t("chapters.prove.verb"))}
        numeral={t("chapters.prove.numeral")}
        verb={`${t("chapters.prove.numeral")} / IV`}
        title={t("chapters.prove.title")}
        body={t("chapters.prove.body")}
        figure={<EditorialFigure image="vestEmbroidered" aspect="4 / 5" sizes="(min-width: 1024px) 26rem, 100vw" />}
      >
        <dl className="grid grid-cols-1 border-t border-ink sm:grid-cols-2">
          <div className="border-b border-line py-4 sm:border-r sm:pr-6">
            <dt className="font-mono text-label text-ink uppercase">{t("chapters.prove.counted")}</dt>
            <dd className="mt-2 font-display text-display-xs">{t("chapters.prove.countedItems")}</dd>
          </div>
          <div className="border-b border-line py-4 sm:pl-6">
            <dt className="font-mono text-label text-ink-2 uppercase">{t("chapters.prove.notCounted")}</dt>
            <dd className="mt-2 font-display text-display-xs text-ink-2 line-through decoration-1">
              {t("chapters.prove.notCountedItems")}
            </dd>
          </div>
        </dl>
        <p className="mt-10 mb-3 font-mono text-label text-ink-2 uppercase">{t("chapters.prove.momentLabel")}</p>
        <EvidenceMoment evidence={evidence.ok ? evidence.data : null} />
      </Chapter>

      <Chapter
        id="hired"
        issue={issue(5, t("chapters.hired.verb"))}
        numeral={t("chapters.hired.numeral")}
        verb={`${t("chapters.hired.numeral")} / IV`}
        title={t("chapters.hired.title")}
        body={t("chapters.hired.body")}
        flip
      >
        <div className="flex items-baseline justify-between gap-4 border-t border-ink pt-2.5">
          <p className="font-mono text-label text-ink uppercase">{t("live.briefs")}</p>
          <Link href={routes.briefs} className="font-mono text-label text-ink uppercase underline-offset-4 hover:underline">
            {t("live.briefsAll")} →
          </Link>
        </div>
        {!briefs.ok ? (
          <p role="alert" className="py-6 text-body-sm text-ink-2">
            {t("live.error")}
          </p>
        ) : briefs.data.length === 0 ? (
          <p className="py-6 text-body-sm text-ink-2">{t("live.briefsEmpty")}</p>
        ) : (
          <div>
            {briefs.data.map((b) => (
              <BriefRow key={b.id} brief={b} layout="stack" />
            ))}
          </div>
        )}
      </Chapter>

      <section aria-labelledby="flow-title" className="pt-16 pb-20 lg:pt-24">
        <Frame>
          <IssueLine>{issue(6, t("flow.eyebrow"))}</IssueLine>
          <h2 id="flow-title" className="mt-8 max-w-[22ch] font-display text-display-lg font-light text-balance">
            {t("flow.title")}
          </h2>
          <div className="mt-12">
            <Workflow
              steps={STEPS.map((s) => ({ key: s, name: t(`flow.steps.${s}.name`), body: t(`flow.steps.${s}.body`) }))}
            />
          </div>
        </Frame>
      </section>

      <section aria-labelledby="research-title" className="border-t border-ink bg-surface pt-16 pb-20 lg:pt-24">
        <Frame>
          <IssueLine>{issue(7, t("research.eyebrow"))}</IssueLine>
          <div className="mt-8 grid grid-cols-1 gap-x-[var(--a-grid-gap)] gap-y-6 lg:grid-cols-12">
            <h2 id="research-title" className="font-display text-display-lg font-light text-balance lg:col-span-7">
              {t("research.title")}
            </h2>
            <p className="max-w-[52ch] text-body-md text-ink-2 lg:col-span-5 lg:self-end">{t("research.lede")}</p>
          </div>
          <ol className="mt-12 border-t border-ink">
            {CLAIMS.map((c) => (
              <li key={c} className="grid grid-cols-1 gap-x-[var(--a-grid-gap)] gap-y-3 border-b border-line py-8 lg:grid-cols-12">
                <p className="font-display font-light font-stretch-extra-condensed text-display-xl leading-none lg:col-span-3">
                  {t(`research.claims.${c}.figure`)}
                </p>
                <div className="lg:col-span-5">
                  <p className="text-body-lg text-ink">{t(`research.claims.${c}.claim`)}</p>
                  <p className="mt-3 font-mono text-ui-sm text-ink-2">{t(`research.claims.${c}.source`)}</p>
                </div>
                <div className="lg:col-span-4 lg:border-l lg:border-line lg:pl-[var(--a-grid-gap)]">
                  <p className="font-mono text-label text-ink-2 uppercase">{t("research.responseLabel")}</p>
                  <p className="mt-2 text-body-md text-ink">{t(`research.claims.${c}.response`)}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-6 max-w-[80ch] font-mono text-ui-sm text-ink-2">{t("research.disclaimer")}</p>
        </Frame>
      </section>

      <section aria-labelledby="audiences-title" className="pt-16 pb-16 lg:pt-24">
        <Frame>
          <IssueLine>{issue(8, t("audiences.eyebrow"))}</IssueLine>
          <h2 id="audiences-title" className="mt-8 font-display text-display-lg font-light">
            {t("audiences.title")}
          </h2>
          <ul className="mt-10 border-t border-ink">
            {AUDIENCES.map(({ key, href }) => (
              <li key={key} className="grid grid-cols-1 gap-x-[var(--a-grid-gap)] gap-y-3 border-b border-line py-8 lg:grid-cols-12 lg:items-baseline">
                <h3 className="font-display text-display-md font-light lg:col-span-4">{t(`audiences.${key}.name`)}</h3>
                <div className="lg:col-span-5">
                  <p className="font-mono text-label text-ink-2 uppercase">{t(`audiences.${key}.who`)}</p>
                  <p className="mt-2 text-body-md text-ink">{t(`audiences.${key}.body`)}</p>
                </div>
                <p className="lg:col-span-3 lg:text-right">
                  <Link href={href} className={linkUnderline}>
                    {t(`audiences.${key}.cta`)}
                  </Link>
                </p>
              </li>
            ))}
          </ul>
        </Frame>
      </section>

      {pieces.ok && pieces.data.length > 0 ? (
        <section aria-labelledby="recent-title" className="pt-8 pb-16 lg:pb-24">
          <Frame>
            <IssueLine
              aside={
                <Link href={`${routes.discover}?view=pieces`} className="underline-offset-4 hover:underline">
                  {t("live.piecesAll")} →
                </Link>
              }
            >
              {issue(9, t("live.eyebrow"))}
            </IssueLine>
            <h2 id="recent-title" className="mt-8 mb-10 font-display text-display-lg font-light">
              {t("live.pieces")}
            </h2>
            <PieceGrid pieces={pieces.data} limit={4} />
          </Frame>
        </section>
      ) : null}

      <section aria-labelledby="closing-title" className="border-t border-ink pt-16 pb-24 lg:pt-24">
        <Frame className="grid grid-cols-1 gap-x-[var(--a-grid-gap)] gap-y-8 lg:grid-cols-12 lg:items-end">
          <h2 id="closing-title" className="font-display text-display-xl font-light font-stretch-condensed lg:col-span-7">
            {t("closing.title")}
          </h2>
          <div className="lg:col-span-5">
            <p className="max-w-[46ch] text-body-lg text-ink-2">{t("closing.body")}</p>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
              <Link href={viewer ? routes.studio : routes.signin} className={buttonStyles({ variant: "primary", size: "lg" })}>
                {viewer ? t("opening.primarySignedIn") : t("closing.primary")}
              </Link>
              <Link href={routes.discover} className={linkUnderline}>
                {t("closing.secondary")}
              </Link>
            </div>
          </div>
        </Frame>
      </section>
    </>
  );
}
