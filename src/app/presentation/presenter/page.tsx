/** /presentation/presenter — speaker notes, timers and remote control for the audience window (D-021), in Uzbek. */
import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";
import { PresenterView } from "@/features/presentation/deck/presenter";
import { loadMessages } from "@/i18n/request";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("presentation.presenter");
  return { title: t("metaTitle"), robots: { index: false } };
}

export default async function PresenterPage() {
  const uz = await loadMessages("uz");
  return (
    <NextIntlClientProvider locale="uz" messages={{ presentation: uz.presentation }} timeZone="Asia/Tashkent">
      <div lang="uz">
        <PresenterView />
      </div>
    </NextIntlClientProvider>
  );
}
