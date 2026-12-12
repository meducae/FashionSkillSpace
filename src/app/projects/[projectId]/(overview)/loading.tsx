/** Project page loading frame (editorial surface). */
import { getTranslations } from "next-intl/server";
import { Skeleton } from "@/ui";

export default async function ProjectLoading() {
  const t = await getTranslations("project");
  return (
    <div className="mx-auto flex w-full max-w-[1680px] flex-col gap-10 px-4 pt-10 sm:px-6 lg:px-10" aria-busy="true" aria-label={t("loading")}>
      <Skeleton className="h-3 w-40" />
      <Skeleton className="h-14 w-2/3" />
      <div className="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-6">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="aspect-[4/5] w-full" />
        ))}
      </div>
    </div>
  );
}
