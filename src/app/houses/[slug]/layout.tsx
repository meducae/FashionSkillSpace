import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { getBrandBySlug } from "@/features/shell/data";

/** Existence is settled above the loading boundary so an unknown house answers a real 404 (QA-022). */
export default async function HouseLayout({ children, params }: { children: ReactNode; params: Promise<{ slug: string }> }) {
  const house = await getBrandBySlug((await params).slug);
  if (house.ok && !house.data) notFound();
  return <>{children}</>;
}
