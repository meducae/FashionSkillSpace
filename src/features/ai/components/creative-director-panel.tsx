"use client";
/**
 * AI Creative Director (v2) — the workspace's AI tab. A soft multimodal composer whose attachments are the run's
 * real context (renders, selected part, brief); the run's real steps while it works; then a short verdict, visual
 * suggestions (fabric thumbnails / swatches, before → after, alternatives as a pickable strip, Compare in 3D with
 * Before / After, Apply as an attributed version, Undo as a restore), short feedback tied to parts and views, compact
 * scores and what needs a physical sample. Never a chat; nothing changes without a click. OWNER: atelier-ai.
 */
import { useFormatter, useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { CreativeReview } from "@/contracts/ai";
import { GARMENT_REGIONS } from "@/contracts/garment";
import type { VersionSummary } from "@/contracts/domain";
import type { DesignState, StandardView } from "@/contracts/design-state";
import type { Capability } from "@/contracts/roles";
import type { AnnotationAnchor } from "@/contracts/viewport";
import { Icon } from "@/icons";
import { Disclosure, EmptyState, Select, SelectItem, cx } from "@/ui";
import type { AiContextSummary, AiProposalView, AiRunDetail } from "../api-types";
import { useAiHealth, useAiRun, useContextPreview, useRunHistory, UNAVAILABLE_CODES } from "../hooks";
import { groupSuggestions } from "../logic/looks";
import { isTerminal } from "../run-update";
import { AiRequestError, useAiSource } from "../source";
import { CdComposer } from "./cd-composer";
import { FeedbackList, ScoreList } from "./cd-feedback";
import { SuggestionCard, type CompareSide, type NameLookup } from "./cd-suggestions";
import { AiMark, AiUnavailable, ContextChips, DroppedItems, LiveRunStatus, QueueNote, RunErrorLine, RunMeta, RunTimeline, TestDoubleBanner } from "./parts";

export interface CreativeDirectorPreview {
  state: DesignState;
  changedPartIds: string[];
  proposalId: string;
  title: string;
}

export interface CreativeDirectorPanelProps {
  projectId: string;
  designId: string;
  /** The saved version under review; null → empty state. */
  versionId: string | null;
  versionNumber?: number | null;
  /** The working copy has unsaved changes (reviews read saved versions). */
  workingIsDirty: boolean;
  viewerCapabilities: readonly Capability[];
  /** Part selected in the viewport — attached as the review's focus. */
  selectedPartId?: string | null;
  /** Display name of the selected part (from the manifest), shown before the context preview loads. */
  selectedPartName?: string | null;
  /** Render a proposal in the viewport (null stops the preview / shows the version as it is). */
  onPreview: (preview: CreativeDirectorPreview | null) => void;
  /** Called with every version the panel creates: an applied suggestion, or the restore that undoes one. */
  onAccepted: (version: VersionSummary) => void;
  onFocusPart: (partId: string) => void;
  /** The 3D engine fits the dress form to this garment (ViewportApi.hasFittedMannequin). Unknown → the AI never proposes it. */
  mannequinFits?: boolean;
  /** "compact" (UX v3 §11): one actionable card first, the rest of the review on demand. Default "full". */
  layout?: "full" | "compact";
  /** Make the garment visible before a 3D preview, compare or camera move (phones: drop the sheet to peek). */
  onRequestViewport?: () => void;
  /** Inside a host that already titles it (the phone sheet): no heading row, no side inset; content sits flush. */
  embedded?: boolean;
  /** Turn the viewport to a standard view (feedback view chips). Optional. */
  onShowView?: (view: StandardView) => void;
  /** Let the person place the pin on the garment; resolve null if they cancel. */
  onRequestAnchor?: (observation: { partId: string | null; title: string }) => Promise<AnnotationAnchor | null>;
  /** Capture + attach previews for a version that has none (seeds), before a run. */
  ensureVersionPreviews?: (versionId: string) => Promise<void>;
  /** Show this run (e.g. one started before the demo); otherwise the latest review of the version. */
  initialRunId?: string | null;
  className?: string;
}

function Section({ title, children, meta }: { title: string; children: ReactNode; meta?: ReactNode }) {
  return (
    <section className="flex flex-col gap-2.5 px-(--ui-panel-px) py-3">
      <header className="flex items-baseline gap-2">
        <h3 className="m-0 flex-1 text-(length:--ui-fs-xs) font-semibold text-ink-3">{title}</h3>
        {meta}
      </header>
      {children}
    </section>
  );
}

export function CreativeDirectorPanel(props: CreativeDirectorPanelProps) {
  const { versionId, versionNumber, workingIsDirty, viewerCapabilities, selectedPartId, onPreview, onAccepted, onFocusPart, onRequestAnchor, ensureVersionPreviews, initialRunId, className } = props;
  const layout = props.layout ?? "full";
  const embedded = props.embedded ?? false;
  // Every section pads with --ui-panel-px; embedded, the host's own padding is the only inset.
  const rootStyle = embedded ? ({ "--ui-panel-px": "0px" } as CSSProperties) : undefined;
  const t = useTranslations("ai.cd");
  const tc = useTranslations("ai.context");
  const tt = useTranslations("ai.timeline");
  const tStatus = useTranslations("ai.status");
  const tg = useTranslations("garment");
  const format = useFormatter();
  const source = useAiSource();
  const health = useAiHealth();

  const canRun = viewerCapabilities.includes("ai.use");
  const canAccept = viewerCapabilities.includes("design.version");
  const canReject = canAccept || viewerCapabilities.includes("review.decide");
  const canPin = viewerCapabilities.includes("note.create");

  /* ---------------- which run is shown ---------------- */
  const history = useRunHistory(versionId ? { versionId, kind: "creative_review" } : null);
  const [chosen, setChosen] = useState<{ versionId: string | null; runId: string; seed: AiRunDetail | null } | null>(null);
  const chosenForThisVersion = chosen && chosen.versionId === versionId ? chosen : null;
  const latest = history.runs?.[0]?.id ?? null;
  const runId = chosenForThisVersion?.runId ?? initialRunId ?? latest;
  const { detail, refresh } = useAiRun(runId, chosenForThisVersion?.seed ?? null);
  const run = detail?.run ?? null;
  const active = !!run && !isTerminal(run.status);

  /* ---------------- composer: question + attachments ---------------- */
  const [focus, setFocus] = useState("");
  const [dismissedPart, setDismissedPart] = useState<string | null>(null);
  const [withViews, setWithViews] = useState(true);
  const [withBrief, setWithBrief] = useState(true);
  const focusPartId = selectedPartId && selectedPartId !== dismissedPart ? selectedPartId : undefined;
  const previewRequest = useMemo(
    () =>
      versionId && canRun && health.status === "available" && !active
        ? ({
            kind: "creative_review",
            versionId,
            focus: focus.trim() || undefined,
            focusPartId,
            ...(withViews ? {} : { withViews: false }),
            ...(withBrief ? {} : { withBrief: false }),
            ...(props.mannequinFits === undefined ? {} : { mannequinFits: props.mannequinFits }),
          } as const)
        : null,
    [versionId, canRun, health.status, active, focus, focusPartId, withViews, withBrief, props.mannequinFits],
  );
  const preview = useContextPreview(previewRequest);
  const previewCd = preview.context?.kind === "creative_review" ? preview.context : null;
  const focusPartName = props.selectedPartName ?? previewCd?.focusPart?.name ?? null;
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  const start = useCallback(async () => {
    if (!versionId) return;
    setStarting(true);
    setStartError(null);
    try {
      // Capture renders for a version that has none. Also when the context preview has not loaded yet (a quick
      // click): the workspace's capture is a no-op for a version that already has previews.
      const knownViews = previewCd ? (previewCd.availableViews ?? previewCd.views).length : null;
      if (withViews && ensureVersionPreviews && !workingIsDirty && (knownViews === null || knownViews === 0)) {
        await ensureVersionPreviews(versionId).catch(() => undefined); // text-only review if capture fails
      }
      const started = await source.start({
        kind: "creative_review",
        versionId,
        focus: focus.trim() || undefined,
        focusPartId,
        ...(withViews ? {} : { withViews: false }),
        ...(withBrief ? {} : { withBrief: false }),
        ...(props.mannequinFits === undefined ? {} : { mannequinFits: props.mannequinFits }),
      });
      setChosen({ versionId, runId: started.run.id, seed: started });
      setFocus("");
      history.reload();
    } catch (err) {
      const e = err instanceof AiRequestError ? err : null;
      if (e && UNAVAILABLE_CODES.has(e.code)) health.markUnavailable(e.code, e.retryAt);
      else setStartError(e?.code ?? "unknown");
    } finally {
      setStarting(false);
    }
  }, [versionId, withViews, withBrief, props.mannequinFits, ensureVersionPreviews, workingIsDirty, previewCd, source, focus, focusPartId, history, health]);

  const [cancelling, setCancelling] = useState(false);
  const cancel = useCallback(async () => {
    if (!run) return;
    setCancelling(true);
    try {
      await source.cancel(run.id);
      await refresh();
    } finally {
      setCancelling(false);
    }
  }, [run, source, refresh]);

  /* ---------------- Compare in 3D (Before / After) ---------------- */
  const [comparing, setComparing] = useState<{ runId: string; proposalId: string; side: CompareSide } | null>(null);
  const comparingHere = comparing && comparing.runId === runId ? comparing : null;
  const onPreviewRef = useRef(onPreview);
  useEffect(() => {
    onPreviewRef.current = onPreview;
  }, [onPreview]);
  const compare = useCallback(
    (p: AiProposalView | null, side: CompareSide = "after") => {
      if (!p || !runId) {
        setComparing(null);
        onPreviewRef.current(null);
        return;
      }
      setComparing({ runId, proposalId: p.id, side });
      if (side === "before" || !p.previewState) onPreviewRef.current(null);
      else onPreviewRef.current({ state: p.previewState, changedPartIds: p.changedPartIds, proposalId: p.id, title: p.title });
    },
    [runId],
  );
  const requestViewport = props.onRequestViewport;
  const compareWithView = useCallback(
    (p: AiProposalView | null, side: CompareSide = "after") => {
      if (p) requestViewport?.();
      compare(p, side);
    },
    [compare, requestViewport],
  );
  // A different run (or version) invalidates any preview; unmounting stops it too.
  useEffect(() => () => onPreviewRef.current(null), [runId]);

  /* ---------------- names and visuals ---------------- */
  const cdContext = detail?.context?.kind === "creative_review" ? (detail.context as Extract<AiContextSummary, { kind: "creative_review" }>) : null;
  const names: NameLookup = useMemo(
    () => ({
      part: (id) => {
        // A created garment's parts are named by region ("trim"): show the glossary's word ("Edge trim", "Jiyak").
        const raw = cdContext?.partNames[id] ?? id;
        return (GARMENT_REGIONS as readonly string[]).includes(raw) && tg.has(`regions.${raw}` as never) ? tg(`regions.${raw}` as never) : raw;
      },
      fabric: (id) => cdContext?.fabricNames[id] ?? id,
      accessory: (id) => cdContext?.accessoryNames[id] ?? id,
    }),
    [cdContext, tg],
  );
  const looks = useMemo(() => cdContext?.looks ?? {}, [cdContext]);
  const fabrics = useMemo(() => cdContext?.fabricInfo ?? {}, [cdContext]);
  const groups = useMemo(() => groupSuggestions(detail?.proposals ?? [], looks, fabrics), [detail?.proposals, looks, fabrics]);

  /* ---------------- pin observation ---------------- */
  const [pinning, setPinning] = useState<string | null>(null);
  const [pinError, setPinError] = useState<string | null>(null);
  const pin = useCallback(
    async (o: CreativeReview["observations"][number]) => {
      if (!run) return;
      setPinError(null);
      let anchor: AnnotationAnchor | null = null;
      if (onRequestAnchor) {
        anchor = await onRequestAnchor({ partId: o.partId, title: o.title });
        if (!anchor) return; // the person cancelled placement
      }
      setPinning(o.id);
      try {
        await source.pin(run.id, o.id, anchor);
        await refresh();
      } catch (err) {
        setPinError(err instanceof AiRequestError ? err.code : "unknown");
      } finally {
        setPinning(null);
      }
    },
    [run, onRequestAnchor, source, refresh],
  );

  /* ---------------- versions created here: keep this review in view ---------------- */
  const followVersion = useCallback(
    (version: VersionSummary) => {
      if (run) setChosen({ versionId: version.id, runId: run.id, seed: null });
      compare(null);
      onAccepted(version);
    },
    [run, compare, onAccepted],
  );

  /* ---------------- render ---------------- */
  if (!versionId) {
    return (
      <div className={cx("flex flex-col", className)} style={rootStyle}>
        {embedded ? null : <PanelTop />}
        <EmptyState title={t("noVersionTitle")} description={t("noVersionBody")} icon={<Icon name="version" size={20} />} />
      </div>
    );
  }

  const review = run?.status === "succeeded" ? (run.output as CreativeReview | null) : null;
  const pinned = new Map((detail?.pinned ?? []).map((p) => [p.observationId, p.noteNumber]));
  const reviewedNumber = cdContext?.version.number ?? versionNumber ?? null;
  const number = versionNumber ?? reviewedNumber ?? 0;
  const historyRuns = history.runs ?? [];
  const unavailable = health.status === "unavailable" || health.status === "error";

  const composer =
    canRun && !active && !unavailable ? (
      <CdComposer
        versionNumber={number}
        views={previewCd?.availableViews ?? previewCd?.views ?? []}
        withViews={withViews}
        onToggleViews={() => setWithViews((v) => !v)}
        part={focusPartId && focusPartName ? { id: focusPartId, name: focusPartName } : null}
        onRemovePart={() => focusPartId && setDismissedPart(focusPartId)}
        brief={previewCd ? (previewCd.briefAvailable ?? previewCd.brief) : null}
        withBrief={withBrief}
        onToggleBrief={() => setWithBrief((v) => !v)}
        value={focus}
        onChange={setFocus}
        onSubmit={start}
        pending={starting}
        disabled={health.status !== "available"}
        loading={!preview.context && !preview.error}
        footnote={
          <>
            {workingIsDirty ? (
              <p className="m-0 flex items-start gap-1.5 px-2 text-(length:--ui-fs-xs) text-ink-3">
                <Icon name="info" size={12} className="mt-0.5 shrink-0" />
                <span>{t("dirty")}</span>
              </p>
            ) : null}
            {previewCd && withViews && (previewCd.availableViews ?? previewCd.views).length === 0 ? (
              <p className="m-0 px-2 text-(length:--ui-fs-xs) text-ink-3">{t("composer.noViews")}</p>
            ) : null}
            {startError ? <RunErrorLine code={startError} /> : null}
            {preview.error ? <RunErrorLine code={preview.error.code} /> : null}
          </>
        }
      />
    ) : null;

  return (
    <div className={cx("flex min-h-0 flex-col", className)} style={rootStyle}>
      {embedded || (layout === "compact" && review) ? null : <PanelTop />}
      {/* The host shows the title; the honesty line about what a creative review can judge stays. */}
      {embedded && !(layout === "compact" && review) ? <p className="m-0 pb-2 text-(length:--ui-fs-xs) text-ink-3">{t("scope")}</p> : null}

      {unavailable || !canRun ? (
        <div className="flex flex-col gap-2.5 px-(--ui-panel-px) pb-3">
          {unavailable ? <AiUnavailable reason={health.reason} retryAt={health.retryAt} onCheck={() => void health.refresh()} checking={health.checking} /> : null}
          {!canRun ? <p className="m-0 text-(length:--ui-fs-sm) text-ink-3">{t("noPermission")}</p> : null}
        </div>
      ) : null}

      {!review && composer ? <div className="px-(--ui-panel-px) pb-3">{composer}</div> : null}

      {run && (active || run.status === "failed" || run.status === "cancelled") ? (
        <div className="flex flex-col gap-2 px-(--ui-panel-px) pb-3">
          {active ? <LiveRunStatus run={run} label={t("live", { number: reviewedNumber ?? number })} onCancel={cancel} cancelling={cancelling} /> : null}
          <QueueNote position={detail?.queuePosition ?? null} />
          {!active ? (
            <p className={cx("m-0 text-(length:--ui-fs-xs)", run.status === "failed" ? "text-danger" : "text-ink-3")}>
              {t("result", { number: reviewedNumber ?? 0 })} · {tStatus(run.status)}
            </p>
          ) : null}
          {run.error && run.status !== "cancelled" ? <RunErrorLine code={run.error.code} retryAt={detail?.retryAt} /> : null}
          <Disclosure title={tt("label")} level={4} defaultExpanded={!active} className="-mx-(--ui-panel-px)">
            <div className="px-(--ui-panel-px) pb-2">
              <RunTimeline kind="creative_review" steps={run.steps} status={run.status} />
            </div>
          </Disclosure>
        </div>
      ) : null}

      {review && run && detail ? (
        <div className="flex flex-col">
          {(() => {
            const verdict = (
              <div className="flex flex-col gap-2 px-(--ui-panel-px) pb-2">
                <TestDoubleBanner model={run.model} />
                <p className="m-0 text-(length:--ui-fs-md) leading-relaxed text-ink">{review.summary}</p>
                <RunMeta run={run} />
                {cdContext && cdContext.views.length === 0 ? <p className="m-0 text-(length:--ui-fs-xs) text-ink-3">{t("noViews")}</p> : null}
                {layout === "compact" ? <p className="m-0 text-(length:--ui-fs-xs) text-ink-3">{t("scope")}</p> : null}
              </div>
            );
            const card = (g: (typeof groups)[number]) => (
              <SuggestionCard
                key={g.key}
                group={g}
                names={names}
                looks={looks}
                fabrics={fabrics}
                comparing={comparingHere ? { proposalId: comparingHere.proposalId, side: comparingHere.side } : null}
                onCompare={compareWithView}
                canAccept={canAccept}
                canReject={canReject}
                onApplied={(_, version) => followVersion(version)}
                onUndone={(_, version) => followVersion(version)}
                onDecided={() => void refresh()}
                dense={layout === "compact"}
              />
            );
            const feedback = (observations: CreativeReview["observations"]) => (
              <>
                <FeedbackList
                  observations={observations}
                  partName={names.part}
                  pinned={pinned}
                  canPin={canPin}
                  pinningId={pinning}
                  onPin={(o) => void pin(o)}
                  onFocusPart={(partId) => {
                    props.onRequestViewport?.();
                    onFocusPart(partId);
                  }}
                  onShowView={
                    props.onShowView
                      ? (view) => {
                          props.onRequestViewport?.();
                          props.onShowView!(view);
                        }
                      : undefined
                  }
                />
                {pinError ? <RunErrorLine code={pinError} /> : null}
              </>
            );
            const details = (
              <>
                {review.scores.length ? (
                  <Section title={t("scores")}>
                    <ScoreList scores={review.scores} />
                  </Section>
                ) : null}
                {review.outOfScope.length ? (
                  <Section title={t("outOfScope")}>
                    <p className="m-0 text-(length:--ui-fs-xs) text-ink-3">{t("outOfScopeHint")}</p>
                    <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
                      {review.outOfScope.map((item, i) => (
                        <li key={i} className="flex items-start gap-2 text-(length:--ui-fs-sm) text-ink-2">
                          <Icon name="needle" size={12} className="mt-1 shrink-0 text-ink-3" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </Section>
                ) : null}
                <div className="flex flex-col">
                  <DroppedItems dropped={run.dropped} />
                  {cdContext ? (
                    <Disclosure title={tc("title")} level={4}>
                      <div className="px-(--ui-panel-px) pb-3">
                        <p className="m-0 mb-2 text-(length:--ui-fs-xs) text-ink-3">{tc("frozen")}</p>
                        <ContextChips context={cdContext} />
                      </div>
                    </Disclosure>
                  ) : null}
                  <Disclosure title={tt("label")} level={4}>
                    <div className="px-(--ui-panel-px) pb-3">
                      <RunTimeline kind="creative_review" steps={run.steps} status={run.status} />
                    </div>
                  </Disclosure>
                </div>
              </>
            );
            if (layout !== "compact") {
              return (
                <>
                  {verdict}
                  <Section title={t("suggestions.title")}>
                    {groups.length === 0 ? <p className="m-0 text-(length:--ui-fs-sm) text-ink-3">{t("proposalsEmpty")}</p> : null}
                    <div className="flex flex-col gap-2.5">{groups.map(card)}</div>
                  </Section>
                  <Section title={t("feedback.title")}>{feedback(review.observations)}</Section>
                  {details}
                </>
              );
            }
            // Compact (UX brief §11): ONE actionable card first (the top suggestion, else the top observation); the rest on demand.
            const [top, ...otherGroups] = groups;
            const firstObservation = top ? [] : review.observations.slice(0, 1);
            const otherObservations = top ? review.observations : review.observations.slice(1);
            const more = otherGroups.length + otherObservations.length + review.scores.length + review.outOfScope.length;
            return (
              <>
                <div className="flex flex-col gap-2.5 px-(--ui-panel-px) pt-1 pb-3">
                  {top ? (
                    card(top)
                  ) : firstObservation.length ? (
                    feedback(firstObservation)
                  ) : (
                    <p className="m-0 text-(length:--ui-fs-sm) text-ink-3">{t("proposalsEmpty")}</p>
                  )}
                </div>
                {verdict}
                {more > 0 ? (
                  <Disclosure title={t("more", { count: more })} level={4}>
                    {otherGroups.length ? (
                      <Section title={t("suggestions.title")}>
                        <div className="flex flex-col gap-2.5">{otherGroups.map(card)}</div>
                      </Section>
                    ) : null}
                    {otherObservations.length ? <Section title={t("feedback.title")}>{feedback(otherObservations)}</Section> : null}
                    {details}
                  </Disclosure>
                ) : (
                  details
                )}
              </>
            );
          })()}

          {composer ? (
            <Section title={t("again")}>
              {composer}
            </Section>
          ) : null}
        </div>
      ) : null}

      {historyRuns.length > 1 ? (
        <div className="px-(--ui-panel-px) py-3">
          <Select
            label={t("history")}
            size="sm"
            value={runId}
            onChange={(key) => {
              compare(null);
              setChosen({ versionId, runId: String(key), seed: null });
            }}
            items={historyRuns.map((r) => ({
              id: r.id,
              label: t("historyItem", {
                time: format.dateTime(new Date(r.createdAt), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }),
                status: tStatus(r.status),
              }),
            }))}
          >
            {(item) => <SelectItem id={item.id}>{item.label}</SelectItem>}
          </Select>
        </div>
      ) : null}
    </div>
  );
}

function PanelTop() {
  const t = useTranslations("ai.cd");
  return (
    <div className="flex flex-col gap-1 px-(--ui-panel-px) pt-3 pb-3">
      <div className="flex items-center gap-2">
        <h2 className="m-0 min-w-0 flex-1 truncate text-(length:--ui-fs-md) font-semibold text-ink">{t("title")}</h2>
        <AiMark />
      </div>
      <p className="m-0 text-(length:--ui-fs-xs) text-ink-3">{t("scope")}</p>
    </div>
  );
}
