/**
 * Route-level loading states (loading.tsx): the page's real structure in quiet placeholders, inside the persistent
 * header, so navigation answers instantly. Announced once as a polite busy status for assistive technology.
 */
import { getTranslations } from "next-intl/server";
import { Skeleton, SkeletonText } from "@/ui/states";
import { Frame } from "./editorial";

export async function PageSkeleton({ variant }: { variant: "index" | "profile" | "brief" }) {
  const t = await getTranslations("shell");
  return (
    <div role="status" aria-busy="true" aria-live="polite">
      <span className="sr-only">{t("loading")}</span>
      {variant === "brief" ? <Skeleton className="h-2 w-full rounded-none" /> : null}
      <Frame className="pt-10 pb-16 lg:pt-14">
        <Skeleton className="h-3 w-24" />
        <Skeleton className={variant === "profile" ? "mt-6 h-24 w-3/4 max-w-[48rem]" : "mt-5 h-16 w-2/3 max-w-[40rem]"} />
        <SkeletonText lines={2} className="mt-6 max-w-[36rem] text-body-md" />
        <div className="mt-12 border-t border-line">
          {Array.from({ length: variant === "index" ? 4 : 3 }, (_, i) => (
            <div key={i} className="grid grid-cols-1 gap-4 border-b border-line py-6 lg:grid-cols-12">
              <Skeleton className="h-3 w-16 lg:col-span-2" />
              <div className="flex flex-col gap-3 lg:col-span-6">
                <Skeleton className="h-6 w-3/4" />
                <SkeletonText lines={2} className="text-body-sm" />
              </div>
              <SkeletonText lines={2} className="text-ui-md lg:col-span-3 lg:col-start-10" />
            </div>
          ))}
        </div>
      </Frame>
    </div>
  );
}
