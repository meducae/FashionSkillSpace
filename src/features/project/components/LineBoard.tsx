"use client";
/**
 * The Line board — every piece's Line head side by side with its palette strip: the fashion "line review".
 * Open alternatives sit under each piece with their approval state; the art director adopts one into the line or
 * closes it from here.
 */
import { RelativeTime } from "@/features/workspace/ui/RelativeTime";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useNow, useTranslations } from "next-intl";
import type { AlternativeSummary } from "@/contracts/domain";
import type { Capability } from "@/contracts/roles";
import { Icon } from "@/icons";
import NextLink from "next/link";
import { AlertDialog, Button, EmptyState, Link, buttonStyles, toast } from "@/ui";
import { api } from "@/features/workspace/data/api";
import type { ProjectPiece } from "../data/types";
import { PaletteBlock, PaletteStrip } from "./PaletteStrip";
import { PreviewImage } from "./PreviewImage";

type Pending = {
  kind: "adopt" | "archive";
  alt: AlternativeSummary;
  piece: ProjectPiece;
} | null;

export function LineBoard({
  projectId,
  pieces,
  capabilities,
  headApproved,
}: {
  projectId: string;
  pieces: ProjectPiece[];
  capabilities: Capability[];
  /** Approval of each alternative head, keyed by version id. */
  headApproved: Record<string, boolean>;
}) {
  const t = useTranslations("project");
  const now = useNow({ updateInterval: 60_000 });
  const router = useRouter();
  const [pending, setPending] = useState<Pending>(null);
  const [busy, setBusy] = useState(false);
  const canAdopt = capabilities.includes("alternative.adopt");

  if (pieces.length === 0) {
    return (
      <EmptyState
        size="page"
        align="start"
        title={t("line.emptyTitle")}
        description={t("line.emptyBody")}
        action={
          capabilities.includes("design.create") ? (
            <NextLink href={`/create?project=${encodeURIComponent(projectId)}`} className={buttonStyles({ variant: "primary", size: "md" })}>
              {t("create.open")}
            </NextLink>
          ) : undefined
        }
      />
    );
  }

  async function confirm() {
    if (!pending) return;
    setBusy(true);
    try {
      if (pending.kind === "adopt") {
        const line = pending.piece.design.alternatives.find(
          (a) => a.kind === "main",
        );
        const v = await api.adoptAlternative(pending.alt.id, {
          expectedLineHeadId: line?.headVersionId ?? null,
        });
        toast({
          title: t("line.adopted", {
            name: pending.alt.name,
            number: v.number,
          }),
          tone: "success",
        });
      } else {
        await api.archiveAlternative(pending.alt.id);
        toast({
          title: t("line.archived", { name: pending.alt.name }),
          tone: "neutral",
        });
      }
      setPending(null);
      router.refresh();
    } catch {
      toast({ title: t("line.actionFailed"), tone: "danger" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <ol className="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-x-6 gap-y-10">
        {pieces.map((piece) => {
          const { design, palette } = piece;
          const head = design.line;
          const preview =
            head?.previews.find((p) => p.view === "front") ?? head?.previews[0];
          const alternatives = design.alternatives.filter(
            (a) => a.kind !== "main" && a.status === "open",
          );
          return (
            <li key={design.id} className="flex flex-col gap-3">
              <div className="relative">
                <Link
                  href={`/projects/${projectId}/atelier/${design.id}`}
                  className="group block aspect-[4/5] overflow-hidden rounded-media bg-surface-2"
                  aria-label={t("line.open", { title: design.title })}
                >
                  {preview ? (
                    <PreviewImage
                      key={preview.url}
                      src={preview.url}
                      fallback={<PaletteBlock palette={palette} className="h-full w-full" />}
                      className="transition-transform duration-(--a-dur-4) ease-atelier-out group-hover:scale-[1.015]"
                    />
                  ) : (
                    <PaletteBlock palette={palette} className="h-full w-full" />
                  )}
                </Link>
                {/* Visible text stays outside the link so its accessible name matches (WCAG 2.5.3). */}
                {!preview && (
                  <span className="pointer-events-none absolute bottom-2 left-2 rounded-control bg-surface/90 px-1.5 py-0.5 text-ui-xs text-ink-2">
                    {head ? t("line.noPreview") : t("line.noVersion")}
                  </span>
                )}
              </div>
              <div className="flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="font-display text-display-xs text-ink">
                    {design.title}
                  </h3>
                </div>
                <PaletteStrip
                  palette={palette}
                  label={t("line.palette", {
                    colours: palette.map((p) => p.hex).join(", "),
                  })}
                />
                <p className="text-ui-sm text-ink-3">
                  {t(`category.${design.category}` as never)}
                  {head && (
                    <>
                      {` · ${head.author.name} · `}
                      <RelativeTime value={head.createdAt} now={now} />
                    </>
                  )}
                </p>
                {head?.approved ? (
                  <p className="inline-flex items-center gap-1.5 text-ui-sm text-success">
                    <Icon name="verified" size={16} />
                    {t("line.headApproved")}
                  </p>
                ) : head ? (
                  <p className="text-ui-sm text-ink-3">
                    {t("line.headNotApproved")}
                  </p>
                ) : null}
              </div>

              {alternatives.length > 0 && (
                <ul
                  className="flex flex-col border-t border-line"
                  aria-label={t("line.alternatives", { title: design.title })}
                >
                  {alternatives.map((alt) => {
                    const approved = alt.headVersionId
                      ? headApproved[alt.headVersionId]
                      : false;
                    return (
                      <li
                        key={alt.id}
                        className="flex flex-col gap-1.5 border-b border-line py-2 text-ui-sm"
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <Icon
                            name="alternative"
                            size={16}
                            className="shrink-0 text-ink-3"
                          />
                          <span className="min-w-0 flex-1 truncate text-ink">
                            {alt.name}
                          </span>
                          {approved && (
                            <span className="shrink-0 text-ui-xs text-success">
                              {t("line.approvedParallel")}
                            </span>
                          )}
                        </span>
                        <span className="flex items-center gap-2 pl-6">
                          <span className="min-w-0 flex-1 truncate text-ui-xs text-ink-3">
                            {t(`kind.${alt.kind}` as never)}
                          </span>
                          {canAdopt && alt.headVersionId && (
                            <span className="flex shrink-0 gap-1">
                              <Button
                                size="xs"
                                variant="secondary"
                                onPress={() =>
                                  setPending({ kind: "adopt", alt, piece })
                                }
                              >
                                {t("line.adopt")}
                              </Button>
                              <Button
                                size="xs"
                                variant="quiet"
                                onPress={() =>
                                  setPending({ kind: "archive", alt, piece })
                                }
                              >
                                {t("line.archive")}
                              </Button>
                            </span>
                          )}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
              <Link
                href={`/projects/${projectId}/atelier/${design.id}`}
                variant="quiet"
                className="self-start text-ui-sm"
              >
                {t("line.openAtelier")}
              </Link>
            </li>
          );
        })}
      </ol>
      {pending && (
        <AlertDialog
          isOpen
          onOpenChange={(open) => !open && !busy && setPending(null)}
          title={
            pending.kind === "adopt"
              ? t("line.adoptTitle", { name: pending.alt.name })
              : t("line.archiveTitle", { name: pending.alt.name })
          }
          description={
            pending.kind === "adopt"
              ? t("line.adoptBody", {
                  name: pending.alt.name,
                  piece: pending.piece.design.title,
                })
              : t("line.archiveBody", { name: pending.alt.name })
          }
          confirmLabel={
            pending.kind === "adopt"
              ? t("line.adoptConfirm")
              : t("line.archiveConfirm")
          }
          tone={pending.kind === "archive" ? "danger" : "neutral"}
          isPending={busy}
          onConfirm={confirm}
        />
      )}
    </>
  );
}
