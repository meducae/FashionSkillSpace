"use client";
/**
 * Mobile studio · Versions sheet: the piece's history as pictures, newest first. Each version shows its preview,
 * number, who saved it and when, its note and its review state. Tap to look at it (read-only); its menu restores it,
 * tries an alternative from it or asks for a review. The main design and alternatives switch at the top.
 */
import { useNow, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import type { VersionSummary } from "@/contracts/domain";
import { Avatar, EmptyState, IconButton, Menu, MenuItem, MenuTrigger, StatusTag } from "@/ui";
import { cx } from "@/ui/cx";
import { PreviewImage } from "@/features/project/components/PreviewImage";
import { shallowEqual, useStore } from "../state/store";
import { isDirty } from "../state/workspace";
import { WsIcon } from "../ui/icons";
import { RelativeTime } from "../ui/RelativeTime";
import { useDates } from "../ui/dates";
import { useWorkspace } from "../WorkspaceContext";

function previewUrl(v: VersionSummary): string | null {
  const p = v.previews.find((x) => x.view === "three_quarter") ?? v.previews.find((x) => x.view === "front") ?? v.previews[0];
  return p?.url ?? null;
}

function Alternatives() {
  const t = useTranslations("workspace");
  const { boot, store, actions } = useWorkspace();
  const current = useStore(store, (s) => s.alternativeId);
  const alts = boot.design.alternatives.filter((a) => a.kind === "main" || a.status === "open");
  if (alts.length < 2) return null;
  return (
    <div role="group" aria-label={t("alternatives.switch")} className="flex shrink-0 gap-2 overflow-x-auto overscroll-x-contain px-4 pb-3 [scrollbar-width:none]">
      {alts.map((alt) => {
        const active = alt.id === current;
        return (
          <button
            key={alt.id}
            type="button"
            aria-pressed={active}
            onClick={() => !active && void actions.switchAlternative(alt.id)}
            className={cx(
              "inline-flex h-11 shrink-0 items-center rounded-pill border px-4 text-ui-sm whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-focus",
              active ? "border-selection bg-selection/10 text-ink" : "border-line text-ink-2 active:bg-surface-2",
            )}
          >
            {alt.kind === "main" ? t("alternatives.line") : alt.name}
          </button>
        );
      })}
    </div>
  );
}

function VersionRow({ version, now }: { version: VersionSummary; now: Date }) {
  const t = useTranslations("workspace");
  const router = useRouter();
  const dates = useDates();
  const { boot, store, actions, caps } = useWorkspace();
  const { isBase, isViewing, viewingAny, dirty } = useStore(
    store,
    (s) => ({ isBase: s.base?.id === version.id, isViewing: s.viewing?.id === version.id, viewingAny: !!s.viewing, dirty: isDirty(s) }),
    shallowEqual,
  );
  const reviews = boot.reviews.filter((r) => r.version.id === version.id);
  const openReview = reviews.find((r) => r.status === "open");
  const asked = !version.approved && !openReview && reviews.some((r) => r.status === "changes_requested");
  const url = previewUrl(version);
  const current = isBase && !viewingAny && !dirty;
  const fallback = (
    <span className="flex h-full w-full items-center justify-center bg-surface-2 text-ink-3">
      <WsIcon name="look" size={20} />
    </span>
  );

  return (
    <li className={cx("flex items-center gap-3 px-4 py-2", isViewing && "bg-selection/10")}>
      <button
        type="button"
        aria-current={current || isViewing ? "true" : undefined}
        aria-label={t("timeline.cardLabel", { number: version.number, name: version.author.name, date: dates.dateTime(version.createdAt) })}
        onClick={() => {
          if (current || isViewing) actions.backToWorking();
          else void actions.viewVersion(version.id);
          actions.setSheet("versions", 0);
        }}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-control text-left outline-none focus-visible:ring-2 focus-visible:ring-focus"
      >
        <span className="relative size-16 shrink-0 overflow-hidden rounded-media">
          {url ? <PreviewImage key={url} src={url} fallback={fallback} /> : fallback}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <span className={cx("font-mono text-ui-sm", isBase ? "text-ink" : "text-ink-2")}>V{version.number}</span>
            {isBase && <span className="text-ui-xs text-accent">{t("mobile.current")}</span>}
            {version.approved ? (
              <StatusTag tone="success">{t("timeline.approved")}</StatusTag>
            ) : openReview ? (
              <StatusTag tone="warning">{t("timeline.inReview")}</StatusTag>
            ) : asked ? (
              <StatusTag tone="muted">{t("mobile.changesAsked")}</StatusTag>
            ) : null}
          </span>
          {version.note && <span className="line-clamp-2 text-ui-sm text-ink">{version.note}</span>}
          <span className="flex min-w-0 items-center gap-1.5 text-ui-xs text-ink-3">
            <Avatar name={version.author.name} src={version.author.avatarUrl} userId={version.author.id} size="xs" />
            <span className="truncate">{version.author.name}</span>
            <span aria-hidden>·</span>
            <RelativeTime value={version.createdAt} now={now} className="shrink-0" />
          </span>
        </span>
      </button>
      <MenuTrigger>
        <IconButton label={t("timeline.actions", { number: version.number })} icon={<WsIcon name="more" size={20} />} variant="quiet" showTooltip={false} className="size-11 shrink-0" />
        <Menu
          placement="bottom end"
          onAction={(key) => {
            if (key === "open") return void actions.viewVersion(version.id);
            if (key === "restore") return actions.openDialog({ kind: "restore", versionId: version.id });
            if (key === "alternative") return actions.openDialog({ kind: "alternative", fromVersionId: version.id });
            if (key === "signoff") return actions.openDialog({ kind: "signoff", versionId: version.id });
            if (key === "review" && openReview) router.push(`/projects/${boot.project.id}/reviews/${openReview.id}`);
          }}
        >
          <MenuItem id="open">{t("timeline.open")}</MenuItem>
          {caps.has("design.version") && !isBase && version.alternativeId === store.get().alternativeId ? (
            <MenuItem id="restore">{t("timeline.restore")}</MenuItem>
          ) : null}
          {caps.has("design.alternative") ? <MenuItem id="alternative">{t("timeline.alternative")}</MenuItem> : null}
          {caps.has("review.request") && !openReview && !version.approved ? <MenuItem id="signoff">{t("timeline.signoff")}</MenuItem> : null}
          {openReview ? <MenuItem id="review">{t("timeline.openReview")}</MenuItem> : null}
        </Menu>
      </MenuTrigger>
    </li>
  );
}

export function MobileVersions() {
  const t = useTranslations("workspace");
  const { boot, store, caps } = useWorkspace();
  const alternativeId = useStore(store, (s) => s.alternativeId);
  const now = useNow({ updateInterval: 60_000 });
  const versions = boot.versions.filter((v) => v.alternativeId === alternativeId).sort((a, b) => b.number - a.number);
  return (
    <div className="flex flex-col pb-4">
      <Alternatives />
      {versions.length === 0 ? (
        <EmptyState size="compact" title={caps.has("design.version") ? t("timeline.emptyEditor") : t("timeline.empty")} />
      ) : (
        <ul aria-label={t("mobile.versions")} className="flex flex-col">
          {versions.map((v) => (
            <VersionRow key={v.id} version={v} now={now} />
          ))}
        </ul>
      )}
    </div>
  );
}
