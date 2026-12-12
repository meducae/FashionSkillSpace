import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { BriefRow } from "@/features/discover/brief-row";
import { FilterBar } from "@/features/discover/filter-bar";
import { HouseList } from "@/features/discover/house-list";
import { discoverHref, filtersFor, parseDiscoverParams } from "@/features/discover/params";
import { PeopleLedger } from "@/features/discover/people-ledger";
import { PieceGrid } from "@/features/discover/piece-grid";
import { DiscoverSection, type SectionState } from "@/features/discover/section";
import { listBrands, listBriefs, listPublicPieces, listTalent, type Result } from "@/features/shell/data";
import { Eyebrow, Frame } from "@/features/shell/editorial";
import { VIEWER_READY } from "@/features/shell/engine";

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

  return (
    <>
      <Frame className="pt-10 pb-8 lg:pt-14 lg:pb-10">
        <Eyebrow>{t("header.eyebrow")}</Eyebrow>
        <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-end">
          <h1 className="font-display text-display-lg text-balance lg:col-span-8">{t("header.title")}</h1>
          <p className="max-w-[44ch] text-body-md text-ink-2 lg:col-span-4">{t("header.lede")}</p>
        </div>
      </Frame>

      <FilterBar params={params} categories={categories} />

      <Frame>
        {want.briefs ? (
          <DiscoverSection
            id="briefs"
            index={showAll ? "01" : undefined}
            title={t("sections.briefs.title")}
            lede={t("sections.briefs.lede")}
            all={showAll ? { href: discoverHref({ ...params, view: "briefs" }), label: t("sections.briefs.all") } : null}
            state={stateOf(briefs)}
            emptyText={t("sections.briefs.empty")}
            errorText={t("sections.briefs.error")}
            retryLabel={retry}
          >
            <div className="border-t border-line">
              {briefs?.ok
                ? (showAll ? briefs.data.slice(0, 4) : briefs.data).map((b, i) => <BriefRow key={b.id} brief={b} index={i} />)
                : null}
            </div>
          </DiscoverSection>
        ) : null}

        {want.pieces ? (
          <DiscoverSection
            id="pieces"
            index={showAll ? "02" : undefined}
            title={t("sections.pieces.title")}
            lede={VIEWER_READY ? t("sections.pieces.lede") : t("sections.pieces.ledeStill")}
            all={showAll ? { href: discoverHref({ ...params, view: "pieces" }), label: t("sections.pieces.all") } : null}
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
            index={showAll ? "03" : undefined}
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
            index={showAll ? "04" : undefined}
            title={t("sections.houses.title")}
            lede={t("sections.houses.lede")}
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
