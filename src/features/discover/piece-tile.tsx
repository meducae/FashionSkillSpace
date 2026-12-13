"use client";
/**
 * One approved piece on Discover's contact sheet. Pressing it opens the piece in the light 3D viewer,
 * with its credits (masthead), sign-off and design note beside it.
 */
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import {
  Button,
  Dialog,
  DialogTrigger,
  Heading,
  Modal,
  ModalOverlay,
} from "react-aria-components";
import type { PublicPieceDTO, VersionDetail } from "@/contracts/domain";
import { fetchVersionDetail } from "@/features/shell/api-client";
import { DemoDataMark, MetaLine, cx } from "@/features/shell/editorial";
import { useRoleLabels } from "@/features/shell/labels";
import { routes } from "@/features/shell/routes";
import { VIEWER_READY, ViewerStage } from "@/features/shell/viewer-stage";
import { Skeleton } from "@/ui/states";
import styles from "./piece-tile.module.css";

function previewOf(piece: PublicPieceDTO) {
  const p = piece.version.previews;
  return (
    p.find((x) => x.view === "three_quarter") ??
    p.find((x) => x.view === "front") ??
    p[0] ??
    null
  );
}

export function PieceTile({
  piece,
  size = "md",
  colours = [],
}: {
  piece: PublicPieceDTO;
  size?: "md" | "lg";
  /** The colours the designer set (design state), shown as a strip until a rendered preview exists. */
  colours?: readonly string[];
}) {
  const t = useTranslations("discover.piece");
  const roles = useRoleLabels();
  const preview = previewOf(piece);
  const credits = piece.credits.slice(0, 3);
  // Version previews (design-system §11): garment on the viewport ground; a skeleton while loading; any error falls
  // back silently to the colour strip.
  const [previewState, setPreviewState] = useState<
    "loading" | "loaded" | "failed"
  >("loading");
  const showPreview = !!preview && previewState !== "failed";

  return (
    <figure className="group flex flex-col">
      <DialogTrigger>
        <div className="relative">
          <Button
            aria-label={
              VIEWER_READY
                ? t("open", { title: piece.design.title })
                : t("openPlain", { title: piece.design.title })
            }
            className={cx(
              "relative block w-full overflow-hidden rounded-none outline-none",
              showPreview ? "bg-viewport" : "bg-surface-2",
              "aspect-[3/4]",
              "data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-solid data-focus-visible:outline-focus",
            )}
          >
            {showPreview ? (
              <>
                <span
                  aria-hidden="true"
                  className="absolute inset-0 [background:radial-gradient(ellipse_60%_55%_at_50%_42%,var(--a-viewport-lift),transparent_72%)]"
                />
                {previewState === "loading" ? (
                  <Skeleton className="absolute inset-0 rounded-none opacity-60" />
                ) : null}
                {/* eslint-disable-next-line @next/next/no-img-element -- version previews are served by the authorised blob route */}
                <img
                  ref={(el) => {
                    // Cached images can finish before hydration attaches onLoad.
                    if (
                      el?.complete &&
                      el.naturalWidth > 0 &&
                      previewState === "loading"
                    )
                      setPreviewState("loaded");
                  }}
                  src={preview!.url}
                  alt=""
                  width={preview!.width}
                  height={preview!.height}
                  loading="lazy"
                  decoding="async"
                  onLoad={() => setPreviewState("loaded")}
                  onError={() => setPreviewState("failed")}
                  className={cx(
                    "absolute inset-0 m-auto h-[86%] w-full object-contain [object-position:50%_45%]",
                    "transition-[transform,opacity] duration-[var(--a-dur-4)] ease-atelier-out group-hover:scale-[1.02] motion-reduce:transition-none",
                    previewState === "loaded" ? "opacity-100" : "opacity-0",
                  )}
                />
              </>
            ) : colours.length > 0 ? (
              <span
                aria-hidden="true"
                className="absolute inset-0 flex gap-1.5 bg-bg"
              >
                {colours.map((hex) => (
                  <span
                    key={hex}
                    className="flex-1"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </span>
            ) : null}
          </Button>
          {/* Visible labels sit beside the button, not inside it, so its accessible name stays "Open … in 3D". */}
          {!showPreview && colours.length === 0 ? (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex flex-col justify-end p-6 text-left"
            >
              <span
                className={cx(
                  "font-display font-bold text-ink-2 text-balance",
                  size === "lg" ? "text-display-md" : "text-display-sm",
                )}
              >
                {piece.design.title}
              </span>
            </span>
          ) : null}
        </div>
        <PieceViewer piece={piece} />
      </DialogTrigger>
      {/* One stack at every width: narrow tiles never squeeze metadata against the sign-off line. */}
      <figcaption className="mt-3 flex min-w-0 flex-col">
        <MetaLine
          className="text-ink-3"
          items={[
            piece.design.category,
            piece.brief?.brand.name,
            piece.isSeed ? <DemoDataMark key="demo" /> : null,
          ]}
        />
        <p
          className={cx(
            "mt-1 font-display font-semibold",
            size === "lg" ? "text-display-sm" : "text-display-xs",
          )}
        >
          {piece.design.title}
        </p>
        {credits.length > 0 ? (
          <p className="mt-1.5 text-ui-md text-ink-2">
            {credits.map((c, i) => (
              <span key={`${c.user.id}-${c.role}`}>
                {i > 0 ? <span className="text-ink-3"> · </span> : null}
                {c.user.name}{" "}
                <span className="text-ink-3">{roles.short(c.role)}</span>
              </span>
            ))}
          </p>
        ) : null}
        {piece.approval ? (
          <p className="mt-1 text-ui-sm text-ink-3">
            {t("approvedBy", { name: piece.approval.reviewer.name })}
          </p>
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
                    <ViewerLoader
                      versionId={piece.version.id}
                      previewUrl={previewOf(piece)?.url ?? null}
                      hint={tv("interact")}
                    />
                  </>
                ) : previewOf(piece) ? (
                  // eslint-disable-next-line @next/next/no-img-element -- version previews are served by the authorised blob route
                  <img
                    src={previewOf(piece)!.url}
                    alt=""
                    className="absolute inset-0 h-full w-full object-contain"
                  />
                ) : (
                  <p className="absolute inset-0 flex items-center justify-center text-ui-md text-ink-3">
                    {t("noPreview")}
                  </p>
                )}
              </div>
              <div className="flex max-h-[48dvh] flex-col overflow-y-auto border-t border-line bg-bg lg:max-h-none lg:border-t-0 lg:border-l">
                <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
                  <div className="min-w-0">
                    <MetaLine
                      items={[
                        piece.design.category,
                        piece.isSeed ? <DemoDataMark key="demo" /> : null,
                      ]}
                    />
                    <Heading
                      slot="title"
                      className="mt-2 font-display text-display-sm"
                    >
                      {piece.design.title}
                    </Heading>
                  </div>
                  <Button
                    onPress={close}
                    className="shrink-0 text-ui-md text-ink-2 outline-none hover:text-ink data-focus-visible:outline-2 data-focus-visible:outline-solid data-focus-visible:outline-focus"
                  >
                    {tv("close")}
                  </Button>
                </div>

                <dl className="divide-y divide-line px-5">
                  {piece.version.note ? (
                    <div className="py-4">
                      <dt className="text-ui-md text-ink-3">
                        {tv("versionNote")}
                      </dt>
                      <dd className="mt-1.5 text-body-sm text-ink">
                        {piece.version.note}
                      </dd>
                    </div>
                  ) : null}
                  <div className="py-4">
                    <dt className="text-ui-md text-ink-3">{t("credits")}</dt>
                    <dd className="mt-2">
                      <ul className="flex flex-col gap-2.5">
                        {piece.credits.map((c) => (
                          <li
                            key={`${c.user.id}-${c.role}`}
                            className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3"
                          >
                            <Link
                              href={routes.folio(c.user.handle)}
                              className="text-body-sm text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink"
                            >
                              {c.user.name}
                            </Link>
                            <span className="text-ui-md text-ink-3">
                              {roles.short(c.role)}
                            </span>
                            {c.contribution ? (
                              <span className="col-span-2 text-ui-md text-ink-2">
                                {c.contribution}
                              </span>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    </dd>
                  </div>
                  {piece.approval ? (
                    <div className="py-4">
                      <dt className="text-ui-md text-ink-3">
                        {tv("approval")}
                      </dt>
                      <dd className="mt-1.5 text-body-sm text-ink">
                        {t("approvedBy", {
                          name: piece.approval.reviewer.name,
                        })}
                        <span className="text-ink-3">
                          {" "}
                          · {roles.name(piece.approval.reviewerRole)}
                        </span>
                        <span className="block text-ui-sm text-ink-3">
                          {format.dateTime(new Date(piece.approval.decidedAt), {
                            dateStyle: "medium",
                          })}
                        </span>
                      </dd>
                    </div>
                  ) : null}
                  {piece.brief ? (
                    <div className="py-4">
                      <dt className="text-ui-md text-ink-3">{tv("brief")}</dt>
                      <dd className="mt-1.5 text-body-sm">
                        <Link
                          href={routes.brief(piece.brief.id)}
                          className="text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink"
                        >
                          {piece.brief.title}
                        </Link>
                        <span className="block text-ui-md text-ink-2">
                          <Link
                            href={routes.house(piece.brief.brand.slug)}
                            className="hover:underline"
                          >
                            {piece.brief.brand.name}
                          </Link>
                        </span>
                      </dd>
                    </div>
                  ) : null}
                  <div className="py-4">
                    <dt className="text-ui-md text-ink-3">{tv("project")}</dt>
                    <dd className="mt-1.5 text-body-sm text-ink">
                      {piece.project.title}
                    </dd>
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
function ViewerLoader({
  versionId,
  previewUrl,
  hint,
}: {
  versionId: string;
  previewUrl: string | null;
  hint: string;
}) {
  const tv = useTranslations("discover.piece.viewer");
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{
    key: string;
    detail: VersionDetail | null;
    failed: boolean;
  } | null>(null);
  const key = `${versionId}:${attempt}`;

  useEffect(() => {
    const controller = new AbortController();
    fetchVersionDetail(versionId, controller.signal).then((res) => {
      if (res.ok) setResult({ key, detail: res.data, failed: false });
      else if (res.code !== "aborted")
        setResult({ key, detail: null, failed: true });
    });
    return () => controller.abort();
  }, [versionId, key]);

  const current = result?.key === key ? result : null;
  if (!current) {
    return (
      <div className="flex h-full items-center justify-center" role="status">
        <span className="text-ui-md text-ink-3">{tv("loading")}</span>
      </div>
    );
  }
  if (current.failed || !current.detail) {
    return (
      <div
        className="flex h-full flex-col items-center justify-center gap-3"
        role="alert"
      >
        <p className="text-ui-md text-ink-2">{tv("error")}</p>
        <button
          type="button"
          onClick={() => setAttempt((n) => n + 1)}
          className="text-ui-md text-ink underline underline-offset-4"
        >
          {tv("retry")}
        </button>
      </div>
    );
  }
  return (
    <ViewerStage
      state={current.detail.state}
      className="absolute inset-0"
      hint={hint}
      fallback={
        previewUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- version previews are served by the authorised blob route
          <img
            src={previewUrl}
            alt=""
            className="absolute inset-0 h-full w-full object-contain"
          />
        ) : undefined
      }
    />
  );
}
