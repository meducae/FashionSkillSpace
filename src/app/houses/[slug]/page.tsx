import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { BriefRow } from "@/features/discover/brief-row";
import { PieceGrid } from "@/features/discover/piece-grid";
import { DiscoverSection } from "@/features/discover/section";
import { PaletteStrip } from "@/features/house/palette";
import { getBrandBySlug, listBriefs, listPublicPieces } from "@/features/shell/data";
import { DemoDataMark, Eyebrow, Frame } from "@/features/shell/editorial";
import { Monogram } from "@/features/shell/monogram";
import { RetryButton } from "@/features/shell/retry-button";
import { routes, safeExternalUrl } from "@/features/shell/routes";
import { StatusPage } from "@/features/shell/status-page";
import { getPublicViewer } from "@/features/shell/viewer";

export async function generateMetadata({ params }: PageProps<"/houses/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const [t, house] = await Promise.all([getTranslations("house.house"), getBrandBySlug(slug)]);
  if (!house.ok || !house.data) return {};
  return { title: house.data.name, description: t("metaDescription", { name: house.data.name }) };
}

export default async function HousePage({ params }: PageProps<"/houses/[slug]">) {
  const { slug } = await params;
  const [t, ts, houseResult, viewer] = await Promise.all([
    getTranslations("house.house"),
    getTranslations("shell.error"),
    getBrandBySlug(slug),
    getPublicViewer(),
  ]);
  if (!houseResult.ok) {
    return (
      <>
        <StatusPage eyebrow={t("eyebrow")} title={t("briefs.error")} body={ts("body")} actions={[]} aside={<RetryButton label={t("retry")} />} />
      </>
    );
  }
  const house = houseResult.data;
  if (!house) notFound();

  const isRep = !!viewer && viewer.brandIds.includes(house.id);
  const [briefs, pieces] = await Promise.all([
    listBriefs({ brandIds: [house.id], status: isRep ? ["draft", "open", "reviewing", "closed"] : ["open", "reviewing", "closed"] }),
    listPublicPieces({ brandId: house.id, limit: 8 }),
  ]);
  const { identity } = house;

  return (
    <>
      <header className="border-b border-line">
        <PaletteStrip palette={identity.palette} size="band" />
        <Frame className="grid grid-cols-1 gap-x-6 gap-y-10 pt-10 pb-14 lg:grid-cols-12 lg:pt-14">
          <div className="lg:col-span-8">
            <p className="flex flex-wrap items-center gap-3">
              <Eyebrow as="span">{t("eyebrow")}</Eyebrow>
              {house.city ? <span className="font-mono text-label text-ink-2 uppercase">{house.city}</span> : null}
              {house.isSeed ? <DemoDataMark /> : null}
            </p>
            <h1 className="mt-5 font-display text-display-2xl">{house.name}</h1>
            {house.about ? <p className="mt-8 max-w-[62ch] text-body-lg text-ink-2">{house.about}</p> : null}
            {safeExternalUrl(house.website) ? (
              <p className="mt-4 text-body-sm">
                <span className="text-ink-2">{t("website")}: </span>
                <a
                  href={safeExternalUrl(house.website)!}
                  rel="noopener noreferrer nofollow"
                  target="_blank"
                  className="text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink"
                >
                  {house.website!.replace(/^https?:\/\//, "")}
                </a>
              </p>
            ) : null}
          </div>
          <aside aria-labelledby="identity-title" className="flex flex-col gap-6 lg:col-span-4 lg:pt-14">
            <h2 id="identity-title" className="font-mono text-label text-ink-2 uppercase">
              {t("identity.title")}
            </h2>
            {identity.palette.length > 0 ? <PaletteStrip palette={identity.palette} size="sm" /> : null}
            {identity.values.length > 0 ? (
              <div>
                <p className="font-mono text-label text-ink-2 uppercase">{t("identity.values")}</p>
                <p className="mt-1.5 font-display text-display-xs">{identity.values.join(" · ")}</p>
              </div>
            ) : null}
            {identity.voice ? (
              <div>
                <p className="font-mono text-label text-ink-2 uppercase">{t("identity.voice")}</p>
                <p className="mt-1.5 text-body-sm text-ink">{identity.voice}</p>
              </div>
            ) : null}
            {identity.references.length > 0 ? (
              <div>
                <p className="font-mono text-label text-ink-2 uppercase">{t("identity.references")}</p>
                <p className="mt-1.5 text-body-sm text-ink-2">{identity.references.join(" · ")}</p>
              </div>
            ) : null}
          </aside>
        </Frame>
      </header>

      <Frame>
        <DiscoverSection
          id="house-briefs"
          title={t("briefs.title")}
          state={!briefs.ok ? "error" : briefs.data.length === 0 ? "empty" : "ready"}
          emptyText={t("briefs.empty")}
          errorText={t("briefs.error")}
          retryLabel={t("retry")}
        >
          <div className="border-t border-line">
            {briefs.ok ? briefs.data.map((b, i) => <BriefRow key={b.id} brief={b} index={i} />) : null}
          </div>
        </DiscoverSection>

        <DiscoverSection
          id="house-work"
          title={t("work.title")}
          lede={t("work.lede")}
          state={!pieces.ok ? "error" : pieces.data.length === 0 ? "empty" : "ready"}
          emptyText={t("work.empty")}
          errorText={t("work.error")}
          retryLabel={t("retry")}
          className="border-t border-line"
        >
          {pieces.ok ? <PieceGrid pieces={pieces.data} /> : null}
        </DiscoverSection>

        <section aria-labelledby="house-team-title" className="border-t border-line py-12 lg:py-16">
          <h2 id="house-team-title" className="font-display text-display-md">
            {t("team.title", { house: house.name })}
          </h2>
          <p className="mt-2 max-w-[60ch] text-body-sm text-ink-2">{t("team.lede")}</p>
          {house.members.length === 0 ? (
            <p className="mt-6 border-t border-line py-8 text-body-sm text-ink-2">{t("team.empty")}</p>
          ) : (
            <ul className="mt-6 grid grid-cols-1 border-t border-line sm:grid-cols-2 lg:grid-cols-3">
              {house.members.map((m) => (
                <li key={m.user.id} className="flex items-center gap-4 border-b border-line py-5 sm:pr-6">
                  <Monogram name={m.user.name} avatarUrl={m.user.avatarUrl} size={44} />
                  <div className="min-w-0">
                    <Link href={routes.folio(m.user.handle)} className="font-display text-display-xs hover:underline decoration-1 underline-offset-[5px]">
                      {m.user.name}
                    </Link>
                    <p className="text-ui-md text-ink-2">{m.title}</p>
                  </div>
                  {m.user.isSeed ? <DemoDataMark className="ml-auto" /> : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      </Frame>
    </>
  );
}
