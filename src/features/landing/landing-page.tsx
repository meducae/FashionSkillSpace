/**
 * The public landing v2 (redesign brief §09, copy-v2 §2): a compact campaign in six movements —
 * hero (one action) → the interactive 3D garment (mounts when the engine ships) → what is in the studio now (real
 * briefs and signed-off pieces) → collaboration (a real version trail) → evidence (a real verified item, on the
 * editorial mist surface) → the studio entry, set large. Every moment is live data; seeded records say "Demo" once.
 */
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import type { CSSProperties, ReactNode } from "react";
import { BriefRow } from "@/features/discover/brief-row";
import { PieceGrid } from "@/features/discover/piece-grid";
import {
  getBrief,
  getFeaturedEvidence,
  getVersionDetail,
  libraryGarmentId,
  listBriefs,
  listDesignVersions,
  listPublicPieces,
} from "@/features/shell/data";
import { Frame } from "@/features/shell/editorial";
import { VIEWER_READY } from "@/features/shell/engine";
import { routes } from "@/features/shell/routes";
import { getPublicViewer } from "@/features/shell/viewer";
import { Icon } from "@/icons";
import { buttonStyles } from "@/ui/button-styles";
import { Backdrop } from "./backdrop";
import { campaignCutout, campaignPhoto } from "./campaign";
import { bandFabrics } from "./fabrics";
import { GarmentBand } from "./garment-band";
import { Hero } from "./hero";
import { EvidenceMoment, VersionTrail } from "./moments";

// Display headings never hyphenate (identity, design-system §3): columns are sized so every locale's longest word fits.
// Below 360 px a step down, so the longest ru/uz words ("Подтверждения") fit a 320 px phone.
const sectionTitle = "font-display text-display-md font-bold text-balance hyphens-manual xl:text-display-lg max-[359px]:text-display-sm";
const quietLink =
  "inline-flex items-center gap-1.5 rounded-control text-ui-md text-ink-2 transition-colors hover:text-ink outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-solid focus-visible:outline-focus";

function SubHead({ id, title, href, all }: { id: string; title: string; href: string; all: string }) {
  return (
    <div className="mb-6 flex items-baseline justify-between gap-4">
      <h3 id={id} className="text-ui-lg font-medium text-ink">
        {title}
      </h3>
      <Link href={href} className={quietLink} aria-label={`${all} — ${title}`}>
        {all}
        <Icon name="arrow-right" size={16} />
      </Link>
    </div>
  );
}

function Band({
  id,
  title,
  line,
  children,
  surface,
  backdrop,
  wideTitle = false,
  aside,
}: {
  id: string;
  title: string;
  line: string;
  children: ReactNode;
  surface?: "editorial";
  backdrop?: ReactNode;
  /** A 7-column title for headings with long words («Подтверждения,» at display size). */
  wideTitle?: boolean;
  /** One more line and action under the band's line (e.g. the house path in the proof band). */
  aside?: ReactNode;
}) {
  return (
    <section aria-labelledby={id} data-surface={surface} className={surface ? "bg-bg text-ink" : "relative isolate"}>
      {backdrop}
      <Frame className="grid grid-cols-1 gap-x-[var(--a-grid-gap)] gap-y-12 py-20 lg:grid-cols-12 lg:py-32">
        <div className={wideTitle ? "lg:col-span-7" : "lg:col-span-5"}>
          <h2 id={id} className={sectionTitle}>
            {title}
          </h2>
          <p className="mt-6 max-w-[38ch] text-body-lg text-ink-2">{line}</p>
          {aside}
        </div>
        <div className={wideTitle ? "lg:col-span-5 lg:col-start-8" : "lg:col-span-6 lg:col-start-7"}>{children}</div>
      </Frame>
    </section>
  );
}

export async function LandingPage() {
  const [t, locale, viewer, briefs, pieces] = await Promise.all([
    getTranslations("landing"),
    getLocale(),
    getPublicViewer(),
    listBriefs({ status: ["open"], limit: 3 }),
    listPublicPieces({ limit: 8 }),
  ]);
  const featured = pieces.ok ? (pieces.data[0] ?? null) : null;
  const [versions, evidence, featuredBrief, featuredDetail] = await Promise.all([
    featured ? listDesignVersions(featured.design.id) : null,
    getFeaturedEvidence(featured),
    featured?.brief ? getBrief(featured.brief.id) : null,
    featured ? getVersionDetail(featured.version.id) : null,
  ]);
  // The library garment under the featured piece, so "Make this garment" opens the builder on it.
  const baseAssetId = featuredDetail?.ok ? featuredDetail.data?.state?.base.assetId : undefined;
  const library = baseAssetId ? await libraryGarmentId(baseAssetId) : null;
  const garmentId = library?.ok ? library.data : null;
  // The garment band's colours are the brief's own palette (named by the house), never invented swatches.
  const identity = featuredBrief?.ok ? featuredBrief.data?.identity : undefined;
  const bandColours = (identity?.palette ?? []).map((hex, i) => ({ hex, name: identity?.paletteNames?.[i]?.trim() || null }));
  const beats = t("hero.headline").split(/(?<=[.!?])\s+/).filter(Boolean);
  const making = campaignPhoto("handsMachine");
  const smoke = campaignPhoto("ruffledSleeves");

  return (
    <>
      <Hero
        beats={beats}
        line={t("hero.line")}
        cta={t("hero.cta")}
        href={routes.create}
        subject={campaignCutout("sculptedPinstripe")}
      />

      {VIEWER_READY && featured ? (
        <GarmentBand
          versionId={featured.version.id}
          fabrics={bandFabrics(locale)}
          colours={bandColours}
          title={t("garment.title")}
          fabricLabel={t("garment.fabricLabel")}
          colourLabel={t("garment.colourLabel")}
          openLabel={t("garment.open")}
          garmentId={garmentId}
          viewerLabel={t("garment.viewerLabel")}
        />
      ) : null}

      <section aria-labelledby="now-title">
        <Frame className="py-20 lg:py-32">
          <h2 id="now-title" className={sectionTitle}>
            {t("now.title")}
          </h2>
          <div className="mt-14 grid grid-cols-1 gap-x-[var(--a-grid-gap)] gap-y-16 lg:grid-cols-12">
            <section aria-labelledby="now-briefs" className="lg:order-2 lg:col-span-4 lg:col-start-9">
              <SubHead id="now-briefs" title={t("now.briefs")} href={routes.briefs} all={t("now.all")} />
              {!briefs.ok ? (
                <p role="alert" className="text-body-md text-ink-2">
                  {t("live.error")}
                </p>
              ) : briefs.data.length === 0 ? (
                <p className="text-body-md text-ink-2">{t("live.briefsEmpty")}</p>
              ) : (
                <ul className="flex flex-col">
                  {briefs.data.map((b) => (
                    <li key={b.id}>
                      <BriefRow brief={b} layout="stack" />
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section aria-labelledby="now-pieces" className="lg:order-1 lg:col-span-7">
              <SubHead id="now-pieces" title={t("now.pieces")} href={routes.discover} all={t("now.all")} />
              {!pieces.ok ? (
                <p role="alert" className="text-body-md text-ink-2">
                  {t("live.error")}
                </p>
              ) : pieces.data.length === 0 ? (
                <p className="text-body-md text-ink-2">{t("live.piecesEmpty")}</p>
              ) : (
                <PieceGrid pieces={pieces.data} limit={3} layout="row" />
              )}
            </section>
          </div>
        </Frame>
      </section>

      <Band
        id="together-title"
        title={t("together.title")}
        line={t("together.line")}
        backdrop={
          making ? (
            <Backdrop
              photo={making}
              position="55% 55%"
              shade="linear-gradient(90deg, rgb(11 12 14 / 0.94) 0%, rgb(11 12 14 / 0.82) 42%, rgb(11 12 14 / 0.6) 100%)"
            />
          ) : null
        }
      >
        <VersionTrail piece={featured} versions={versions?.ok ? versions.data : []} />
      </Band>

      <Band
        id="proof-title"
        title={t("proof.title")}
        line={t("proof.line")}
        surface="editorial"
        wideTitle
        aside={
          // Houses read the landing too (C6): one line, one secondary action — straight to the brief writer.
          <div className="mt-10 flex flex-col items-start gap-4 border-t border-line pt-6">
            <p className="max-w-[44ch] text-body-md text-ink-2">{t("proof.houses")}</p>
            <Link
              href={viewer ? routes.studioNewBrief : `${routes.signin}?next=${encodeURIComponent(routes.studioNewBrief)}`}
              className={buttonStyles({ variant: "secondary", size: "md" })}
              style={{ "--ui-r-button": "var(--radius-pill)" } as CSSProperties}
            >
              {t("proof.housesCta")}
            </Link>
          </div>
        }
      >
        {evidence.ok ? (
          <EvidenceMoment evidence={evidence.data} />
        ) : (
          <p role="alert" className="text-body-md text-ink-2">
            {t("live.error")}
          </p>
        )}
      </Band>

      <section aria-label={t("entry.cta")} className="relative isolate flex min-h-[70svh] items-end">
        {smoke ? (
          <Backdrop
            photo={smoke}
            position="30% 50%"
            shade="linear-gradient(270deg, rgb(11 12 14 / 0.88) 0%, rgb(11 12 14 / 0.45) 50%, rgb(11 12 14 / 0.2) 100%), linear-gradient(0deg, rgb(11 12 14 / 0.75) 0%, transparent 55%)"
          />
        ) : null}
        <Frame className="w-full py-16 lg:py-24">
          <Link
            href={routes.create}
            className="group ml-auto flex w-fit items-center gap-6 rounded-control text-right font-display font-extrabold text-ink uppercase outline-none focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-solid focus-visible:outline-focus"
            style={{ fontSize: "min(10vw, 9rem)", lineHeight: 0.9, letterSpacing: "-0.03em", fontStretch: "118%" }}
          >
            <span>{t("entry.cta")}</span>
            <Icon
              name="arrow-right"
              size={32}
              className="size-[0.7em] shrink-0 transition-transform duration-300 group-hover:translate-x-3 motion-reduce:transition-none"
            />
          </Link>
        </Frame>
      </section>
    </>
  );
}
