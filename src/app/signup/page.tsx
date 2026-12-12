import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { PROJECT_ROLES, type ProjectRole } from "@/contracts/roles";
import { SignUpForm } from "@/features/auth/sign-up-form";
import { Eyebrow, Frame } from "@/features/shell/editorial";
import { PublicShell } from "@/features/shell/public-shell";
import { safeNextPath } from "@/features/shell/routes";
import { getPublicViewer } from "@/features/shell/viewer";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.signup");
  return { title: t("metaTitle") };
}

const COUNTED = ["approved", "selected", "mentor"] as const;

export default async function SignUpPage({ searchParams }: PageProps<"/signup">) {
  const sp = await searchParams;
  const next = safeNextPath(sp.next);
  const rawRole = Array.isArray(sp.role) ? sp.role[0] : sp.role;
  const initialRole = (PROJECT_ROLES as readonly string[]).includes(rawRole ?? "") ? (rawRole as ProjectRole) : null;
  if (await getPublicViewer()) redirect(next);
  const t = await getTranslations("auth.signup");

  return (
    <PublicShell>
      <Frame className="grid grid-cols-1 gap-x-6 gap-y-16 py-14 lg:grid-cols-12 lg:py-24">
        <section aria-labelledby="signup-title" className="lg:col-span-6">
          <Eyebrow>{t("eyebrow")}</Eyebrow>
          <h1
            id="signup-title"
            className="mt-4 max-w-[16ch] font-display text-display-md text-balance"
          >
            {t("title")}
          </h1>
          <p className="mt-4 max-w-[48ch] text-body-md text-ink-2">{t("lede")}</p>
          <div className="mt-10">
            <SignUpForm next={next} initialRole={initialRole} />
          </div>
        </section>

        <aside aria-labelledby="signup-counts" className="lg:col-span-4 lg:col-start-9 lg:pt-40">
          <div className="lg:sticky lg:top-24">
            <Eyebrow as="h2">
              <span id="signup-counts">{t("aside.title")}</span>
            </Eyebrow>
            <ol className="mt-4 border-t border-line">
              {COUNTED.map((key, i) => (
                <li key={key} className="grid grid-cols-[2rem_1fr] border-b border-line py-5">
                  <span className="font-mono text-label text-ink-3">{String(i + 1).padStart(2, "0")}</span>
                  <div>
                    <p className="font-display text-display-xs">{t(`aside.${key}.name`)}</p>
                    <p className="mt-2 text-body-sm text-ink-2">{t(`aside.${key}.body`)}</p>
                  </div>
                </li>
              ))}
            </ol>
            <p className="mt-5 text-body-sm text-ink-2">
              <span aria-hidden="true" className="mr-2 inline-block h-px w-6 translate-y-[-4px] bg-ink-2" />
              {t("aside.never")}
            </p>
          </div>
        </aside>
      </Frame>
    </PublicShell>
  );
}
