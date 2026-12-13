/** The Atelier — the professional 3D workspace for one piece. OWNER: atelier-uiws. */
import type { Metadata, Viewport } from "next";
import { notFound, redirect } from "next/navigation";
import { Workspace } from "@/features/workspace/Workspace";
import { loadWorkspace } from "@/features/workspace/server/load";
import { designFor, isDevFixture, projectFor } from "@/features/project/server/visibility";

interface Props {
  params: Promise<{ projectId: string; designId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/**
 * Phones: the studio is full-bleed, so it extends under the notch and home indicator (its bars pad with the safe-area
 * insets), and the on-screen keyboard resizes the layout so a note being written stays above it.
 */
export const viewport: Viewport = { viewportFit: "cover", interactiveWidget: "resizes-content" };

const one = (v: string | string[] | undefined) => (typeof v === "string" && v.length > 0 && v.length < 128 ? v : null);

async function load(props: Props) {
  const [{ projectId, designId }, sp] = await Promise.all([props.params, props.searchParams]);
  const result = await loadWorkspace({ projectId, designId, alternativeId: one(sp.alt), as: one(sp.as) });
  return { result, path: `/projects/${encodeURIComponent(projectId)}/atelier/${encodeURIComponent(designId)}` };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  // Cheap, request-cached lookups only (the full atelier payload loads once, in the page).
  const { projectId, designId } = await props.params;
  if (isDevFixture(projectId)) return { robots: { index: false } };
  const [design, project] = await Promise.all([designFor(designId), projectFor(projectId)]);
  return {
    title: design && project && design.projectId === project.id ? `${design.title} · ${project.title}` : undefined,
    robots: { index: false },
  };
}

export default async function AtelierPage(props: Props) {
  const { result, path } = await load(props);
  if (result.kind === "signin") redirect(`/signin?next=${encodeURIComponent(path)}`);
  if (result.kind === "not_found") notFound();
  return <Workspace boot={result.boot} />;
}
