import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getBrief, listBrands } from "@/features/shell/data";
import { Frame } from "@/features/shell/editorial";
import { routes } from "@/features/shell/routes";
import { StatusPage } from "@/features/shell/status-page";
import { getPublicViewer } from "@/features/shell/viewer";
import { emptyForm, formFromBrief } from "@/features/studio/brief-form";
import { BriefWriter } from "@/features/studio/brief-writer";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("studio.meta");
  return { title: t("newBrief") };
}

export default async function NewBriefPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const viewer = await getPublicViewer();
  if (!viewer) return null; // the studio layout renders the signed-out state
  const t = await getTranslations("studio");
  if (viewer.brandIds.length === 0) {
    return (
      <StatusPage
        title={t("notRep.title")}
        body={t("notRep.body")}
        actions={[{ label: t("header.findBrief"), href: routes.briefs, primary: true }]}
      />
    );
  }

  const sp = await searchParams;
  const draftParam = Array.isArray(sp.draft) ? sp.draft[0] : sp.draft;
  const [brands, draft] = await Promise.all([listBrands(), draftParam ? getBrief(draftParam) : null]);
  const houses = brands.ok
    ? brands.data.filter((b) => viewer.brandIds.includes(b.id)).map((b) => ({ id: b.id, name: b.name }))
    : [];
  // Only a draft of one of the viewer's own houses can be continued here.
  const continuing =
    draft?.ok && draft.data && draft.data.status === "draft" && viewer.brandIds.includes(draft.data.brand.id) ? draft.data : null;
  const initial = continuing ? formFromBrief(continuing) : emptyForm(houses[0]?.id ?? viewer.brandIds[0]!);

  return (
    <Frame className="pt-10 pb-10 lg:pt-14">
      {continuing ? <p className="text-ui-md text-ink-2">{t("new.draftLoaded")}</p> : null}
      <div className="mt-3 mb-10 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-end">
        <h1 className="font-display text-display-md font-bold text-balance sm:text-display-lg lg:col-span-7 lg:text-display-md xl:text-display-lg max-[359px]:text-display-sm">{t("new.title")}</h1>
        <p className="max-w-[56ch] text-body-md text-ink-2 lg:col-span-5">{t("new.lede")}</p>
      </div>
      <BriefWriter
        key={continuing?.id ?? "new"}
        initial={initial}
        draftId={continuing?.id ?? null}
        houses={houses.length > 0 ? houses : [{ id: initial.brandId, name: "" }]}
        publisherName={viewer.name}
        aiPlanRunId={continuing?.aiPlanRunId ?? null}
      />
    </Frame>
  );
}
