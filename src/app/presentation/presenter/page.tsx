/** /presentation/presenter — speaker notes, timers and remote control for the audience window (D-021). */
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PresenterView } from "@/features/presentation/deck/presenter";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("presentation.presenter");
  return { title: t("metaTitle"), robots: { index: false } };
}

export default function PresenterPage() {
  return <PresenterView />;
}
