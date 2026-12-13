/**
 * /presentation — the final 5-minute presentation (D-021, docs/sessions/presentation.md). Public route; what it shows
 * comes from the real product through the viewer's own permissions (start it from /demo/step/start).
 */
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Deck } from "@/features/presentation/deck/deck";
import { loadPresentation } from "@/features/presentation/server/load";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("presentation");
  return { title: t("metaTitle"), robots: { index: false } };
}

export default async function PresentationPage() {
  const data = await loadPresentation();
  return <Deck data={data} />;
}
