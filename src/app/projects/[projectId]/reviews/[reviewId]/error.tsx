"use client";
/** Review error boundary (Next 16: `retry` re-renders the segment). */
import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { ErrorState, Surface } from "@/ui";

export default function ReviewError({ error, retry }: { error: unknown; retry: () => void }) {
  const t = useTranslations("review");
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <Surface kind="editorial" className="flex min-h-dvh items-center justify-center p-6">
      <ErrorState size="page" title={t("error.title")} description={t("error.description")} onRetry={retry} />
    </Surface>
  );
}
