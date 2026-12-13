/** Existence gate for a piece inside a visible project (above the atelier loading boundary). */
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { designGate } from "@/features/project/server/visibility";

export default async function AtelierLayout({ children, params }: { children: ReactNode; params: Promise<{ projectId: string; designId: string }> }) {
  const { projectId, designId } = await params;
  if ((await designGate(projectId, designId)) !== "ok") notFound();
  return children;
}
