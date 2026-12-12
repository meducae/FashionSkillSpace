import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { StatusPage } from "@/features/shell/status-page";
import { PublicShell } from "@/features/shell/public-shell";
import { routes } from "@/features/shell/routes";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("shell.notFound");
  return { title: t("title") };
}

export default async function NotFound() {
  const t = await getTranslations("shell.notFound");
  return (
    <PublicShell>
      <StatusPage
        eyebrow={t("eyebrow")}
        title={t("title")}
        body={t("body")}
        actions={[
          { label: t("discover"), href: routes.discover, primary: true },
          { label: t("home"), href: routes.home },
        ]}
      />
    </PublicShell>
  );
}
