/** The Atelier — the professional 3D workspace for one piece. OWNER: atelier-uiws. */
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Workspace } from "@/features/workspace/Workspace";
import { loadWorkspace } from "@/features/workspace/server/load";

interface Props {
  params: Promise<{ projectId: string; designId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const one = (v: string | string[] | undefined) => (typeof v === "string" && v.length > 0 && v.length < 128 ? v : null);

async function load(props: Props) {
  const [{ projectId, designId }, sp] = await Promise.all([props.params, props.searchParams]);
  const result = await loadWorkspace({ projectId, designId, alternativeId: one(sp.alt), as: one(sp.as) });
  return { result, path: `/projects/${encodeURIComponent(projectId)}/atelier/${encodeURIComponent(designId)}` };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { result } = await load(props);
  return {
    title: result.kind === "ok" ? `${result.boot.design.title} · ${result.boot.project.title}` : undefined,
    robots: { index: false },
  };
}

export default async function AtelierPage(props: Props) {
  const { result, path } = await load(props);
  if (result.kind === "signin") redirect(`/signin?next=${encodeURIComponent(path)}`);
  if (result.kind === "not_found") notFound();
  return <Workspace boot={result.boot} />;
}
