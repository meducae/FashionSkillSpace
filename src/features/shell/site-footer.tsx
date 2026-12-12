import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Frame } from "./editorial";
import { LocaleSwitch } from "./locale-switch";
import { routes } from "./routes";
import type { ShellViewer } from "./types";

const linkClass = "text-body-sm text-ink-inverse/80 transition-colors hover:text-ink-inverse";
const headClass = "mb-4 font-mono text-label text-ink-inverse/55 uppercase";

export async function SiteFooter({ viewer }: { viewer: ShellViewer | null }) {
  const [t, tc] = await Promise.all([getTranslations("shell"), getTranslations("common")]);
  const verbs = tc("tagline")
    .split(/(?<=\.)\s+/)
    .filter(Boolean);

  return (
    <footer className="bg-surface-inverse text-ink-inverse">
      <Frame className="pt-16 pb-10 lg:pt-24">
        <p className="max-w-[16ch] font-display text-display-lg">
          {verbs.map((verb, i) => (
            <span key={i} className="block">
              {verb}
            </span>
          ))}
        </p>

        <div className="mt-16 grid grid-cols-1 gap-10 border-t border-ink-inverse/15 pt-10 sm:grid-cols-2 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="font-display text-display-xs tracking-[0.2em] uppercase">
              Atelier <span className="align-top font-mono text-label">3D</span>
            </p>
            <p className="mt-4 max-w-[46ch] text-body-sm text-ink-inverse/70">{t("footer.statement")}</p>
          </div>
          <nav aria-label={t("footer.explore")} className="lg:col-span-2">
            <h2 className={headClass}>{t("footer.explore")}</h2>
            <ul className="flex flex-col gap-2.5">
              <li>
                <Link className={linkClass} href={routes.discover}>
                  {t("nav.discover")}
                </Link>
              </li>
              <li>
                <Link className={linkClass} href={routes.briefs}>
                  {t("nav.briefs")}
                </Link>
              </li>
              <li>
                <Link className={linkClass} href={routes.houses}>
                  {t("nav.houses")}
                </Link>
              </li>
            </ul>
          </nav>
          <nav aria-label={t("footer.participate")} className="lg:col-span-2">
            <h2 className={headClass}>{t("footer.participate")}</h2>
            <ul className="flex flex-col gap-2.5">
              {viewer ? (
                <>
                  <li>
                    <Link className={linkClass} href={routes.studio}>
                      {t("footer.studio")}
                    </Link>
                  </li>
                  <li>
                    <Link className={linkClass} href={routes.folio(viewer.handle)}>
                      {t("account.folio")}
                    </Link>
                  </li>
                </>
              ) : (
                <>
                  <li>
                    <Link className={linkClass} href={routes.signin}>
                      {t("footer.signIn")}
                    </Link>
                  </li>
                  <li>
                    <Link className={linkClass} href={routes.signup}>
                      {t("footer.join")}
                    </Link>
                  </li>
                </>
              )}
            </ul>
          </nav>
          <div className="lg:col-span-3">
            <h2 className={headClass}>{t("footer.colophon")}</h2>
            <ul className="flex flex-col gap-2.5">
              <li>
                <Link className={linkClass} href={routes.credits}>
                  {t("footer.credits")}
                </Link>
              </li>
            </ul>
            <LocaleSwitch tone="inverse" className="mt-6" />
          </div>
        </div>

        <div className="mt-16 flex flex-col gap-2 border-t border-ink-inverse/15 pt-6 font-mono text-label text-ink-inverse/55 lg:flex-row lg:gap-8">
          <p>{t("footer.hackathon")}</p>
          <p>{t("footer.demoNote")}</p>
          <p>{t("footer.aiNote")}</p>
        </div>
      </Frame>
    </footer>
  );
}
