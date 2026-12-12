/** Project page. OWNER: atelier-uiws. */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicShell } from "@/features/shell/public-shell";
import { ProjectPage } from "@/features/project/ProjectPage";
import { loadProjectPage } from "@/features/project/server/load";

interface Props {
  params: Promise<{ projectId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const one = (v: string | string[] | undefined) => (typeof v === "string" && v.length > 0 && v.length < 128 ? v : null);

async function load(props: Props) {
  const [{ projectId }, sp] = await Promise.all([props.params, props.searchParams]);
  return loadProjectPage({ projectId, as: one(sp.as), newPiece: one(sp.newPiece) });
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const data = await load(props);
  return { title: data?.project.title, robots: { index: false } };
}

export default async function Page(props: Props) {
  const data = await load(props);
  if (!data) notFound();
  return (
    <PublicShell>
      <ProjectPage data={data} />
    </PublicShell>
  );
}
