import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { LandingPage } from "@/features/landing/landing-page";
import { PublicShell } from "@/features/shell/public-shell";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("landing.meta");
  return { title: { absolute: `ATELIER 3D — ${t("title")}` }, description: t("description") };
}

export default function Home() {
  return (
    <PublicShell>
      <LandingPage />
    </PublicShell>
  );
}
