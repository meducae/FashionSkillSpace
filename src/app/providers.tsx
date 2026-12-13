"use client";
/**
 * OWNER: lead. Global client providers:
 * - React Aria RouterProvider: RAC links/menus navigate with the Next router.
 * - React Aria I18nProvider: locale-aware formatting inside RAC components (colour fields, sliders, dates).
 * - Motion: honour the user's reduced-motion preference everywhere.
 */
import { useRouter } from "next/navigation";
import { MotionConfig } from "motion/react";
import { I18nProvider, RouterProvider } from "react-aria-components";
import type { ReactNode } from "react";
import { Toaster } from "@/ui/toast";

declare module "react-aria-components" {
  interface RouterConfig {
    routerOptions: NonNullable<Parameters<ReturnType<typeof useRouter>["push"]>[1]>;
  }
}

const ARIA_LOCALE: Record<string, string> = { uz: "uz-Latn-UZ", ru: "ru-RU", en: "en-GB" };

export function Providers({ locale, children }: { locale: string; children: ReactNode }) {
  const router = useRouter();
  return (
    <RouterProvider navigate={router.push}>
      <I18nProvider locale={ARIA_LOCALE[locale] ?? "en-GB"}>
        <MotionConfig reducedMotion="user">
          {children}
          <Toaster />
        </MotionConfig>
      </I18nProvider>
    </RouterProvider>
  );
}
