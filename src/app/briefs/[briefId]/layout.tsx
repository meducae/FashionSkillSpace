import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { getBrief } from "@/features/shell/data";
import { getPublicViewer } from "@/features/shell/viewer";

/**
 * Existence and visibility are settled above the loading boundary, so a missing brief and a draft the viewer may
 * not see both answer the same real 404 before anything streams (QA-022; no existence oracle).
 */
export default async function BriefLayout({ children, params }: { children: ReactNode; params: Promise<{ briefId: string }> }) {
  const { briefId } = await params;
  const [brief, viewer] = await Promise.all([getBrief(briefId), getPublicViewer()]);
  if (brief.ok) {
    if (!brief.data) notFound();
    if (brief.data.status === "draft" && !viewer?.brandIds.includes(brief.data.brand.id)) notFound();
  }
  return <>{children}</>;
}
