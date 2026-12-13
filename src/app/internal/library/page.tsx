import { readFile } from "node:fs/promises";
import { notFound } from "next/navigation";
import { z } from "zod";
import { getLocale } from "next-intl/server";
import { libraryCatalogSchema, type LocalizedText } from "@/contracts/asset";
import { Preview } from "./preview";

export default async function LibraryPreview({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV === "production" && process.env.ATELIER_INTERNAL_ROUTES !== "1") notFound();
  const query = z.object({ id: z.string().regex(/^[a-z0-9-]+$/), staging: z.literal("1").optional() }).safeParse(await searchParams);
  if (!query.success) notFound();
  const path = query.data.staging ? "assets-lab/preview-catalog.json" : "public/library/catalog.json";
  const catalog = libraryCatalogSchema.parse(JSON.parse(await readFile(path, "utf8")));
  const item = [...catalog.garments, ...catalog.accessories, ...catalog.mannequins, ...catalog.materials]
    .find((entry) => entry.id === query.data.id);
  if (!item) notFound();
  const locale = await getLocale() as keyof LocalizedText;
  return <Preview item={item} label={item.name[locale] ?? item.name.en} environment={catalog.environments[0]?.file} />;
}
