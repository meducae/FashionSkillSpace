"use client";
/**
 * Selected work: the Folio's portfolio items, one at a time on an interactive 3D stage (light AtelierViewer),
 * with the version's credits and the evidence that stands behind it. A strip of previews switches the piece.
 */
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import type { PortfolioItemDTO, UserSummary } from "@/contracts/domain";
import { cx } from "@/features/shell/editorial";
import { useRoleLabels } from "@/features/shell/labels";
import { VIEWER_READY, ViewerStage } from "@/features/shell/viewer-stage";
import { routes } from "@/features/shell/routes";
import { buttonStyles } from "@/ui/button-styles";
import { Icon } from "@/icons";

function previewUrl(item: PortfolioItemDTO): string | null {
  const p = item.version.previews;
  return (p.find((x) => x.view === "three_quarter") ?? p.find((x) => x.view === "front") ?? p[0])?.url ?? null;
}

export function SelectedWork({
  items,
  people,
  isOwner,
  evidenceLabels,
}: {
  items: PortfolioItemDTO[];
  /** userId → person, for resolving version credits to names. */
  people: Record<string, UserSummary>;
  isOwner: boolean;
  /** evidenceId → "Approved by …, House" (computed on the server from the visible evidence). */
  evidenceLabels: Record<string, string>;
}) {
  const t = useTranslations("folio.work");
  const roles = useRoleLabels();
  const ordered = [...items].sort((a, b) => a.order - b.order);
  const [selectedId, setSelectedId] = useState(ordered[0]?.id ?? null);
  const current = ordered.find((i) => i.id === selectedId) ?? ordered[0] ?? null;

  return (
    <section id="work" aria-labelledby="work-title" className="scroll-mt-28 pt-8 pb-14 lg:py-20">
      <h2 id="work-title" className="sr-only">
        {t("title")}
      </h2>

      {!current ? (
        <div className="mt-6 border-t border-line py-10">
          <p className="text-body-md text-ink-2">{t("empty")}</p>
          {isOwner ? (
            <>
              <p className="mt-2 text-body-sm text-ink-2">{t("emptyOwn")}</p>
              {/* Your own empty portfolio starts where all work starts (UX v3: one Create). */}
              <Link href={routes.create} className={cx(buttonStyles({ variant: "secondary", size: "md" }), "mt-6")}>
                <Icon name="plus" size={16} />
                {t("create")}
              </Link>
            </>
          ) : null}
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-x-6 gap-y-8 lg:grid-cols-12">
          {VIEWER_READY ? (
            <figure className="lg:col-span-7">
              <div className="relative aspect-[4/5] w-full overflow-hidden bg-surface-2 lg:aspect-square">
                <ViewerStage
                  key={current.version.id}
                  state={current.version.state}
                  className="absolute inset-0"
                  hint={t("interact")}
                  fallback={
                    previewUrl(current) ? (
                      // eslint-disable-next-line @next/next/no-img-element -- previews come from the authorised blob route
                      <img src={previewUrl(current)!} alt="" className="absolute inset-0 h-full w-full object-contain" />
                    ) : undefined
                  }
                />
              </div>
            </figure>
          ) : previewUrl(current) ? (
            <figure className="lg:col-span-7">
              <div className="relative aspect-[4/5] w-full overflow-hidden bg-surface-2 lg:aspect-square">
                {/* eslint-disable-next-line @next/next/no-img-element -- previews come from the authorised blob route */}
                <img src={previewUrl(current)!} alt="" className="absolute inset-0 h-full w-full object-contain" />
              </div>
            </figure>
          ) : null}

          <div className={VIEWER_READY || previewUrl(current) ? "flex flex-col lg:col-span-5" : "flex flex-col lg:col-span-8"}>
            <p className="text-ui-md text-ink-2">
              {t("version", { number: current.version.number })} · {current.design.title}
            </p>
            <h3 className="mt-3 font-display text-display-md font-bold">{current.title}</h3>
            {current.statement ? <p className="mt-4 max-w-[52ch] text-body-md text-ink-2">{current.statement}</p> : null}

            <dl className="mt-8 divide-y divide-line border-y border-line">
              <div className="grid grid-cols-[8rem_1fr] gap-4 py-3">
                <dt className="text-ui-md text-ink-2">{t("project")}</dt>
                <dd className="text-body-sm text-ink">{current.project.title}</dd>
              </div>
              {current.version.credits.length > 0 ? (
                <div className="grid grid-cols-[8rem_1fr] gap-4 py-3">
                  <dt className="text-ui-md text-ink-2">{t("credits")}</dt>
                  <dd>
                    <ul className="flex flex-col gap-2">
                      {current.version.credits.map((c) => {
                        const person = people[c.userId];
                        return (
                          <li key={`${c.userId}-${c.role}`} className="text-body-sm">
                            <span className="text-ink">
                              {person ? (
                                <Link href={`/u/${encodeURIComponent(person.handle)}`} className="underline decoration-line-strong underline-offset-4 hover:decoration-ink">
                                  {person.name}
                                </Link>
                              ) : null}
                            </span>
                            <span className="text-ink-2">
                              {person ? " · " : ""}
                              {roles.name(c.role)}
                            </span>
                            {c.contribution ? <span className="block text-ui-md text-ink-2">{c.contribution}</span> : null}
                          </li>
                        );
                      })}
                    </ul>
                  </dd>
                </div>
              ) : null}
              {current.evidenceIds.length > 0 ? (
                <div className="grid grid-cols-[8rem_1fr] gap-4 py-3">
                  <dt className="text-ui-md text-ink-2">{t("evidence")}</dt>
                  <dd className="flex flex-col items-start gap-1.5">
                    {current.evidenceIds
                      .filter((id) => evidenceLabels[id])
                      .map((id) => (
                        <a
                          key={id}
                          href={`#evidence-${id}`}
                          className="border-b border-line-strong text-body-sm text-ink hover:border-ink"
                        >
                          {evidenceLabels[id]}
                        </a>
                      ))}
                  </dd>
                </div>
              ) : null}
            </dl>

            {ordered.length > 1 ? (
              <div className="mt-8">
                <p className="text-ui-md text-ink-2">{t("more")}</p>
                <ul className="mt-3 grid grid-cols-4 gap-3">
                  {ordered.map((item) => {
                    const thumb = previewUrl(item);
                    const active = item.id === current.id;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          aria-pressed={active}
                          aria-label={t("show", { title: item.title })}
                          onClick={() => setSelectedId(item.id)}
                          className={cx(
                            "block aspect-square w-full overflow-hidden border bg-surface-2 transition-colors",
                            active ? "border-ink" : "border-transparent hover:border-line-strong",
                          )}
                        >
                          {thumb ? (
                            // eslint-disable-next-line @next/next/no-img-element -- previews come from the authorised blob route
                            <img src={thumb} alt="" className="h-full w-full object-contain" loading="lazy" />
                          ) : (
                            <span className="flex h-full items-end p-1.5 text-left text-ui-md text-ink-2">
                              {t("noPreview")}
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </section>
  );
}
