/**
 * /demo — the hub of the guided demo path (D-021). Demo mode only. Each step is a plain link (never prefetched): it
 * signs in a labelled demo persona and opens the exact screen of the flagship story in the real product.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { DEMO_STEPS } from "@/features/presentation/flagship";
import { Frame } from "@/features/shell/editorial";
import { PublicShell } from "@/features/shell/public-shell";
import { isDemoLoginEnabled, listDemoPersonas } from "@/server/queries";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("presentation.demo");
  return { title: t("metaTitle"), robots: { index: false } };
}

const ERRORS = new Set(["rate_limited", "not_found", "demo_disabled"]);

export default async function DemoHub({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!(await isDemoLoginEnabled())) notFound();
  const [t, personas, sp] = await Promise.all([getTranslations("presentation.demo"), listDemoPersonas(), searchParams]);
  const names = new Map(personas.map((p) => [p.user.handle, p.user.name]));
  const error = typeof sp.error === "string" ? (ERRORS.has(sp.error) ? sp.error : "internal") : null;
  return (
    <PublicShell>
      <Frame className="py-16 md:py-24">
        <h1 className="font-display text-display-lg text-ink">{t("title")}</h1>
        <p className="mt-4 max-w-[60ch] text-body-lg text-ink-2">{t("intro")}</p>
        {error ? (
          <p role="alert" className="mt-6 text-ui-md text-danger">
            {t(`errors.${error}`)}
          </p>
        ) : null}
        <ol className="mt-10 divide-y divide-line border-y border-line">
          {DEMO_STEPS.map((s, i) => (
            <li key={s.slug} className="grid grid-cols-[3rem_1fr_auto] items-baseline gap-4 py-4">
              <span className="text-ui-sm text-ink-3 tabular-nums">{String(i).padStart(2, "0")}</span>
              <div>
                {/* A plain anchor on purpose: following the link signs in, so it must never be prefetched. */}
                <a href={`/demo/step/${s.slug}`} className="text-body-lg text-ink underline-offset-4 hover:underline focus-visible:underline">
                  {t(`steps.${s.slug}.label`)}
                </a>
                <p className="mt-1 text-ui-md text-ink-3">{t(`steps.${s.slug}.what`)}</p>
              </div>
              <span className="text-ui-sm text-ink-2">{s.persona ? (names.get(s.persona) ?? s.persona) : t("keepsPersona")}</span>
            </li>
          ))}
        </ol>
        <p className="mt-6 max-w-[60ch] text-ui-md text-ink-3">{t("honesty")}</p>
      </Frame>
    </PublicShell>
  );
}
