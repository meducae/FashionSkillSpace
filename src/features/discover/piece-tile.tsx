"use client";
/**
 * One approved piece on Discover's contact sheet. Pressing it opens the piece in the light 3D viewer,
 * with its credits (masthead), sign-off and design note beside it.
 */
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Button, Dialog, DialogTrigger, Heading, Modal, ModalOverlay } from "react-aria-components";
import type { PublicPieceDTO, VersionDetail } from "@/contracts/domain";
import { fetchVersionDetail } from "@/features/shell/api-client";
import { cx, DemoDataMark } from "@/features/shell/editorial";
import { useRoleLabels } from "@/features/shell/labels";
import { routes } from "@/features/shell/routes";
import { VIEWER_READY, ViewerStage } from "@/features/shell/viewer-stage";
import styles from "./piece-tile.module.css";

function previewOf(piece: PublicPieceDTO) {
  const p = piece.version.previews;
  return p.find((x) => x.view === "three_quarter") ?? p.find((x) => x.view === "front") ?? p[0] ?? null;
}

export function PieceTile({ piece, size = "md" }: { piece: PublicPieceDTO; size?: "md" | "lg" }) {
  const t = useTranslations("discover.piece");
  const roles = useRoleLabels();
  const preview = previewOf(piece);
  const credits = piece.credits.slice(0, 3);

  return (
    <figure className="group flex flex-col">
      <DialogTrigger>
        <div className="relative">
          <Button
            aria-label={VIEWER_READY ? t("open", { title: piece.design.title }) : t("openPlain", { title: piece.design.title })}
            className={cx(
              "relative block w-full overflow-hidden bg-surface-2 outline-none",
              size === "lg" ? "aspect-[4/5] lg:aspect-[5/6]" : "aspect-[4/5]",
              "data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-solid data-focus-visible:outline-focus",
            )}
          >
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element -- version previews are served by the authorised blob route
              <img
                src={preview.url}
                alt=""
                width={preview.width}
                height={preview.height}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-contain transition-transform duration-[var(--a-dur-4)] ease-atelier-out group-hover:scale-[1.02] motion-reduce:transition-none"
              />
            ) : null}
          </Button>
          {/* Visible labels sit beside the button, not inside it, so its accessible name stays "Open … in 3D". */}
          {!preview ? (
            <span className="pointer-events-none absolute inset-0 flex flex-col justify-end p-5 text-left">
              <span className="font-mono text-label text-ink-3 uppercase">{t("noPreview")}</span>
              <span className="mt-2 font-display text-display-sm text-ink-2">{piece.design.title}</span>
            </span>
          ) : null}
          <span className="pointer-events-none absolute top-3 left-3 flex items-center gap-2">
            <span className="bg-bg px-1.5 py-px font-mono text-label text-ink uppercase">
              {t("version", { number: piece.version.number })}
            </span>
            {piece.isSeed ? <DemoDataMark className="bg-bg" /> : null}
          </span>
        </div>
        <PieceViewer piece={piece} />
      </DialogTrigger>
      <figcaption className="mt-3 grid grid-cols-[1fr_auto] gap-x-4">
        <div className="min-w-0">
          <p className="font-mono text-label text-ink-3 uppercase">
            {piece.design.category}
            {piece.brief ? ` · ${piece.brief.brand.name}` : ""}
          </p>
          <p className={cx("mt-1 font-display", size === "lg" ? "text-display-sm" : "text-display-xs")}>{piece.design.title}</p>
          {credits.length > 0 ? (
            <p className="mt-1.5 text-ui-md text-ink-2">
              {credits.map((c, i) => (
                <span key={`${c.user.id}-${c.role}`}>
                  {i > 0 ? <span className="text-ink-3"> · </span> : null}
                  {c.user.name} <span className="text-ink-3">{roles.short(c.role)}</span>
                </span>
              ))}
            </p>
          ) : null}
        </div>
        {piece.approval ? (
          <p className="text-right text-ui-sm text-ink-3">{t("approvedBy", { name: piece.approval.reviewer.name })}</p>
        ) : null}
      </figcaption>
    </figure>
  );
}

function PieceViewer({ piece }: { piece: PublicPieceDTO }) {
  const t = useTranslations("discover.piece");
  const tv = useTranslations("discover.piece.viewer");
  const roles = useRoleLabels();
  const format = useFormatter();

  return (
    <ModalOverlay isDismissable className={styles.overlay}>
      <Modal className={styles.modal}>
        <Dialog className="grid h-full grid-rows-[minmax(0,1fr)_auto] outline-none lg:grid-cols-[minmax(0,1.6fr)_minmax(22rem,1fr)] lg:grid-rows-1">
          {({ close }) => (
            <>
              <div className="relative min-h-[52dvh] bg-surface-2 lg:min-h-0">
                {VIEWER_READY ? (
                  <>
                    <ViewerLoader versionId={piece.version.id} />
                    <p className="pointer-events-none absolute bottom-3 left-3 font-mono text-label text-ink-3 uppercase">
                      {tv("interact")}
                    </p>
                  </>
                ) : previewOf(piece) ? (
                  // eslint-disable-next-line @next/next/no-img-element -- version previews are served by the authorised blob route
                  <img src={previewOf(piece)!.url} alt="" className="absolute inset-0 h-full w-full object-contain" />
                ) : (
                  <p className="absolute inset-0 flex items-center justify-center font-mono text-label text-ink-3 uppercase">
                    {t("noPreview")}
                  </p>
                )}
              </div>
              <div className="flex max-h-[48dvh] flex-col overflow-y-auto border-t border-line bg-bg lg:max-h-none lg:border-t-0 lg:border-l">
                <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 font-mono text-label text-ink-3 uppercase">
                      <span>{t("version", { number: piece.version.number })}</span>
                      <span>{piece.design.category}</span>
                      {piece.isSeed ? <DemoDataMark /> : null}
                    </p>
                    <Heading slot="title" className="mt-2 font-display text-display-sm">
                      {piece.design.title}
                    </Heading>
                  </div>
                  <Button
                    onPress={close}
                    className="shrink-0 text-ui-sm tracking-caps text-ink-2 uppercase outline-none hover:text-ink data-focus-visible:outline-2 data-focus-visible:outline-solid data-focus-visible:outline-focus"
                  >
                    {tv("close")}
                  </Button>
                </div>

                <dl className="divide-y divide-line px-5">
                  {piece.version.note ? (
                    <div className="py-4">
                      <dt className="font-mono text-label text-ink-3 uppercase">{tv("versionNote")}</dt>
                      <dd className="mt-1.5 text-body-sm text-ink">{piece.version.note}</dd>
                    </div>
                  ) : null}
                  <div className="py-4">
                    <dt className="font-mono text-label text-ink-3 uppercase">{t("credits")}</dt>
                    <dd className="mt-2">
                      <ul className="flex flex-col gap-2.5">
                        {piece.credits.map((c) => (
                          <li key={`${c.user.id}-${c.role}`} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3">
                            <Link
                              href={routes.folio(c.user.handle)}
                              className="text-body-sm text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink"
                            >
                              {c.user.name}
                            </Link>
                            <span className="font-mono text-label text-ink-3 uppercase">{roles.short(c.role)}</span>
                            {c.contribution ? (
                              <span className="col-span-2 text-ui-md text-ink-2">{c.contribution}</span>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    </dd>
                  </div>
                  {piece.approval ? (
                    <div className="py-4">
                      <dt className="font-mono text-label text-ink-3 uppercase">{tv("approval")}</dt>
                      <dd className="mt-1.5 text-body-sm text-ink">
                        {t("approvedBy", { name: piece.approval.reviewer.name })}
                        <span className="text-ink-3"> · {roles.name(piece.approval.reviewerRole)}</span>
                        <span className="block font-mono text-ui-sm text-ink-3">
                          {format.dateTime(new Date(piece.approval.decidedAt), { dateStyle: "medium" })}
                        </span>
                      </dd>
                    </div>
                  ) : null}
                  {piece.brief ? (
                    <div className="py-4">
                      <dt className="font-mono text-label text-ink-3 uppercase">{tv("brief")}</dt>
                      <dd className="mt-1.5 text-body-sm">
                        <Link
                          href={routes.brief(piece.brief.id)}
                          className="text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink"
                        >
                          {piece.brief.title}
                        </Link>
                        <span className="block text-ui-md text-ink-2">
                          <Link href={routes.house(piece.brief.brand.slug)} className="hover:underline">
                            {piece.brief.brand.name}
                          </Link>
                        </span>
                      </dd>
                    </div>
                  ) : null}
                  <div className="py-4">
                    <dt className="font-mono text-label text-ink-3 uppercase">{tv("project")}</dt>
                    <dd className="mt-1.5 text-body-sm text-ink">{piece.project.title}</dd>
                  </div>
                </dl>
              </div>
            </>
          )}
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}

/** Loads the version's design state when the viewer opens (real loading / error states). */
function ViewerLoader({ versionId }: { versionId: string }) {
  const tv = useTranslations("discover.piece.viewer");
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; detail: VersionDetail | null; failed: boolean } | null>(null);
  const key = `${versionId}:${attempt}`;

  useEffect(() => {
    const controller = new AbortController();
    fetchVersionDetail(versionId, controller.signal).then((res) => {
      if (res.ok) setResult({ key, detail: res.data, failed: false });
      else if (res.code !== "aborted") setResult({ key, detail: null, failed: true });
    });
    return () => controller.abort();
  }, [versionId, key]);

  const current = result?.key === key ? result : null;
  if (!current) {
    return (
      <div className="flex h-full items-center justify-center" role="status">
        <span className="font-mono text-label text-ink-3 uppercase">{tv("loading")}</span>
      </div>
    );
  }
  if (current.failed || !current.detail) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3" role="alert">
        <p className="text-ui-md text-ink-2">{tv("error")}</p>
        <button
          type="button"
          onClick={() => setAttempt((n) => n + 1)}
          className="text-ui-sm tracking-caps text-ink uppercase underline underline-offset-4"
        >
          {tv("retry")}
        </button>
      </div>
    );
  }
  return <ViewerStage state={current.detail.state} className="absolute inset-0" />;
}
