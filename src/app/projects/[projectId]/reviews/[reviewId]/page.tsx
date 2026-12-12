/** Sign-off review. OWNER: atelier-uiws. */
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ReviewPage } from "@/features/review/ReviewPage";
import { loadReviewPage } from "@/features/review/server/load";

interface Props {
  params: Promise<{ projectId: string; reviewId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const one = (v: string | string[] | undefined) => (typeof v === "string" && v.length > 0 && v.length < 128 ? v : null);

async function load(props: Props) {
  const [{ projectId, reviewId }, sp] = await Promise.all([props.params, props.searchParams]);
  const result = await loadReviewPage({ projectId, reviewId, as: one(sp.as) });
  return { result, path: `/projects/${encodeURIComponent(projectId)}/reviews/${encodeURIComponent(reviewId)}` };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { result } = await load(props);
  return { title: result.kind === "ok" ? result.data.review.title : undefined, robots: { index: false } };
}

export default async function Page(props: Props) {
  const { result, path } = await load(props);
  if (result.kind === "signin") redirect(`/signin?next=${encodeURIComponent(path)}`);
  if (result.kind === "not_found") notFound();
  return <ReviewPage data={result.data} />;
}
