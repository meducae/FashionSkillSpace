/** Visibility gate for everything under a project (runs above the loading boundaries → real 404s). */
import type { ReactNode } from "react";
import { notFound, redirect } from "next/navigation";
import { projectGate } from "@/features/project/server/visibility";

export default async function ProjectLayout({ children, params }: { children: ReactNode; params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const gate = await projectGate(projectId);
  if (gate === "signin") redirect(`/signin?next=${encodeURIComponent(`/projects/${projectId}`)}`);
  if (gate === "not_found") notFound();
  return children;
}
