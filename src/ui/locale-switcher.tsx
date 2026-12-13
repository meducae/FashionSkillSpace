"use client";
/**
 * LocaleSwitcher — UZ · RU · EN. Persists the choice with the `setLocale` server action (cookie) and refreshes
 * server components; client state (open panels, the 3D scene) survives the refresh.
 * The chosen locale is shown as selected immediately and stays selected until the server confirms it, so the control
 * never flashes back. Buttons are never disabled mid-switch, so keyboard focus stays where it was.
 */
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { setLocale } from "@/i18n/actions";
import { LOCALES, isLocale, type AppLocale } from "@/i18n/config";
import { cx } from "./cx";
import { ToggleButton, ToggleButtonGroup } from "./toggle-button";

export function LocaleSwitcher({ className, size = "xs" }: { className?: string; size?: "xs" | "sm" }) {
  const t = useTranslations("common.locale");
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [requested, setRequested] = useState<AppLocale | null>(null);
  // The server has caught up with the request: drop the optimistic value.
  if (requested !== null && requested === locale) setRequested(null);
  const shown = requested ?? locale;
  const busy = isPending || requested !== null;

  return (
    <ToggleButtonGroup
      aria-label={t("label")}
      aria-busy={busy || undefined}
      variant="rail"
      selectionMode="single"
      disallowEmptySelection
      selectedKeys={[shown]}
      onSelectionChange={(keys) => {
        const next = [...keys][0];
        if (busy || !isLocale(next) || next === shown) return;
        setRequested(next);
        startTransition(async () => {
          const res = await setLocale(next);
          if (!res.ok) {
            setRequested(null);
            return;
          }
          startTransition(() => router.refresh());
        });
      }}
      className={cx("transition-opacity duration-(--a-dur-1)", busy && "opacity-70", className)}
    >
      {LOCALES.map((l) => (
        <ToggleButton key={l} id={l} size={size} aria-label={t(l)} lang={l} className="font-mono tracking-wide uppercase">
          {l}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}
