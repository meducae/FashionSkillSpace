import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { BriefRow } from "@/features/discover/brief-row";
import { FilterBar } from "@/features/discover/filter-bar";
import { HouseList } from "@/features/discover/house-list";
import { discoverHref, filtersFor, parseDiscoverParams } from "@/features/discover/params";
import { PeopleLedger } from "@/features/discover/people-ledger";
import { PieceGrid } from "@/features/discover/piece-grid";
import { DiscoverSection, type SectionState } from "@/features/discover/section";
import { Backdrop } from "@/features/landing/backdrop";
import { campaignPhoto } from "@/features/landing/campaign";
import { listBrands, listBriefs, listPublicPieces, listTalent, type Result } from "@/features/shell/data";
import { Frame } from "@/features/shell/editorial";
import { routes } from "@/features/shell/routes";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("discover.meta");
  return { title: t("title"), description: t("description") };
}

const stateOf = <T,>(r: Result<T[]> | null): SectionState =>
  !r ? "empty" : !r.ok ? "error" : r.data.length === 0 ? "empty" : "ready";

export default async function DiscoverPage({ searchParams }: PageProps<"/discover">) {
  const params = parseDiscoverParams(await searchParams);
  const { view } = params;
  const use = filtersFor(view);
  const showAll = view === "all";
  const want = {
    briefs: showAll || view === "briefs",
    pieces: showAll || view === "pieces",
    people: showAll || view === "people",
    houses: showAll || view === "houses",
  };

  const [t, briefs, pieces, people, houses, allPieces] = await Promise.all([
    getTranslations("discover"),
    want.briefs ? listBriefs({ status: ["open"], role: use.role ? (params.role ?? undefined) : undefined }) : null,
    want.pieces
      ? listPublicPieces({ category: use.category ? (params.category ?? undefined) : undefined })
      : null,
    want.people
      ? listTalent({
          role: use.role ? (params.role ?? undefined) : undefined,
          skill: use.skill ? (params.skill ?? undefined) : undefined,
        })
      : null,
    want.houses ? listBrands() : null,
    // Categories for the garment filter come from what is actually published.
    use.category ? listPublicPieces({}) : null,
  ]);

  const piecesByRole =
    pieces?.ok && params.role && use.role
      ? { ok: true as const, data: pieces.data.filter((p) => p.credits.some((c) => c.role === params.role)) }
      : pieces;
  const categories =
    allPieces?.ok ? [...new Set(allPieces.data.map((p) => p.design.category))].sort((a, b) => a.localeCompare(b)) : [];
  const retry = t("sections.retry");
  const raincoat = campaignPhoto("redRaincoat");

  return (
    <>
      {/* About a third of a phone screen: the atmosphere, then the tabs and the first work in the first screen. */}
      <header className="relative isolate flex min-h-[34svh] items-end sm:min-h-[40svh] lg:min-h-[46svh]">
        {raincoat ? (
          <Backdrop
            photo={raincoat}
            position="74% 50%"
            positionLg="50% 20%"
            shade="linear-gradient(90deg, rgb(11 12 14 / 0.88) 0%, rgb(11 12 14 / 0.4) 50%, rgb(11 12 14 / 0.12) 100%), linear-gradient(0deg, rgb(11 12 14 / 0.92) 0%, transparent 45%)"
          />
        ) : null}
        <Frame className="w-full pt-12 pb-8 lg:pt-16 lg:pb-14">
          <h1 className="max-w-[16ch] font-display text-display-md font-bold text-balance sm:text-display-lg">
            {t("header.title")}
          </h1>
        </Frame>
      </header>

      <FilterBar params={params} categories={categories} />

      <Frame>
        {want.briefs ? (
          <DiscoverSection
            id="briefs"
            title={t("sections.briefs.title")}
            all={showAll ? { href: discoverHref({ ...params, view: "briefs" }), label: t("sections.briefs.all") } : null}
            state={stateOf(briefs)}
            emptyText={t("sections.briefs.empty")}
            errorText={t("sections.briefs.error")}
            retryLabel={retry}
          >
            <div className="border-t border-line">
              {briefs?.ok
                ? (showAll ? briefs.data.slice(0, 4) : briefs.data).map((b) => <BriefRow key={b.id} brief={b} />)
                : null}
            </div>
          </DiscoverSection>
        ) : null}

        {want.pieces ? (
          <DiscoverSection
            id="pieces"
            title={t("sections.pieces.title")}
            all={showAll ? { href: discoverHref({ ...params, view: "pieces" }), label: t("sections.pieces.all") } : null}
            action={{ href: routes.create, label: t("sections.pieces.create") }}
            state={stateOf(piecesByRole)}
            emptyText={t("sections.pieces.empty")}
            errorText={t("sections.pieces.error")}
            retryLabel={retry}
          >
            {piecesByRole?.ok ? <PieceGrid pieces={piecesByRole.data} limit={showAll ? 8 : undefined} /> : null}
          </DiscoverSection>
        ) : null}

        {want.people ? (
          <DiscoverSection
            id="people"
            title={t("sections.people.title")}
            lede={t("sections.people.lede")}
            all={showAll ? { href: discoverHref({ ...params, view: "people" }), label: t("sections.people.all") } : null}
            state={stateOf(people)}
            emptyText={t("sections.people.empty")}
            errorText={t("sections.people.error")}
            retryLabel={retry}
          >
            {people?.ok ? <PeopleLedger people={people.data} limit={showAll ? 6 : undefined} /> : null}
          </DiscoverSection>
        ) : null}

        {want.houses ? (
          <DiscoverSection
            id="houses"
            title={t("sections.houses.title")}
            state={stateOf(houses)}
            emptyText={t("sections.houses.empty")}
            errorText={t("sections.houses.error")}
            retryLabel={retry}
          >
            {houses?.ok ? <HouseList houses={houses.data} /> : null}
          </DiscoverSection>
        ) : null}
      </Frame>
    </>
  );
}
