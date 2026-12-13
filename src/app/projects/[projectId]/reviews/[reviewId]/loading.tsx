/** Review loading frame: compare stage + decision column, in skeleton form. */
import { getTranslations } from "next-intl/server";
import { Skeleton, Surface } from "@/ui";

export default async function ReviewLoading() {
  const t = await getTranslations("review");
  return (
    <Surface kind="editorial" className="min-h-dvh" aria-busy="true" aria-label={t("loading")}>
      <div className="flex h-(--a-toolbar-h) items-center gap-3 border-b border-line bg-surface px-3">
        <Skeleton className="h-3 w-64" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex flex-col gap-4 px-6 py-6">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="aspect-[16/10] w-full" />
          <Skeleton className="h-3 w-2/3" />
        </div>
        <div className="flex flex-col gap-4 border-l border-line bg-surface px-5 py-6">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      </div>
    </Surface>
  );
}
