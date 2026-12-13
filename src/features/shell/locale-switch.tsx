"use client";
/**
 * UZ · RU · EN switch for the public header. Uses the lead's server action and refreshes the RSC tree,
 * so every server-rendered string changes in place without a navigation.
 */
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useOptimistic, useTransition } from "react";
import { setLocale } from "@/i18n/actions";
import { LOCALES, type AppLocale } from "@/i18n/config";
import { cx } from "./editorial";

export function LocaleSwitch({
  className,
  size = "sm",
  tone = "ink",
}: {
  className?: string;
  size?: "sm" | "lg";
  tone?: "ink" | "inverse";
}) {
  const t = useTranslations("common.locale");
  const current = useLocale() as AppLocale;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [shown, setShown] = useOptimistic(current);

  function choose(next: AppLocale) {
    if (next === current) return;
    startTransition(async () => {
      setShown(next);
      const res = await setLocale(next);
      if (res.ok) router.refresh();
    });
  }

  return (
    <div
      role="group"
      aria-label={t("label")}
      aria-busy={pending || undefined}
      className={cx("flex items-center", size === "lg" ? "gap-4" : "gap-2.5", className)}
    >
      {LOCALES.map((loc, i) => {
        const active = shown === loc;
        return (
          <span key={loc} className="flex items-center gap-2.5">
            {i > 0 && (
              <span aria-hidden="true" className={tone === "inverse" ? "text-ink-inverse/40" : "text-ink-3"}>
                ·
              </span>
            )}
            <button
              type="button"
              lang={loc === "uz" ? "uz-Latn" : loc}
              aria-pressed={active}
              title={t(loc)}
              onClick={() => choose(loc)}
              className={cx(
                "font-mono uppercase transition-colors duration-[var(--a-dur-1)] ease-atelier-out",
                size === "lg" ? "text-body-md tracking-caps" : "text-label",
                active
                  ? cx(
                      "underline decoration-1 underline-offset-[5px]",
                      tone === "inverse" ? "text-ink-inverse" : "text-ink",
                    )
                  : tone === "inverse"
                    ? "text-ink-inverse/55 hover:text-ink-inverse"
                    : "text-ink-2 hover:text-ink",
              )}
            >
              {loc}
              <span className="sr-only"> {t(loc)}</span>
            </button>
          </span>
        );
      })}
    </div>
  );
}
