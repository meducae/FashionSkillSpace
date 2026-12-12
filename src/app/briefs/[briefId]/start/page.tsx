import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { StartProject } from "@/features/house/start-project";
import { getBrief } from "@/features/shell/data";
import { Eyebrow, Frame } from "@/features/shell/editorial";
import { PublicShell } from "@/features/shell/public-shell";
import { RetryButton } from "@/features/shell/retry-button";
import { routes } from "@/features/shell/routes";
import { StatusPage } from "@/features/shell/status-page";
import { getPublicViewer } from "@/features/shell/viewer";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("house.brief.start");
  return { title: t("metaTitle") };
}

export default async function StartProjectPage({ params }: PageProps<"/briefs/[briefId]/start">) {
  const { briefId } = await params;
  const viewer = await getPublicViewer();
  const self = `${routes.brief(briefId)}/start`;
  if (!viewer) redirect(`${routes.signin}?next=${encodeURIComponent(self)}`);

  const [t, tb, ts, brief] = await Promise.all([
    getTranslations("house.brief.start"),
    getTranslations("house.brief"),
    getTranslations("shell.error"),
    getBrief(briefId),
  ]);
  if (!brief.ok) {
    return (
      <PublicShell>
        <StatusPage eyebrow={t("eyebrow")} title={tb("error")} body={ts("body")} actions={[]} aside={<RetryButton label={tb("retry")} />} />
      </PublicShell>
    );
  }
  if (!brief.data) notFound();
  const b = brief.data;

  return (
    <PublicShell>
      <Frame className="pt-10 pb-20 lg:pt-14">
        <p className="flex flex-wrap items-center gap-3">
          <Eyebrow as="span">{t("eyebrow")}</Eyebrow>
          <Link href={routes.brief(b.id)} className="text-ui-md text-ink-2 underline decoration-line-strong underline-offset-4 hover:text-ink">
            {b.brand.name} · {b.title}
          </Link>
        </p>
        <h1 className="mt-4 max-w-[18ch] font-display text-display-lg">{t("title")}</h1>
        <p className="mt-4 max-w-[56ch] text-body-md text-ink-2">{t("lede")}</p>
        <div className="mt-12">
          {b.status === "open" ? (
            <StartProject brief={b} viewerId={viewer.id} />
          ) : (
            <p className="border-t border-line py-8 text-body-md text-ink-2">{t("notOpen")}</p>
          )}
        </div>
      </Frame>
    </PublicShell>
  );
}
