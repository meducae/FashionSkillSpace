/**
 * /internal/ai — specimen board of the AI components (fixture data only, no API calls). OWNER: atelier-ai.
 * Internal tool: 404 in production unless ATELIER_INTERNAL_ROUTES=1 (same guard as /internal/design).
 * `?only=cd|talent|plan|note|check|story|proposal` renders one component group (for focused screenshots).
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AiSpecimens, type SpecimenGroup } from "@/features/ai/specimen/ai-specimens";

export const metadata: Metadata = {
  title: "AI components",
  robots: { index: false, follow: false },
};

function internalRoutesEnabled() {
  return process.env.NODE_ENV !== "production" || process.env.ATELIER_INTERNAL_ROUTES === "1";
}

const GROUPS: SpecimenGroup[] = ["cd", "talent", "plan", "note", "check", "story", "proposal"];

export default async function AiSpecimenPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!internalRoutesEnabled()) notFound();
  const only = (await searchParams).only;
  const group = typeof only === "string" && (GROUPS as string[]).includes(only) ? (only as SpecimenGroup) : null;
  return <AiSpecimens only={group} />;
}
