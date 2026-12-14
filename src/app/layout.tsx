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
  const description = t("meta.description");
  return {
    metadataBase: new URL(process.env.SITE_URL ?? "http://localhost:3000"),
    title: { default: "ATELIER 3D", template: "%s · ATELIER 3D" },
    description,
    applicationName: "ATELIER 3D",
    // Social card by atelier-identity (public/brand/README.md): issue line, wordmark, lede, CC0 Met ikat robe.
    openGraph: {
      type: "website",
      siteName: "ATELIER 3D",
      images: [{ url: "/brand/og-default.jpg", width: 1200, height: 630, alt: description }],
    },
    twitter: { card: "summary_large_image", images: ["/brand/og-default.jpg"] },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Edge to edge on notched phones, so the bottom bar, sheets and action bars can clear the home indicator
  // with env(safe-area-inset-*) (UX v3, D-022); Android keyboards resize the layout instead of covering it.
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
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
