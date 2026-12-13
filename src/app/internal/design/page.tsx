/**
 * /internal/design — the living style guide of the ATELIER component system. OWNER: atelier-components.
 * Internal tool: 404 in production unless ATELIER_INTERNAL_ROUTES=1. Specimen copy on this page is
 * English-only by design (it is not product UI); component built-in strings are localised (messages/<locale>/ui.json).
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { DesignGuide } from "./design-guide";

export const metadata: Metadata = {
  title: "Design system",
  robots: { index: false, follow: false },
};

function internalRoutesEnabled() {
  return process.env.NODE_ENV !== "production" || process.env.ATELIER_INTERNAL_ROUTES === "1";
}

export default async function DesignPage() {
  if (!internalRoutesEnabled()) notFound();
  const t = await getTranslations("ui.design");
  return <DesignGuide title={t("title")} lede={t("lede")} />;
}
