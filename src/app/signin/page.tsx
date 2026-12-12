import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getDemoAccess } from "@/features/auth/data";
import { DemoAccess } from "@/features/auth/demo-access";
import { SignInForm } from "@/features/auth/sign-in-form";
import { Eyebrow, Frame } from "@/features/shell/editorial";
import { PublicShell } from "@/features/shell/public-shell";
import { safeNextPath } from "@/features/shell/routes";
import { getPublicViewer } from "@/features/shell/viewer";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.signin");
  return { title: t("metaTitle") };
}

export default async function SignInPage({ searchParams }: PageProps<"/signin">) {
  const next = safeNextPath((await searchParams).next);
  const viewer = await getPublicViewer();
  if (viewer) redirect(next);

  const [t, demo] = await Promise.all([getTranslations("auth.signin"), getDemoAccess()]);
  const showDemo = demo.enabled;

  return (
    <PublicShell>
      <Frame className="grid grid-cols-1 gap-x-6 gap-y-20 py-14 lg:grid-cols-12 lg:py-24">
        <section aria-labelledby="signin-title" className={showDemo ? "lg:col-span-5" : "lg:col-span-6 lg:col-start-4"}>
          <Eyebrow>{t("eyebrow")}</Eyebrow>
          <h1
            id="signin-title"
            className="mt-4 font-display text-display-md text-balance"
          >
            {t("title")}
          </h1>
          <p className="mt-4 max-w-[44ch] text-body-md text-ink-2">{t("lede")}</p>
          <div className="mt-10">
            <SignInForm next={next} />
          </div>
        </section>
        {showDemo ? (
          <div className="lg:col-span-6 lg:col-start-7">
            <DemoAccess personas={demo.personas} next={next} />
          </div>
        ) : null}
      </Frame>
    </PublicShell>
  );
}
