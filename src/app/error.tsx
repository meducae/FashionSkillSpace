"use client"; // Error boundaries must be Client Components.

import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { HeaderBar } from "@/features/shell/header-bar";
import { routes } from "@/features/shell/routes";
import { StatusPage } from "@/features/shell/status-page";

function digestOf(error: unknown): string | null {
  if (error && typeof error === "object" && "digest" in error && typeof error.digest === "string") return error.digest;
  return null;
}

export default function RouteError({ error, retry }: { error: unknown; retry: () => void }) {
  const t = useTranslations("shell.error");
  const digest = digestOf(error);

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-dvh flex-col bg-bg text-ink">
      <header className="border-b border-line bg-bg">
        <HeaderBar viewer={null} showAccount={false} />
      </header>
      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        <StatusPage
          eyebrow={t("eyebrow")}
          title={t("title")}
          body={t("body")}
          actions={[
            { label: t("retry"), onPress: retry, primary: true },
            { label: t("home"), href: routes.home },
          ]}
          aside={digest ? <p className="font-mono text-ui-sm text-ink-3">{t("reference", { digest })}</p> : null}
        />
      </main>
    </div>
  );
}
