"use client";
/**
 * Brief check (D-017) in the submit flow: every requirement, deliverable and criterion of the brief, checked
 * against the team's submission package (versions, previews, sign-offs, credits) — met / partly / not evidenced,
 * each citing package versions. Advisory: it never blocks the submission and never creates evidence. Brief items
 * the AI did not return validly stay visible as "Not checked". OWNER: atelier-ai.
 */
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { BriefCheck } from "@/contracts/ai";
import type { AiRunDTO } from "@/contracts/domain";
import { Icon } from "@/icons";
import { Button, Disclosure, Link, Skeleton, StatusTag, cx } from "@/ui";
import type { AiRunDetail } from "../api-types";
import { UNAVAILABLE_CODES, useAiHealth, useAiRun, useContextPreview, useRunHistory } from "../hooks";
import { isTerminal } from "../run-update";
import { AiRequestError, useAiSource } from "../source";
import { AiMark, AiUnavailable, ContextChips, DroppedItems, QueueNote, RunErrorLine, RunMeta, RunTimeline, TestDoubleBanner } from "./parts";

export interface BriefChecklistProps {
  /** The team's project for the brief (null → asks to choose one). */
  projectId: string | null;
  /**
   * The versions the team is about to submit. Omitted → the server uses the line head of every piece;
   * an empty array → nothing is ticked yet, so there is nothing to check.
   */
  versionIds?: readonly string[];
  /** The submission statement as currently typed. */
  statement?: string;
  /** Link for a cited version (e.g. to the review or atelier page). */
  versionHref?: (versionId: string) => string;
  onRunChange?: (run: AiRunDTO | null) => void;
  initialRunId?: string | null;
  /** The page already titles this section: drop the heading, keep the AI mark, description and advisory line. */
  hideTitle?: boolean;
  className?: string;
}

type ItemStatus = BriefCheck["items"][number]["status"] | "unchecked";
const TONE = { met: "success", partly: "warning", not_evidenced: "danger", unchecked: "muted" } as const;
const GROUPS = ["requirement", "deliverable", "criterion"] as const;

function sameSet(a: readonly string[], b: readonly string[]) {
  return a.length === b.length && a.every((x) => b.includes(x));
}

export function BriefChecklist({ projectId, versionIds, statement, versionHref, onRunChange, initialRunId, hideTitle = false, className }: BriefChecklistProps) {
  const t = useTranslations("ai.check");
  // Under the page's own heading the root is a plain div (no second region with the same name).
  const Root = hideTitle ? "div" : "section";
  const rootLabel = hideTitle ? {} : { "aria-label": t("title") };
  const ta = useTranslations("ai.actions");
  const tc = useTranslations("ai.context");
  const tt = useTranslations("ai.timeline");
  const tm = useTranslations("ai.meta");
  const source = useAiSource();
  const health = useAiHealth();

  const ids = useMemo(() => (versionIds ? [...new Set(versionIds)] : undefined), [versionIds]);
  const nothingTicked = !!ids && ids.length === 0;
  const history = useRunHistory(projectId ? { projectId, kind: "brief_check" } : null);
  const [chosen, setChosen] = useState<{ projectId: string; runId: string; seed: AiRunDetail | null } | null>(null);
  const chosenHere = chosen && chosen.projectId === projectId ? chosen : null;
  const runId = chosenHere?.runId ?? initialRunId ?? history.runs?.[0]?.id ?? null;
  const { detail, refresh } = useAiRun(projectId ? runId : null, chosenHere?.seed ?? null);
  const run = detail?.run ?? null;
  const active = !!run && !isTerminal(run.status);

  const onRunChangeRef = useRef(onRunChange);
  useEffect(() => {
    onRunChangeRef.current = onRunChange;
  }, [onRunChange]);
  useEffect(() => {
    onRunChangeRef.current?.(run);
  }, [run]);

  const unavailable = health.status === "unavailable" || health.status === "error";
  const checkContext = detail?.context?.kind === "brief_check" ? detail.context : null;
  const check = run?.status === "succeeded" ? (run.output as BriefCheck | null) : null;
  const stale = !!(check && checkContext && ids && !sameSet(Object.keys(checkContext.versionLabels), ids));

  // The statement changes on every keystroke; the preview only depends on the package.
  const previewRequest = useMemo(
    () =>
      projectId && !active && !nothingTicked && health.status === "available" ? ({ kind: "brief_check", projectId, versionIds: ids } as const) : null,
    [projectId, active, nothingTicked, health.status, ids],
  );
  const preview = useContextPreview(previewRequest);

  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const start = useCallback(async () => {
    if (!projectId || nothingTicked) return;
    setStarting(true);
    setStartError(null);
    try {
      const started = await source.start({ kind: "brief_check", projectId, versionIds: ids, statement: statement?.trim() || undefined });
      setChosen({ projectId, runId: started.run.id, seed: started });
      history.reload();
    } catch (err) {
      const e = err instanceof AiRequestError ? err : null;
      if (e && UNAVAILABLE_CODES.has(e.code)) health.markUnavailable(e.code, e.retryAt);
      else setStartError(e?.code ?? "unknown");
    } finally {
      setStarting(false);
    }
  }, [projectId, nothingTicked, source, ids, statement, history, health]);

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

  const results = new Map((check?.items ?? []).map((i) => [i.id, i]));
  const counts = { met: 0, partly: 0, missing: 0, unchecked: 0 };
  for (const item of check?.items ?? []) {
    if (item.status === "met") counts.met++;
    else if (item.status === "partly") counts.partly++;
    else counts.missing++;
  }
  if (checkContext) counts.unchecked = checkContext.checklist.filter((i) => !results.has(i.id)).length;

  return (
    <Root {...rootLabel} className={cx("flex flex-col gap-3", className)}>
      <header className="flex flex-col gap-1">
        {hideTitle ? (
          <p className="m-0 flex items-start gap-2 text-(length:--ui-fs-sm) text-ink-3">
            <AiMark className="mt-0.5 shrink-0" />
            <span>{t("subtitle")}</span>
          </p>
        ) : (
          <>
            <div className="flex items-center gap-2">
              <h3 className="m-0 text-(length:--ui-fs-md) font-semibold text-ink">{t("title")}</h3>
              <AiMark />
            </div>
            <p className="m-0 text-(length:--ui-fs-sm) text-ink-3">{t("subtitle")}</p>
          </>
        )}
        <p className="m-0 flex items-start gap-1.5 text-(length:--ui-fs-xs) text-ink-2">
          <Icon name="info" size={12} className="mt-0.5 shrink-0 text-ink-3" />
          <span>{t("advisory")}</span>
        </p>
      </header>

      {!projectId ? <p className="m-0 text-(length:--ui-fs-sm) text-ink-3">{t("noProject")}</p> : null}
      {projectId && unavailable ? (
        <AiUnavailable reason={health.reason} retryAt={health.retryAt} onCheck={() => void health.refresh()} checking={health.checking} />
      ) : null}

      {projectId && !active ? (
        <div className="flex flex-col gap-2">
          {nothingTicked ? (
            <p className="m-0 text-(length:--ui-fs-sm) text-ink-3">{t("noVersions")}</p>
          ) : !unavailable && !check ? (
            preview.context ? (
              <ContextChips context={preview.context} />
            ) : preview.error ? (
              <RunErrorLine code={preview.error.code} />
            ) : (
              <div className="flex gap-1">
                {[110, 120, 90].map((w) => (
                  <Skeleton key={w} className="h-5" style={{ width: w }} />
                ))}
              </div>
            )
          ) : null}
          {stale ? <p className="m-0 text-(length:--ui-fs-sm) text-warning">{t("stale")}</p> : null}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant={check ? "secondary" : "primary"}
              size="sm"
              icon={<Icon name="ai" className={check ? "text-ai" : undefined} />}
              onPress={start}
              isPending={starting}
              isDisabled={unavailable || nothingTicked}
            >
              {check ? ta("runAgain") : t("start")}
            </Button>
            {startError ? <RunErrorLine code={startError} /> : null}
          </div>
        </div>
      ) : null}

      {run && (active || run.status === "failed" || run.status === "cancelled") ? (
        <div className="flex flex-col gap-2 border-t border-line pt-3">
          {active ? <p className="m-0 text-(length:--ui-fs-sm) font-medium text-ink">{t("running")}</p> : null}
          <QueueNote position={detail?.queuePosition ?? null} />
          <RunTimeline kind="brief_check" steps={run.steps} status={run.status} />
          {run.error && run.status !== "cancelled" ? <RunErrorLine code={run.error.code} retryAt={detail?.retryAt} /> : null}
          {active ? (
            <Button size="sm" variant="quiet" onPress={cancel} isPending={cancelling} className="self-start">
              {cancelling ? ta("cancelling") : ta("cancel")}
            </Button>
          ) : null}
        </div>
      ) : null}

      {check && run && checkContext ? (
        <div className="flex flex-col gap-3 border-t border-line pt-3">
          <TestDoubleBanner model={run.model} />
          <RunMeta run={run} />
          <p className="m-0 text-(length:--ui-fs-md) leading-relaxed text-ink">{check.summary}</p>
          <p className="m-0 text-(length:--ui-fs-xs) text-ink-3" role="status">
            {t("counts", counts)}
          </p>
          {GROUPS.map((group) => {
            const items = checkContext.checklist.filter((i) => i.kind === group);
            if (!items.length) return null;
            return (
              <div key={group} className="flex flex-col gap-2">
                <p className="m-0 text-(length:--ui-fs-xs) font-semibold text-ink-3">{t(`groups.${group}`)}</p>
                <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
                  {items.map((brief) => {
                    const result = results.get(brief.id);
                    const status: ItemStatus = result?.status ?? "unchecked";
                    return (
                      <li key={brief.id} className="flex flex-col gap-1 border-l-2 border-line pl-3">
                        <div className="flex items-start gap-2">
                          <span className="min-w-0 flex-1 text-(length:--ui-fs-sm) text-ink">{brief.text}</span>
                          <StatusTag tone={TONE[status]}>{t(`status.${status}`)}</StatusTag>
                        </div>
                        <p className="m-0 text-(length:--ui-fs-xs) leading-snug text-ink-2">{result ? result.rationale : t("uncheckedHint")}</p>
                        {result?.versionIds.length ? (
                          <span className="flex flex-wrap gap-1">
                            {result.versionIds.map((id) => {
                              const label = checkContext.versionLabels[id] ?? id;
                              const chip = "inline-flex items-center gap-1 rounded-control bg-surface-2 px-2 py-0.5 text-(length:--ui-fs-xs) text-ink-2";
                              return versionHref ? (
                                <Link key={id} variant="quiet" href={versionHref(id)} aria-label={t("versionOpen", { label })} className={cx(chip, "hover:bg-surface-inverse/10")}>
                                  <Icon name="version" size={12} className="text-ink-3" />
                                  {label}
                                </Link>
                              ) : (
                                <span key={id} className={chip}>
                                  <Icon name="version" size={12} className="text-ink-3" />
                                  {label}
                                </span>
                              );
                            })}
                          </span>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
          {check.missing.length ? (
            <div className="flex flex-col gap-1.5">
              <p className="m-0 text-(length:--ui-fs-xs) font-semibold text-ink-3">{t("missing")}</p>
              <ul className="m-0 flex list-none flex-col gap-1 p-0">
                {check.missing.map((m, i) => (
                  <li key={i} className="flex items-start gap-2 text-(length:--ui-fs-sm) text-ink-2">
                    <Icon name="arrow-right" size={12} className="mt-1 shrink-0 text-ink-3" />
                    <span>{m}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <div className="flex flex-col border-t border-line">
            <DroppedItems dropped={run.dropped} />
            <Disclosure title={tc("title")} level={4}>
              <div className="px-(--ui-panel-px) pb-3">
                <p className="m-0 mb-2 text-(length:--ui-fs-xs) text-ink-3">{tc("frozen")}</p>
                <ContextChips context={checkContext} />
              </div>
            </Disclosure>
            <Disclosure title={tt("label")} level={4}>
              <div className="px-(--ui-panel-px) pb-3">
                <RunTimeline kind="brief_check" steps={run.steps} status={run.status} />
              </div>
            </Disclosure>
          </div>
          <p className="m-0 text-(length:--ui-fs-xs) text-ink-3">{tm("requestedBy", { name: run.requestedBy.name })}</p>
        </div>
      ) : null}
    </Root>
  );
}
