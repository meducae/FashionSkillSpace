"use client";
/** Project page error boundary (Next 16: `retry` re-renders the segment). */
import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { ErrorState } from "@/ui";

export default function ProjectError({ error, retry }: { error: unknown; retry: () => void }) {
  const t = useTranslations("project");
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="flex min-h-[60dvh] items-center justify-center p-6">
      <ErrorState size="page" title={t("error.title")} description={t("error.description")} onRetry={retry} />
    </div>
  );
}
