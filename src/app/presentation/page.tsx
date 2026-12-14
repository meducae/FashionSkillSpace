/**
 * /presentation — the final 5-minute presentation (D-021, docs/sessions/presentation.md). Public route; what it shows
 * comes from the real product through the viewer's own permissions (start it from /demo/step/start).
 * Bilingual by the founder's decision: Uzbek leads and Russian follows on every slide, whatever the visitor's locale.
 */
import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Deck } from "@/features/presentation/deck/deck";
import { loadPresentation } from "@/features/presentation/server/load";
import { loadMessages } from "@/i18n/request";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("presentation");
  return { title: t("metaTitle"), robots: { index: false } };
}

const pick = (m: Record<string, unknown>, keys: string[]) => Object.fromEntries(keys.filter((k) => k in m).map((k) => [k, m[k]]));

export default async function PresentationPage() {
  const [data, uz, ru] = await Promise.all([loadPresentation(), loadMessages("uz"), loadMessages("ru")]);
  return (
    <NextIntlClientProvider locale="uz" messages={pick(uz, ["presentation", "roles", "skills", "shell", "garment"])} timeZone="Asia/Tashkent">
      <div lang="uz">
        <Deck data={data} secondary={{ locale: "ru", messages: pick(ru, ["presentation"]) }} />
      </div>
    </NextIntlClientProvider>
  );
}
