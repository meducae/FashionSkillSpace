import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { HouseList } from "@/features/discover/house-list";
import { DiscoverSection } from "@/features/discover/section";
import { listBrands } from "@/features/shell/data";
import { Eyebrow, Frame } from "@/features/shell/editorial";
import { PublicShell } from "@/features/shell/public-shell";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("discover.housesIndex");
  return { title: t("metaTitle") };
}

export default async function HousesIndexPage() {
  const [t, td, houses] = await Promise.all([
    getTranslations("discover.housesIndex"),
    getTranslations("discover"),
    listBrands(),
  ]);
  const state = !houses.ok ? "error" : houses.data.length === 0 ? "empty" : "ready";
  return (
    <PublicShell>
      <Frame className="pt-10 pb-2 lg:pt-14">
        <Eyebrow>{t("eyebrow")}</Eyebrow>
        <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-end">
          <h1 className="max-w-[16ch] font-display text-display-lg lg:col-span-7">{t("title")}</h1>
          <p className="max-w-[52ch] text-body-md text-ink-2 lg:col-span-5">{t("lede")}</p>
        </div>
      </Frame>
      <Frame>
        <DiscoverSection
          id="houses-list"
          title={td("sections.houses.title")}
          state={state}
          emptyText={td("sections.houses.empty")}
          errorText={td("sections.houses.error")}
          retryLabel={td("sections.retry")}
        >
          {houses.ok ? <HouseList houses={houses.data} /> : null}
        </DiscoverSection>
      </Frame>
    </PublicShell>
  );
}
