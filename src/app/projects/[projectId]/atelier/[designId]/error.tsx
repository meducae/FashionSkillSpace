"use client";
/** Atelier error boundary (Next 16: `retry` re-fetches and re-renders the segment). */
import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { ErrorState, Link, Surface } from "@/ui";

export default function AtelierError({ error, retry }: { error: unknown; retry: () => void }) {
  const t = useTranslations("workspace");
  useEffect(() => {
    console.error(error);
  }, [error]);
  const digest = error && typeof error === "object" && "digest" in error ? String((error as { digest?: string }).digest) : undefined;
  return (
    <Surface kind="atelier" className="flex h-dvh flex-col items-center justify-center gap-4 p-6">
      <ErrorState size="page" title={t("pageError.title")} description={t("pageError.description")} details={digest} onRetry={retry} />
      <Link href="/studio" variant="quiet">
        {t("pageError.back")}
      </Link>
    </Surface>
  );
}
