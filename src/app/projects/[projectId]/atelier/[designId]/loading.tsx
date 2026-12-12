/** Atelier loading frame: the workspace's real geometry in skeleton form, so nothing jumps when it arrives. */
import { getTranslations } from "next-intl/server";
import { Skeleton, Surface } from "@/ui";

export default async function AtelierLoading() {
  const t = await getTranslations("workspace");
  return (
    <Surface kind="atelier" className="flex h-dvh flex-col overflow-hidden" aria-busy="true" aria-label={t("viewport.loading")}>
      <div className="flex h-(--a-toolbar-h) shrink-0 items-center gap-3 border-b border-line bg-surface px-3">
        <Skeleton className="h-3 w-40" />
        <Skeleton className="h-3 w-24" />
        <span className="flex-1" />
        <Skeleton className="h-6 w-28" />
        <Skeleton className="h-6 w-24" />
      </div>
      <div className="flex min-h-0 flex-1">
        <div className="w-11 shrink-0 border-r border-line bg-surface" />
        <div className="flex w-[280px] shrink-0 flex-col gap-3 border-r border-line bg-surface p-3">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="flex items-center gap-2">
              <Skeleton className="size-5" />
              <Skeleton className="h-3 flex-1" />
            </div>
          ))}
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex-1 bg-bg" />
          <div className="h-[176px] border-t border-line bg-surface p-3">
            <Skeleton className="h-3 w-24" />
            <div className="mt-4 flex gap-4">
              {Array.from({ length: 5 }, (_, i) => (
                <Skeleton key={i} className="size-14" />
              ))}
            </div>
          </div>
        </div>
        <div className="flex w-[320px] shrink-0 flex-col gap-3 border-l border-line bg-surface p-3">
          <Skeleton className="h-3 w-32" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-3 w-48" />
        </div>
      </div>
    </Surface>
  );
}
