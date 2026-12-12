import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { PublicShell } from "@/features/shell/public-shell";
import { routes } from "@/features/shell/routes";
import { StatusPage } from "@/features/shell/status-page";
import { getPublicViewer } from "@/features/shell/viewer";
import { StudioNav } from "@/features/studio/studio-nav";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("studio.meta");
  return { title: t("title") };
}

/** Studio is the signed-in home. Signed-out visitors get an explicit way in rather than a blank page. */
export default async function StudioLayout({ children }: { children: ReactNode }) {
  const viewer = await getPublicViewer();
  if (!viewer) {
    const [t, th, ta] = await Promise.all([
      getTranslations("studio.signedOut"),
      getTranslations("studio.header"),
      getTranslations("shell.account"),
    ]);
    return (
      <PublicShell>
        <StatusPage
          eyebrow={th("eyebrow")}
          title={t("title")}
          body={t("body")}
          actions={[
            { label: ta("signIn"), href: `${routes.signin}?next=${encodeURIComponent(routes.studio)}`, primary: true },
            { label: ta("join"), href: routes.signup },
          ]}
        />
      </PublicShell>
    );
  }
  return (
    <PublicShell>
      <StudioNav isBrandRep={viewer.brandIds.length > 0} />
      {children}
    </PublicShell>
  );
}
