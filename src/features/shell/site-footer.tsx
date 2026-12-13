import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Frame } from "./editorial";
import { LocaleSwitch } from "./locale-switch";
import { routes } from "./routes";
import type { ShellViewer } from "./types";
import { Wordmark } from "./wordmark";

const linkClass =
  "rounded-control text-body-sm text-ink-2 transition-colors hover:text-ink outline-none data-[focus-visible]:outline-2 focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-4 focus-visible:outline-focus";

/** One quiet row: the mark, where to go, the language. The value is said once, on the landing (copy-v2 rule 7). */
export async function SiteFooter({ viewer }: { viewer: ShellViewer | null }) {
  const t = await getTranslations("shell");
  const links = [
    { href: routes.discover, label: t("nav.discover") },
    { href: routes.briefs, label: t("nav.briefs") },
    { href: routes.houses, label: t("nav.houses") },
    ...(viewer
      ? [
          { href: routes.studio, label: viewer.isBrandRep ? t("nav.briefs") : t("nav.projects") },
          { href: routes.folio(viewer.handle), label: t("account.folio") },
        ]
      : [
          { href: routes.signin, label: t("footer.signIn") },
          { href: routes.signup, label: t("footer.join") },
        ]),
    { href: routes.credits, label: t("footer.credits") },
  ];

  return (
    <footer className="border-t border-line bg-bg text-ink">
      <Frame className="flex flex-col gap-10 pt-14 pb-8 lg:pt-20">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <Wordmark height={30} />
          <nav aria-label={t("footer.explore")}>
            <ul className="flex flex-wrap gap-x-7 gap-y-3">
              {links.map((l) => (
                <li key={l.href}>
                  <Link className={linkClass} href={l.href}>
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <div className="flex justify-end border-t border-line pt-6">
          <LocaleSwitch />
        </div>
      </Frame>
    </footer>
  );
}
