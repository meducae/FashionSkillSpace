/**
 * /create — where a garment begins (D-022, D-023). Public: anyone can design; saving asks the visitor to sign in.
 * - Create a design (default): pick a garment type, shape it, dress its regions; the piece is generated from the spec.
 * - Use a template (?template=1, or any ?garment= hand-off): style a library garment part by part (D-022).
 * Query: ?project= (save into this project) · ?brief= (its palette leads; a new project joins the brief) ·
 * ?garment=, ?fabric=, ?colour= (template hand-off from the landing preview).
 */
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { GarmentBuilder } from "@/features/create/builder";
import { DesignBuilder } from "@/features/create/design/builder";
import { loadBuilder } from "@/features/create/server/load";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("create");
  return { title: t("metaTitle") };
}

export default async function CreatePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const data = await loadBuilder(params);
  const template = params.template !== undefined || typeof params.garment === "string";
  return template ? <GarmentBuilder data={data} /> : <DesignBuilder data={data} />;
}
