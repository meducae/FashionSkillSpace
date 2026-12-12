/** Temporary placeholder (lead). The ui-public session replaces this with the editorial landing. */
import { getTranslations } from "next-intl/server";

export default async function Home() {
  const t = await getTranslations("common");
  return (
    <main>
      <h1>ATELIER 3D</h1>
      <p>{t("meta.description")}</p>
    </main>
  );
}
