import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { decodeHandle } from "@/features/folio/handle";
import { getFolio } from "@/features/shell/data";

/**
 * Existence is settled here, above the loading boundary, so an unknown handle answers a real 404 before the
 * skeleton streams (QA-022). A failed read falls through to the page's own error state.
 */
export default async function FolioLayout({ children, params }: { children: ReactNode; params: Promise<{ handle: string }> }) {
  const handle = decodeHandle((await params).handle);
  if (!handle) notFound();
  const folio = await getFolio(handle);
  if (folio.ok && !folio.data) notFound();
  return <>{children}</>;
}
