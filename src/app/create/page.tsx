/**
 * /create — the garment builder (D-022): choose a base garment, style it part by part on the live 3D garment, then
 * create it as a piece and continue in the studio. Public: anyone can style; saving asks the visitor to sign in.
 * Query: ?project= (save into this project) · ?brief= (its palette leads) · ?garment=, ?fabric=, ?colour= (hand-off).
 */
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { GarmentBuilder } from "@/features/create/builder";
import { loadBuilder } from "@/features/create/server/load";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("create");
  return { title: t("metaTitle") };
}

export default async function CreatePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const data = await loadBuilder(await searchParams);
  return <GarmentBuilder data={data} />;
}
