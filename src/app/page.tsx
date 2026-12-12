/** Temporary placeholder (lead). The ui-public session replaces this with the editorial landing. */
import { getTranslations } from "next-intl/server";

export default async function Home() {
  const t = await getTranslations("common");
  return (
    <main className="min-h-dvh bg-bg text-ink p-10">
      <h1 className="font-display text-5xl">ATELIER 3D</h1>
      <p className="font-text text-ink-2 mt-4 border-t border-line pt-4">{t("meta.description")}</p>
      <p className="font-mono text-ink-3 mt-2 text-xs">{t("tagline")}</p>
    </main>
  );
}
