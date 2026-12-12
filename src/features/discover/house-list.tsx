import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { BrandSummary } from "@/contracts/domain";
import { DemoDataMark } from "@/features/shell/editorial";
import { routes } from "@/features/shell/routes";

/** Houses as a typographic index — the name is the mark until a house uploads its own. */
export async function HouseList({ houses }: { houses: (BrandSummary & { openBriefs: number })[] }) {
  const t = await getTranslations("discover.house");
  return (
    <ul className="grid grid-cols-1 border-t border-line sm:grid-cols-2 lg:grid-cols-3">
      {houses.map((h) => (
        <li key={h.id} className="group relative border-b border-line py-6 sm:pr-8">
          <p className="flex items-center gap-3 font-mono text-label text-ink-3 uppercase">
            <span>{h.city ?? "—"}</span>
            {h.isSeed ? <DemoDataMark /> : null}
          </p>
          <Link
            href={routes.house(h.slug)}
            aria-label={t("visit", { name: h.name })}
            className="mt-2 block font-display text-display-md outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-solid focus-visible:outline-focus after:absolute after:inset-0 after:content-[''] group-hover:italic focus-visible:underline"
          >
            {h.name}
          </Link>
          <p className="mt-2 text-ui-md text-ink-2">{t("openBriefs", { count: h.openBriefs })}</p>
        </li>
      ))}
    </ul>
  );
}
