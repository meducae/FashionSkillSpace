"use client";
/**
 * AI Creative Director — the workspace's AI tab. Reviews a SAVED version against the brief with its rendered
 * views; shows exactly what the AI sees, the run's real steps, criteria scores, observations (fly to the part,
 * pin as a note), proposals (Preview in 3D → Accept as a new attributed version / Reject), what needs a
 * physical sample, and what validation removed. Never a chat. OWNER: atelier-ai.
 */
import { useFormatter, useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CREATIVE_CRITERIA, type CreativeReview } from "@/contracts/ai";
import type { VersionSummary } from "@/contracts/domain";
import type { DesignState } from "@/contracts/design-state";
import type { Capability } from "@/contracts/roles";
import type { AnnotationAnchor } from "@/contracts/viewport";
import { Icon, type IconName } from "@/icons";
import { Button, Disclosure, EmptyState, IconButton, Select, SelectItem, Skeleton, TextArea, cx } from "@/ui";
import type { AiContextSummary, AiRunDetail } from "../api-types";
import { useAiHealth, useAiRun, useContextPreview, useRunHistory, UNAVAILABLE_CODES } from "../hooks";
import { isTerminal } from "../run-update";
import { AiRequestError, useAiSource } from "../source";
import { AiMark, AiUnavailable, ContextChips, DroppedItems, QueueNote, RunErrorLine, RunMeta, RunTimeline, TestDoubleBanner } from "./parts";
import { ProposalCard, type NameLookup } from "./proposal-card";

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
  /** Part selected in the viewport — offered as the review's focus. */
  selectedPartId?: string | null;
  /** Display name of the selected part (from the manifest), shown before the context preview loads. */
  selectedPartName?: string | null;
  /** Render a proposal in the viewport (null stops the preview). */
  onPreview: (preview: CreativeDirectorPreview | null) => void;
  onAccepted: (version: VersionSummary) => void;
  onFocusPart: (partId: string) => void;
  /** Let the person place the pin on the garment; resolve null if they cancel. */
  onRequestAnchor?: (observation: { partId: string | null; title: string }) => Promise<AnnotationAnchor | null>;
  /** Capture + attach previews for a version that has none (seeds), before a run. */
  ensureVersionPreviews?: (versionId: string) => Promise<void>;
  /** Show this run (e.g. one started before the demo); otherwise the latest review of the version. */
  initialRunId?: string | null;
  className?: string;
}

const KIND_ICON: Record<CreativeReview["observations"][number]["kind"], IconName> = {
  strength: "check",
  issue: "warning",
  question: "comment",
};

function ScoreDots({ score }: { score: number }) {
  return (
    <span aria-hidden className="flex shrink-0 items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={cx("h-2 w-1.5 rounded-[1px]", n <= score ? "bg-ink-2" : "bg-line")} />
      ))}
    </span>
  );
}

function Section({ title, children, meta }: { title: string; children: ReactNode; meta?: ReactNode }) {
  return (
    <section className="flex flex-col gap-2 border-t border-line px-(--ui-panel-px) py-3">
      <header className="flex items-baseline gap-2">
        <h3 className="m-0 flex-1 text-(length:--ui-fs-xs) font-semibold tracking-[0.06em] text-ink-3 uppercase">{title}</h3>
        {meta}
      </header>
      {children}
    </section>
  );
}

export function CreativeDirectorPanel(props: CreativeDirectorPanelProps) {
  const {
    versionId,
    versionNumber,
    workingIsDirty,
    viewerCapabilities,
    selectedPartId,
    onPreview,
    onAccepted,
    onFocusPart,
    onRequestAnchor,
    ensureVersionPreviews,
    initialRunId,
    className,
  } = props;
  const t = useTranslations("ai.cd");
  const ta = useTranslations("ai.actions");
  const tc = useTranslations("ai.context");
  const tt = useTranslations("ai.timeline");
  const tStatus = useTranslations("ai.status");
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

  /* ---------------- composer ---------------- */
  const [focus, setFocus] = useState("");
  const [dismissedPart, setDismissedPart] = useState<string | null>(null);
  const focusPartId = selectedPartId && selectedPartId !== dismissedPart ? selectedPartId : undefined;
  const previewRequest = useMemo(
    () =>
      versionId && canRun && health.status === "available" && !active
        ? ({ kind: "creative_review", versionId, focus: focus.trim() || undefined, focusPartId } as const)
        : null,
    [versionId, canRun, health.status, active, focus, focusPartId],
  );
  const preview = useContextPreview(previewRequest);
  const focusPartName =
    props.selectedPartName ?? (preview.context?.kind === "creative_review" ? (preview.context.focusPart?.name ?? null) : null);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  const start = useCallback(async () => {
    if (!versionId) return;
    setStarting(true);
    setStartError(null);
    try {
      if (ensureVersionPreviews && !workingIsDirty && preview.context?.kind === "creative_review" && preview.context.views.length === 0) {
        await ensureVersionPreviews(versionId).catch(() => undefined); // text-only review if capture fails
      }
      const started = await source.start({ kind: "creative_review", versionId, focus: focus.trim() || undefined, focusPartId });
      setChosen({ versionId, runId: started.run.id, seed: started });
      history.reload();
    } catch (err) {
      const e = err instanceof AiRequestError ? err : null;
      if (e && UNAVAILABLE_CODES.has(e.code)) health.markUnavailable(e.code, e.retryAt);
      else setStartError(e?.code ?? "unknown");
    } finally {
      setStarting(false);
    }
  }, [versionId, ensureVersionPreviews, workingIsDirty, preview.context, source, focus, focusPartId, history, health]);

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

  /* ---------------- 3D preview ---------------- */
  const [previewing, setPreviewing] = useState<string | null>(null);
  const onPreviewRef = useRef(onPreview);
  useEffect(() => {
    onPreviewRef.current = onPreview;
  }, [onPreview]);
  const stopPreview = useCallback(() => {
    setPreviewing(null);
    onPreviewRef.current(null);
  }, []);
  // A different run (or version) invalidates any preview; unmounting stops it too.
  useEffect(() => () => onPreviewRef.current(null), [runId]);

  /* ---------------- names for chips and change lists ---------------- */
  const context = (detail?.context ?? null) as AiContextSummary | null;
  const cdContext = context?.kind === "creative_review" ? context : null;
  const names: NameLookup = useMemo(
    () => ({
      part: (id) => cdContext?.partNames[id] ?? id,
      fabric: (id) => cdContext?.fabricNames[id] ?? id,
      accessory: (id) => cdContext?.accessoryNames[id] ?? id,
    }),
    [cdContext],
  );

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

  /* ---------------- render ---------------- */
  if (!versionId) {
    return (
      <div className={cx("flex flex-col", className)}>
        <PanelTop />
        <EmptyState title={t("noVersionTitle")} description={t("noVersionBody")} icon={<Icon name="version" size={20} />} />
      </div>
    );
  }

  const review = run?.status === "succeeded" ? (run.output as CreativeReview | null) : null;
  const pinned = new Map((detail?.pinned ?? []).map((p) => [p.observationId, p.noteNumber]));
  const reviewedNumber = cdContext?.version.number ?? versionNumber ?? null;
  const historyRuns = history.runs ?? [];
  const unavailable = health.status === "unavailable" || health.status === "error";
  // A finished review is the primary content: the composer moves below it ("Ask again").
  const composerOnTop = canRun && !active && !review;

  const composer =
    canRun && !active ? (
      <>
            {workingIsDirty ? (
              <p className="m-0 flex items-start gap-1.5 text-(length:--ui-fs-xs) text-ink-3">
                <Icon name="info" size={12} className="mt-0.5 shrink-0" />
                <span>{t("dirty")}</span>
              </p>
            ) : null}
            <TextArea
              label={t("focusLabel")}
              placeholder={t("focusPlaceholder")}
              value={focus}
              onChange={setFocus}
              rows={2}
              maxLength={400}
              isDisabled={health.status !== "available"}
            />
            {focusPartId && focusPartName ? (
              <div className="flex items-center gap-1 text-(length:--ui-fs-xs) text-ink-2">
                <Icon name="frame" size={12} className="text-ink-3" />
                <span className="min-w-0 flex-1 truncate">{t("focusPartChip", { name: focusPartName })}</span>
                <IconButton
                  size="xs"
                  label={t("clearFocusPart", { name: focusPartName })}
                  icon={<Icon name="close" size={12} />}
                  onPress={() => setDismissedPart(focusPartId)}
                />
              </div>
            ) : null}
            <Button
              variant="primary"
              icon={<Icon name="ai" />}
              onPress={start}
              isPending={starting}
              isDisabled={health.status !== "available"}
            >
              {t("run", { number: versionNumber ?? reviewedNumber ?? 0 })}
            </Button>
            {startError ? <RunErrorLine code={startError} /> : null}
            {health.status === "available" ? (
              <Disclosure
                key={review ? "after-review" : "first-review"}
                title={tc("title")}
                level={4}
                className="-mx-(--ui-panel-px) border-b-0"
                defaultExpanded={!review}
              >
                <div className="px-(--ui-panel-px) pb-2">
                  <p className="m-0 mb-2 text-(length:--ui-fs-xs) text-ink-3">{tc("preview")}</p>
                  {preview.context ? (
                    <ContextChips context={preview.context} />
                  ) : preview.error ? (
                    <RunErrorLine code={preview.error.code} />
                  ) : (
                    <div className="flex flex-wrap gap-1">
                      {[64, 52, 80, 48].map((w) => (
                        <Skeleton key={w} className="h-5" style={{ width: w }} />
                      ))}
                    </div>
                  )}
                </div>
              </Disclosure>
            ) : null}
      </>
    ) : null;

  return (
    <div className={cx("flex min-h-0 flex-col", className)}>
      <PanelTop />

      {unavailable || !canRun ? (
        <div className="flex flex-col gap-2.5 px-(--ui-panel-px) pb-3">
          {unavailable ? (
            <AiUnavailable reason={health.reason} retryAt={health.retryAt} onCheck={() => void health.refresh()} checking={health.checking} />
          ) : null}
          {!canRun ? <p className="m-0 text-(length:--ui-fs-sm) text-ink-3">{t("noPermission")}</p> : null}
        </div>
      ) : null}

      {composerOnTop ? <div className="flex flex-col gap-2.5 px-(--ui-panel-px) pb-3">{composer}</div> : null}

      {/* ---- the run ---- */}
      {run ? (
        <div className="flex flex-col">
          {active || run.status === "failed" || run.status === "cancelled" ? (
            <Section
              title={t("result", { number: reviewedNumber ?? 0 })}
              meta={
                <span className={cx("text-(length:--ui-fs-xs)", run.status === "failed" ? "text-danger" : "text-ink-3")}>
                  {tStatus(run.status)}
                </span>
              }
            >
              <QueueNote position={detail?.queuePosition ?? null} />
              <RunTimeline kind="creative_review" steps={run.steps} status={run.status} />
              {run.error && run.status !== "cancelled" ? <RunErrorLine code={run.error.code} retryAt={detail?.retryAt} /> : null}
              {active ? (
                <Button size="sm" variant="quiet" onPress={cancel} isPending={cancelling} className="self-start">
                  {cancelling ? ta("cancelling") : ta("cancel")}
                </Button>
              ) : null}
            </Section>
          ) : null}

          {review && detail ? (
            <>
              <Section
                title={t("result", { number: reviewedNumber ?? 0 })}
                meta={<span className="text-(length:--ui-fs-xs) text-ink-3">{run.requestedBy.name}</span>}
              >
                <TestDoubleBanner model={run.model} />
                <RunMeta run={run} />
                {cdContext && cdContext.views.length === 0 ? (
                  <p className="m-0 text-(length:--ui-fs-xs) text-ink-3">{t("noViews")}</p>
                ) : null}
                <p className="m-0 text-(length:--ui-fs-md) leading-relaxed text-ink">{review.summary}</p>
              </Section>

              {review.scores.length ? (
                <Section title={t("scores")}>
                  <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
                    {[...review.scores]
                      .sort((a, b) => Number(CREATIVE_CRITERIA.includes(a.criterionId as never)) - Number(CREATIVE_CRITERIA.includes(b.criterionId as never)))
                      .map((s) => (
                        <li key={s.criterionId} className="flex flex-col gap-0.5">
                          <div className="flex items-center gap-2">
                            <span className="min-w-0 flex-1 truncate text-(length:--ui-fs-sm) text-ink">
                              {s.label}
                              {!CREATIVE_CRITERIA.includes(s.criterionId as never) ? (
                                <span className="text-ink-3"> · {t("briefCriterion")}</span>
                              ) : null}
                            </span>
                            <ScoreDots score={s.score} />
                            <span
                              className="shrink-0 font-mono text-(length:--ui-fs-xs) whitespace-nowrap text-ink-2 tabular-nums"
                              aria-label={t("scoreValue", { score: s.score })}
                            >
                              {t("scoreShort", { score: s.score })}
                            </span>
                          </div>
                          <p className="m-0 text-(length:--ui-fs-xs) leading-snug text-ink-2">{s.rationale}</p>
                        </li>
                      ))}
                  </ul>
                </Section>
              ) : null}

              <Section title={t("observations")}>
                {review.observations.length === 0 ? <p className="m-0 text-(length:--ui-fs-sm) text-ink-3">{t("observationsEmpty")}</p> : null}
                <ul className="m-0 flex list-none flex-col gap-3 p-0">
                  {review.observations.map((o) => {
                    const noteNumber = pinned.get(o.id);
                    return (
                      <li key={o.id} className="flex gap-2">
                        <Icon
                          name={KIND_ICON[o.kind]}
                          size={16}
                          label={t(`kind.${o.kind}`)}
                          className={cx("mt-px shrink-0", o.kind === "issue" ? "text-warning" : o.kind === "strength" ? "text-success" : "text-info")}
                        />
                        <div className="flex min-w-0 flex-1 flex-col gap-1">
                          <p className="m-0 text-(length:--ui-fs-sm) font-medium text-ink">{o.title}</p>
                          <p className="m-0 text-(length:--ui-fs-sm) leading-snug text-ink-2">{o.detail}</p>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-(length:--ui-fs-xs) text-ink-3">
                            {o.severity ? <span>{t(`severity.${o.severity}`)}</span> : null}
                            {o.view ? <span>{t(`view.${o.view}`)}</span> : null}
                            {o.partId ? (
                              <Button
                                size="xs"
                                variant="quiet"
                                icon={<Icon name="frame" size={12} />}
                                onPress={() => onFocusPart(o.partId!)}
                                aria-label={t("showPart", { part: names.part(o.partId) })}
                              >
                                {names.part(o.partId)}
                              </Button>
                            ) : null}
                            {noteNumber !== undefined ? (
                              <span className="inline-flex items-center gap-1 text-ink-2">
                                <Icon name="pin" size={12} />
                                {t("pinned", { number: noteNumber })}
                              </span>
                            ) : canPin ? (
                              <Button size="xs" variant="quiet" icon={<Icon name="pin" size={12} />} onPress={() => void pin(o)} isPending={pinning === o.id}>
                                {t("pin")}
                              </Button>
                            ) : null}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
                {pinError ? <RunErrorLine code={pinError} /> : null}
              </Section>

              <Section title={t("proposals")}>
                {detail.proposals.length === 0 ? <p className="m-0 text-(length:--ui-fs-sm) text-ink-3">{t("proposalsEmpty")}</p> : null}
                <div className="flex flex-col gap-4">
                  {detail.proposals.map((p) => (
                    <ProposalCard
                      key={p.id}
                      proposal={p}
                      names={names}
                      isPreviewing={previewing === p.id}
                      onTogglePreview={() => {
                        if (previewing === p.id || !p.previewState) stopPreview();
                        else {
                          setPreviewing(p.id);
                          onPreviewRef.current({ state: p.previewState, changedPartIds: p.changedPartIds, proposalId: p.id, title: p.title });
                        }
                      }}
                      canAccept={canAccept}
                      canReject={canReject}
                      onAccepted={(version) => {
                        stopPreview();
                        onAccepted(version);
                      }}
                      onDecided={() => void refresh()}
                    />
                  ))}
                </div>
              </Section>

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

              <div className="border-t border-line">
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
          ) : null}

          {review && composer ? (
            <Section title={t("again")}>
              <div className="flex flex-col gap-2.5">{composer}</div>
            </Section>
          ) : null}

          {historyRuns.length > 1 ? (
            <div className="border-t border-line px-(--ui-panel-px) py-3">
              <Select
                label={t("history")}
                size="sm"
                selectedKey={runId}
                onSelectionChange={(key) => {
                  stopPreview();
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
      ) : null}
    </div>
  );
}

function PanelTop() {
  const t = useTranslations("ai.cd");
  return (
    <div className="flex flex-col gap-1.5 px-(--ui-panel-px) pt-3 pb-2.5">
      <div className="flex items-center gap-2">
        <h2 className="m-0 min-w-0 flex-1 truncate text-(length:--ui-fs-md) font-semibold text-ink">{t("title")}</h2>
        <AiMark />
      </div>
      <p className="m-0 text-(length:--ui-fs-xs) text-ink-3">{t("subtitle")}</p>
      <p className="m-0 flex items-start gap-1.5 text-(length:--ui-fs-xs) text-ink-2">
        <Icon name="info" size={12} className="mt-0.5 shrink-0 text-ink-3" />
        <span>{t("scope")}</span>
      </p>
    </div>
  );
}
