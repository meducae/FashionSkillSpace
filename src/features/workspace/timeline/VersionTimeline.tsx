"use client";
/**
 * Version timeline — how the piece evolved. One lane per alternative (the Line first), versions in a shared column
 * grid by version number so forks and adoptions line up in time. Click = open read-only; ⌘/Shift-click (or the
 * pick box) selects two for Compare. Approved alternatives stay as parallel lanes; "Adopt" replaces the Line.
 */
import { useDates } from "../ui/dates";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useTranslations } from "next-intl";
import { AnimatePresence, motion } from "motion/react";
import type { VersionSummary } from "@/contracts/domain";
import { Avatar, Button, IconButton, Menu, MenuItem, MenuSeparator, MenuTrigger, PanelHeader, StatusTag } from "@/ui";
import { cx } from "@/ui/cx";
import { shallowEqual, useStore } from "../state/store";
import { isDirty } from "../state/workspace";
import { WsIcon } from "../ui/icons";
import { useWorkspace } from "../WorkspaceContext";
import { layoutTimeline, type TimelineLane } from "./lanes";
import { isNavKey, nextNavItem, type NavItem } from "./roving";
import { PreviewImage } from "@/features/project/components/PreviewImage";
import { dominantPalette } from "@/features/project/logic/palette";
import { PaletteBlock } from "@/features/project/components/PaletteStrip";

const LABEL_W = 136;
const COL_W = 68;
const ROW_H = 84;
const THUMB = 48;
const EASE = [0.22, 1, 0.36, 1] as const;
/** Roving-focus key of the unsaved working-copy card. */
const WORKING = "working";

function previewUrl(v: VersionSummary): string | null {
  const p = v.previews.find((x) => x.view === "three_quarter") ?? v.previews.find((x) => x.view === "front") ?? v.previews[0];
  return p?.url ?? null;
}

function VersionCard({
  version,
  column,
  tabbable,
  onCardFocus,
}: {
  version: VersionSummary;
  column: number;
  /** The filmstrip's single Tab stop (roving tabindex, QA-046). */
  tabbable: boolean;
  onCardFocus: (key: string) => void;
}) {
  const t = useTranslations("workspace");
  const dates = useDates();
  const { store, actions, caps, boot, versions, lookups } = useWorkspace();
  const { isBase, isCurrent, isViewing, picked, pickingMode, compareSide } = useStore(
    store,
    (s) => ({
      isBase: s.base?.id === version.id,
      // The working copy is this version, unchanged, and nothing else is open: it is what the stage shows (QA-043).
      // With unsaved changes the working-copy card is the current one instead.
      isCurrent: s.base?.id === version.id && !s.viewing && !isDirty(s),
      isViewing: s.viewing?.id === version.id,
      picked: s.picks.includes(version.id),
      // Picking two to compare (after "Compare…" or a first ⌘/Shift-click): a plain click selects instead of opening.
      pickingMode: s.picking || s.picks.length > 0,
      compareSide: s.compare ? (s.compare.beforeId === version.id ? "before" : s.compare.afterId === version.id ? "after" : null) : null,
    }),
    shallowEqual,
  );
  const url = previewUrl(version);
  const detail = versions.peek(version.id);
  const palette = useMemo(
    () => (detail ? dominantPalette(detail.state, lookups.parts, (id) => lookups.fabric(id)?.defaults.color ?? null) : []),
    [detail, lookups],
  );
  const openReview = boot.reviews.find((r) => r.version.id === version.id && r.status === "open");
  const sameLane = version.alternativeId === store.get().alternativeId;
  // "keyboard" when opened with Shift+F10 / the context-menu key on the card: the menu then focuses its first item.
  const [menu, setMenu] = useState<"keyboard" | "pointer" | null>(null);
  const originLabel =
    version.origin === "manual" ? null : t(`timeline.origin.${version.origin}`);

  return (
    <motion.div
      layout="position"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: EASE }}
      className="group absolute top-0 flex flex-col items-center gap-1 pt-2"
      style={{ left: LABEL_W + column * COL_W, width: COL_W }}
    >
      <div className="relative">
        <button
          type="button"
          // The current card is not a toggle (activating it changes nothing), so it says "current" instead of "not pressed".
          aria-pressed={pickingMode ? picked : isCurrent ? undefined : isViewing}
          aria-current={isCurrent ? "true" : undefined}
          tabIndex={tabbable ? 0 : -1}
          data-tl-key={version.id}
          onFocus={() => onCardFocus(version.id)}
          onKeyDown={(e) => {
            if ((e.key === "F10" && e.shiftKey) || e.key === "ContextMenu") {
              e.preventDefault();
              setMenu("keyboard");
            }
          }}
          aria-label={t("timeline.cardLabel", {
            number: version.number,
            name: version.author.name,
            date: dates.dateTime(version.createdAt),
          })}
          title={version.note || undefined}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || pickingMode) actions.togglePick(version.id);
            else if (isCurrent) actions.backToWorking();
            else void actions.viewVersion(version.id);
          }}
          className={cx(
            "peer relative block overflow-hidden rounded-media border bg-surface-2 transition-[border-color,box-shadow] duration-(--a-dur-2)",
            isViewing || compareSide ? "border-selection ring-1 ring-selection" : picked ? "border-focus" : "border-line hover:border-line-strong",
          )}
          style={{ width: THUMB, height: THUMB }}
        >
          {(() => {
            const noPreview = (
            palette.length > 0 ? (
              // No rendered preview yet: the version's own dominant colours (real data), not a placeholder.
              <span className="block h-full w-full" title={t("timeline.noPreviewHelp")}>
                <PaletteBlock palette={palette} className="h-full w-full" />
              </span>
            ) : (
              // No preview and no readable colours (textured parts): a quiet tile. No text inside the button, so its
              // accessible name ("V1 by …") stays the only label (WCAG 2.5.3); the reason is on hover.
              <span className="flex h-full w-full items-center justify-center text-ink-3" title={t("timeline.noPreviewHelp")}>
                <WsIcon name="look" />
              </span>
            )
          );
            return url ? <PreviewImage key={url} src={url} fallback={noPreview} /> : noPreview;
          })()}
          {compareSide && (
            <span className="absolute inset-x-0 bottom-0 bg-selection py-px text-center text-ui-xs text-ink-inverse">
              {t(`compare.${compareSide}`)}
            </span>
          )}
        </button>
        {version.approved && (
          <span className="absolute -top-1.5 -right-1.5 rounded-pill bg-surface text-success" title={t("timeline.approved")}>
            <WsIcon name="verified" label={t("timeline.approved")} />
          </span>
        )}
        {openReview && !version.approved && (
          <span className="absolute -top-1 -right-1 size-2 rounded-pill bg-warning ring-2 ring-surface" title={t("timeline.inReview")} role="img" aria-label={t("timeline.inReview")} />
        )}
        {isBase && <span aria-hidden className="absolute -bottom-1 left-1/2 h-0.5 w-6 -translate-x-1/2 rounded-pill bg-accent" />}
        <div className="absolute -top-1 -left-1 opacity-0 transition-opacity group-hover:opacity-100 peer-focus-visible:opacity-100 focus-within:opacity-100 has-[[aria-expanded=true]]:opacity-100">
          <MenuTrigger isOpen={menu !== null} onOpenChange={(open) => setMenu(open ? "pointer" : null)}>
            {/* Out of the Tab order: keyboard users open it with Shift+F10 on the card, so each version is one stop. */}
            <IconButton
              size="xs"
              variant="secondary"
              excludeFromTabOrder
              label={t("timeline.actions", { number: version.number })}
              icon={<WsIcon name="more" />}
            />
            <Menu
              autoFocus={menu === "keyboard" ? "first" : undefined}
              onAction={(key) => {
                switch (key) {
                  case "open":
                    return void actions.viewVersion(version.id);
                  case "pick":
                    return actions.togglePick(version.id);
                  case "compareWorking":
                    return void actions.startCompare(version.id, "working");
                  case "restore":
                    return actions.openDialog({ kind: "restore", versionId: version.id });
                  case "alternative":
                    return actions.openDialog({ kind: "alternative", fromVersionId: version.id });
                  case "signoff":
                    return actions.openDialog({ kind: "signoff", versionId: version.id });
                }
              }}
            >
              <MenuItem id="open">{t("timeline.open")}</MenuItem>
              <MenuItem id="pick">{picked ? t("timeline.unpick") : t("timeline.pick")}</MenuItem>
              <MenuItem id="compareWorking">{t("timeline.compareWorking")}</MenuItem>
              <MenuSeparator />
              {caps.has("design.version") && sameLane && !isBase ? <MenuItem id="restore">{t("timeline.restore")}</MenuItem> : null}
              {caps.has("design.alternative") ? <MenuItem id="alternative">{t("timeline.alternative")}</MenuItem> : null}
              {caps.has("review.request") && !openReview && !version.approved ? <MenuItem id="signoff">{t("timeline.signoff")}</MenuItem> : null}
              {openReview ? (
                <MenuItem id="review" href={`/projects/${boot.project.id}/reviews/${openReview.id}`}>
                  {t("timeline.openReview")}
                </MenuItem>
              ) : null}
            </Menu>
          </MenuTrigger>
        </div>
      </div>
      <div className="flex max-w-full items-center gap-1 px-1 text-ui-xs leading-none">
        <Avatar name={version.author.name} src={version.author.avatarUrl} userId={version.author.id} size="xs" />
        <span className={cx("font-mono", isBase ? "text-ink" : "text-ink-2")}>V{version.number}</span>
        {originLabel && (
          <span className={version.origin === "ai_proposal" ? "text-ai" : "text-ink-3"} title={originLabel}>
            <WsIcon
              name={version.origin === "ai_proposal" ? "ai" : version.origin === "restore" ? "restore" : version.origin === "adopt" ? "adopt" : "upload"}
              label={originLabel}
            />
          </span>
        )}
      </div>
    </motion.div>
  );
}

function LaneHeader({ lane }: { lane: TimelineLane }) {
  const t = useTranslations("workspace");
  const { store, actions, caps } = useWorkspace();
  const current = useStore(store, (s) => s.alternativeId === lane.alternative.id);
  const alt = lane.alternative;
  const name = lane.isLine ? t("alternatives.line") : alt.name;
  return (
    <div
      className="sticky left-0 z-10 flex h-full flex-col justify-center gap-1 bg-surface px-3"
      style={{ width: LABEL_W }}
    >
      <div className="flex min-w-0 items-center gap-1.5">
        {current && <span aria-hidden className="size-1.5 shrink-0 rounded-pill bg-accent" />}
        <span className={cx("truncate text-ui-sm", current ? "text-ink" : "text-ink-2")}>{name}</span>
      </div>
      {!lane.isLine && (
        <div className="flex min-w-0 items-center gap-1.5 text-ui-xs text-ink-3">
          <span className="truncate">{t(`alternatives.kind.${alt.kind}`)}</span>
          {alt.status !== "open" ? (
            <StatusTag tone={alt.status === "adopted" ? "success" : "muted"}>{t(`alternatives.status.${alt.status}`)}</StatusTag>
          ) : lane.head?.approved ? (
            <span className="shrink-0 text-success" title={t("timeline.approvedParallelHelp")}>
              {t("timeline.approvedParallel")}
            </span>
          ) : null}
        </div>
      )}
      <div className="flex gap-1">
        {!current && (
          <Button variant="quiet" size="xs" onPress={() => void actions.switchAlternative(alt.id)}>
            {t("timeline.work")}
          </Button>
        )}
        {!lane.isLine && alt.status === "open" && caps.has("alternative.adopt") && lane.head && (
          <Button variant="quiet" size="xs" onPress={() => actions.openDialog({ kind: "adopt", alternativeId: alt.id })}>
            {t("timeline.adopt")}
          </Button>
        )}
      </div>
    </div>
  );
}

export function VersionTimeline() {
  const t = useTranslations("workspace");
  const { boot, store, actions, caps } = useWorkspace();
  const { picks, picking, dirty, alternativeId, viewingId, baseId, timelineOpen } = useStore(
    store,
    (s) => ({
      picks: s.picks,
      picking: s.picking,
      dirty: isDirty(s),
      alternativeId: s.alternativeId,
      viewingId: s.viewing?.id ?? null,
      baseId: s.base?.id ?? null,
      timelineOpen: s.timelineOpen,
    }),
    shallowEqual,
  );
  // UX v3: the dock shows the lane you are working on; the other alternatives open on request.
  const [allLanes, setAllLanes] = useState(false);
  const full = useMemo(() => layoutTimeline(boot.design.alternatives, boot.versions), [boot.design.alternatives, boot.versions]);
  const layout = useMemo(
    () =>
      allLanes || full.lanes.length < 2
        ? full
        : layoutTimeline(
            boot.design.alternatives.filter((a) => a.id === alternativeId),
            boot.versions.filter((v) => v.alternativeId === alternativeId),
          ),
    [allLanes, full, boot.design.alternatives, boot.versions, alternativeId],
  );
  const scroller = useRef<HTMLDivElement>(null);
  const keysHelpId = useId();

  const laneIndex = layout.lanes.findIndex((l) => l.alternative.id === alternativeId);
  const workingColumn = layout.columns.length; // the working copy sits after the newest version
  const width = LABEL_W + (layout.columns.length + 1) * COL_W + 24;

  // Roving tabindex (QA-046): the filmstrip is one Tab stop however long the history is. The stop is the card last
  // focused, else what the stage shows (the open version, the working copy, the current version), else the newest.
  const navItems = useMemo(() => {
    const items: NavItem[] = [];
    layout.lanes.forEach((lane, li) => lane.versions.forEach((v) => items.push({ key: v.id, lane: li, col: layout.columnOf.get(v.id)! })));
    if (dirty && laneIndex >= 0) items.push({ key: WORKING, lane: laneIndex, col: workingColumn });
    return items;
  }, [layout, dirty, laneIndex, workingColumn]);
  const [focusedKey, setFocusedKey] = useState<string | null>(null);
  const has = (key: string | null): key is string => !!key && navItems.some((i) => i.key === key);
  const tabKey = has(focusedKey)
    ? focusedKey
    : ([viewingId, dirty ? WORKING : baseId].find(has) ?? navItems[navItems.length - 1]?.key ?? null);

  const onStripKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    // Only from a card itself: not from the per-card actions button or its (portalled) menu.
    const key = e.target instanceof HTMLElement ? e.target.dataset.tlKey : undefined;
    if (!key || !isNavKey(e.key) || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    const next = nextNavItem(navItems, key, e.key);
    if (!next) return;
    scroller.current?.querySelector<HTMLElement>(`[data-tl-key="${CSS.escape(next.key)}"]`)?.focus();
  };

  // Keep the newest version in view as versions arrive.
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTo({ left: el.scrollWidth, behavior: "smooth" });
  }, [layout.columns.length]);

  const linkPaths = layout.links
    .map((link) => {
      const fromCol = layout.columnOf.get(link.from);
      const fromLane = layout.laneOf.get(link.from);
      const toLane = link.to.startsWith("lane:") ? layout.lanes.findIndex((l) => `lane:${l.alternative.id}` === link.to) : layout.laneOf.get(link.to);
      const toCol = link.to.startsWith("lane:") ? (fromCol ?? 0) + 1 : layout.columnOf.get(link.to);
      if (fromCol === undefined || fromLane === undefined || toLane === undefined || toLane < 0 || toCol === undefined) return null;
      const x1 = LABEL_W + fromCol * COL_W + COL_W / 2;
      const down = toLane > fromLane;
      const x2 = LABEL_W + toCol * COL_W + COL_W / 2 - THUMB / 2 - 2;
      const y2 = toLane * ROW_H + 8 + THUMB / 2;
      const r = 8;
      // Leave the source card from its right edge, drop through the gutter between columns, enter the target from the left.
      const sx = x1 + THUMB / 2;
      const sy = fromLane * ROW_H + 8 + THUMB / 2;
      const gx = x1 + COL_W / 2;
      const d =
        toLane === fromLane
          ? `M${sx},${y2} L${x2},${y2}`
          : `M${sx},${sy} L${gx - r},${sy} Q${gx},${sy} ${gx},${sy + (down ? r : -r)} L${gx},${y2 + (down ? -r : r)} Q${gx},${y2} ${gx + r},${y2} L${x2},${y2}`;
      return { key: `${link.kind}-${link.from}-${link.to}`, kind: link.kind, d };
    })
    .filter(Boolean) as { key: string; kind: string; d: string }[];

  return (
    <section aria-label={t("timeline.label")} className="flex min-h-0 flex-col">
      <PanelHeader
        title={t("timeline.title")}
        actions={
          <div className="flex items-center gap-2">
            <AnimatePresence>
              {(picks.length > 0 || picking) && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-2 text-ui-xs text-ink-2">
                  {/* Stays until the comparison starts: what to do next is always on screen (product's rehearsal). */}
                  <span aria-live="polite">{picks.length === 0 ? t("timeline.pickTwo") : t("timeline.picked", { count: picks.length })}</span>
                  <Button variant="secondary" size="xs" icon={<WsIcon name="compare" />} isDisabled={picks.length !== 2} onPress={() => void actions.startCompare()}>
                    {t("timeline.compare")}
                  </Button>
                  <Button variant="quiet" size="xs" onPress={() => actions.clearPicks()}>
                    {picks.length === 0 ? t("common.cancel") : t("timeline.clear")}
                  </Button>
                </motion.div>
              )}
            </AnimatePresence>
            {picks.length === 0 && !picking && boot.versions.length >= 2 && (
              <Button variant="quiet" size="xs" icon={<WsIcon name="compare" />} onPress={() => actions.startPicking()}>
                {t("timeline.compareStart")}
              </Button>
            )}
            {picks.length === 0 && !picking && full.lanes.length > 1 && (
              <Button variant="quiet" size="xs" aria-expanded={allLanes} onPress={() => setAllLanes((v) => !v)}>
                {allLanes ? t("timeline.currentLaneOnly") : t("timeline.allAlternatives", { count: full.lanes.length - 1 })}
              </Button>
            )}
            <IconButton
              size="xs"
              variant="quiet"
              label={timelineOpen ? t("timeline.collapse") : t("timeline.expand")}
              icon={<WsIcon name={timelineOpen ? "chevronDown" : "chevronUp"} />}
              aria-expanded={timelineOpen}
              onPress={() => actions.toggleTimeline()}
            />
          </div>
        }
      />
      {!timelineOpen ? null : boot.versions.length === 0 ? (
        <div className="flex items-center px-4 pb-4 text-ui-sm text-ink-3">
          {caps.has("design.version") ? t("timeline.emptyEditor") : t("timeline.empty")}
        </div>
      ) : (
        // scroll-padding keeps a card that gets keyboard focus clear of the sticky lane labels.
        <div ref={scroller} className="overflow-auto" style={{ maxHeight: 2 * ROW_H + 12, scrollPaddingLeft: LABEL_W }}>
          <span id={keysHelpId} hidden>
            {t("timeline.keysHelp")}
          </span>
          <div
            role="group"
            aria-label={t("timeline.title")}
            aria-describedby={keysHelpId}
            onKeyDown={onStripKeyDown}
            className="relative"
            style={{ width, height: layout.lanes.length * ROW_H }}
          >
            <svg aria-hidden className="pointer-events-none absolute inset-0" width={width} height={layout.lanes.length * ROW_H}>
              {linkPaths.map((p) => (
                <path
                  key={p.key}
                  d={p.d}
                  fill="none"
                  stroke={p.kind === "adopt" ? "var(--a-success)" : "var(--a-line-strong)"}
                  strokeWidth={1}
                  strokeDasharray={p.kind === "adopt" ? "3 3" : undefined}
                />
              ))}
            </svg>
            {layout.lanes.map((lane, li) => (
              <div key={lane.alternative.id} className="absolute inset-x-0 border-b border-line" style={{ top: li * ROW_H, height: ROW_H }}>
                <LaneHeader lane={lane} />
                <AnimatePresence initial={false}>
                  {lane.versions.map((v) => (
                    <VersionCard
                      key={v.id}
                      version={v}
                      column={layout.columnOf.get(v.id)!}
                      tabbable={tabKey === v.id}
                      onCardFocus={setFocusedKey}
                    />
                  ))}
                </AnimatePresence>
                {li === laneIndex && dirty && (
                  <button
                    type="button"
                    onClick={() => actions.backToWorking()}
                    // Same contract as the version cards (QA-043): the card the stage shows says "current".
                    aria-pressed={viewingId ? false : undefined}
                    aria-current={viewingId ? undefined : "true"}
                    tabIndex={tabKey === WORKING ? 0 : -1}
                    data-tl-key={WORKING}
                    onFocus={() => setFocusedKey(WORKING)}
                    className="absolute top-2 flex flex-col items-center gap-1"
                    style={{ left: LABEL_W + workingColumn * COL_W, width: COL_W }}
                  >
                    <span
                      aria-hidden
                      className={cx("rounded-control border border-dashed border-line-strong", !viewingId && "bg-surface-2")}
                      style={{ width: THUMB, height: THUMB }}
                    />
                    <span className="max-w-full px-1 text-center text-ui-xs leading-tight text-ink-2">{t("timeline.unsavedCard")}</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
