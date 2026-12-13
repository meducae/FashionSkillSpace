"use client";
/**
 * Mobile studio · Versions sheet: the piece's history as pictures, newest first. Each version shows its preview,
 * number, who saved it and when, its note and its review state. Tap to look at it (read-only); its menu restores it,
 * tries an alternative from it or asks for a review. The main design and alternatives switch at the top.
 * "Compare versions" picks two (taps select instead of opening), then the sheet shows the same comparison as the
 * desktop: the split on the stage above, and what changed, who and why in the sheet.
 */
import { useNow, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import type { VersionSummary } from "@/contracts/domain";
import { Avatar, Button, EmptyState, IconButton, Menu, MenuItem, MenuTrigger, StatusTag, ToggleButton, ToggleButtonGroup } from "@/ui";
import { cx } from "@/ui/cx";
import { PreviewImage } from "@/features/project/components/PreviewImage";
import { ComparePanel } from "../panels/ComparePanel";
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

/** Main design and alternatives: the same segmented control as the notes filter; scrolls sideways when they grow. */
function Alternatives() {
  const t = useTranslations("workspace");
  const { boot, store, actions } = useWorkspace();
  const current = useStore(store, (s) => s.alternativeId);
  const alts = boot.design.alternatives.filter((a) => a.kind === "main" || a.status === "open");
  if (alts.length < 2) return null;
  return (
    <div className="-mx-5 shrink-0 overflow-x-auto overscroll-x-contain px-5 pb-3 [scrollbar-width:none]">
      <ToggleButtonGroup
        aria-label={t("alternatives.switch")}
        selectionMode="single"
        disallowEmptySelection
        selectedKeys={[current]}
        onSelectionChange={(keys) => {
          const id = [...keys][0];
          if (id && id !== current) void actions.switchAlternative(String(id));
        }}
        className="w-max"
      >
        {alts.map((alt) => (
          <ToggleButton key={alt.id} id={alt.id} size="md">
            {alt.kind === "main" ? t("alternatives.line") : alt.name}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
    </div>
  );
}

function VersionRow({ version, now }: { version: VersionSummary; now: Date }) {
  const t = useTranslations("workspace");
  const router = useRouter();
  const dates = useDates();
  const { boot, store, actions, caps } = useWorkspace();
  const { isBase, isViewing, viewingAny, dirty, picked, picking } = useStore(
    store,
    (s) => ({
      isBase: s.base?.id === version.id,
      isViewing: s.viewing?.id === version.id,
      viewingAny: !!s.viewing,
      dirty: isDirty(s),
      picked: s.picks.includes(version.id),
      picking: s.picking || s.picks.length > 0,
    }),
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
    <li className={cx("-mx-5 flex items-center gap-3 px-5 py-2", isViewing && "bg-selection/10")}>
      <button
        type="button"
        aria-current={current || isViewing ? "true" : undefined}
        aria-pressed={picking ? picked : undefined}
        aria-label={t("timeline.cardLabel", { number: version.number, name: version.author.name, date: dates.dateTime(version.createdAt) })}
        onClick={() => {
          if (picking) return actions.togglePick(version.id);
          if (current || isViewing) actions.backToWorking();
          else void actions.viewVersion(version.id);
          actions.setSheet("versions", 0);
        }}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-control text-left outline-none focus-visible:ring-2 focus-visible:ring-focus"
      >
        <span className="relative size-16 shrink-0 overflow-hidden rounded-media">
          {url ? <PreviewImage key={url} src={url} fallback={fallback} /> : fallback}
          {picking && (
            <span
              aria-hidden
              className={cx(
                "absolute top-1 left-1 flex size-6 items-center justify-center rounded-pill border",
                picked ? "border-selection bg-selection text-ink-inverse" : "border-line-strong bg-surface/90",
              )}
            >
              {picked && <WsIcon name="check" size={16} />}
            </span>
          )}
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
            if (key === "pick") return actions.togglePick(version.id);
            if (key === "compareWorking") {
              void actions.startCompare(version.id, "working");
              return actions.setSheet("versions", 0);
            }
            if (key === "restore") return actions.openDialog({ kind: "restore", versionId: version.id });
            if (key === "alternative") return actions.openDialog({ kind: "alternative", fromVersionId: version.id });
            if (key === "signoff") return actions.openDialog({ kind: "signoff", versionId: version.id });
            if (key === "review" && openReview) router.push(`/projects/${boot.project.id}/reviews/${openReview.id}`);
          }}
        >
          <MenuItem id="open">{t("timeline.open")}</MenuItem>
          <MenuItem id="pick">{picked ? t("timeline.unpick") : t("timeline.pick")}</MenuItem>
          {dirty ? <MenuItem id="compareWorking">{t("timeline.compareWorking")}</MenuItem> : null}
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

/** "Compare versions", then (while picking) what to do next, the Compare action and a way out. */
function ComparePicker() {
  const t = useTranslations("workspace");
  const { store, actions } = useWorkspace();
  const { picks, picking } = useStore(store, (s) => ({ picks: s.picks.length, picking: s.picking || s.picks.length > 0 }), shallowEqual);
  if (!picking) {
    return (
      <div className="flex shrink-0 pb-3">
        <Button variant="secondary" size="md" icon={<WsIcon name="compare" />} onPress={() => actions.startPicking()}>
          {t("tools.compare")}
        </Button>
      </div>
    );
  }
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2 pb-3">
      <span aria-live="polite" className="min-w-0 flex-1 text-ui-sm text-ink-2">
        {picks === 0 ? t("timeline.pickTwo") : t("timeline.picked", { count: picks })}
      </span>
      <Button
        variant="primary"
        size="md"
        icon={<WsIcon name="compare" />}
        isDisabled={picks !== 2}
        onPress={() => {
          void actions.startCompare();
          actions.setSheet("versions", 0); // the split on the stage stays in view above the sheet
        }}
      >
        {t("timeline.compare")}
      </Button>
      <Button variant="quiet" size="md" onPress={() => actions.clearPicks()}>
        {t("common.cancel")}
      </Button>
    </div>
  );
}

export function MobileVersions() {
  const t = useTranslations("workspace");
  const { boot, store, caps } = useWorkspace();
  const alternativeId = useStore(store, (s) => s.alternativeId);
  const comparing = useStore(store, (s) => s.compare !== null);
  const now = useNow({ updateInterval: 60_000 });
  const versions = boot.versions.filter((v) => v.alternativeId === alternativeId).sort((a, b) => b.number - a.number);
  if (comparing) {
    // The desktop's comparison panel: what changed in words, who changed it and why; "Close comparison" returns here.
    return (
      <div className="-mx-3 flex min-h-0 flex-col pb-4">
        <ComparePanel />
      </div>
    );
  }
  return (
    <div className="flex flex-col pb-4">
      <Alternatives />
      {versions.length >= 2 && <ComparePicker />}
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
