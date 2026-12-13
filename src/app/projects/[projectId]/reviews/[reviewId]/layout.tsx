/** Existence gate for a sign-off inside a visible project (above the review loading boundary). */
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { reviewGate } from "@/features/project/server/visibility";

export default async function ReviewLayout({ children, params }: { children: ReactNode; params: Promise<{ projectId: string; reviewId: string }> }) {
  const { projectId, reviewId } = await params;
  if ((await reviewGate(projectId, reviewId)) !== "ok") notFound();
  return children;
}
