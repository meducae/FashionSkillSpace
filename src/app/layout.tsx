/** OWNER: lead. Fonts come from src/styles/fonts.ts and tokens from src/styles/** (design session). */
import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { fontVariables } from "@/styles/fonts";
import { Providers } from "./providers";
import "@/styles/globals.css";
import "@/ui/ui.css";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("common");
  return {
    title: { default: "ATELIER 3D", template: "%s · ATELIER 3D" },
    description: t("meta.description"),
    applicationName: "ATELIER 3D",
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const locale = await getLocale();
  return (
    <html lang={locale} className={fontVariables} suppressHydrationWarning>
      <body>
        <NextIntlClientProvider>
          <Providers locale={locale}>{children}</Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
