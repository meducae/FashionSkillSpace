"use client";
/**
 * AI Project Architect for a house's brief: drafts a structured plan from the brief (roles, milestones, tasks
 * with dependencies, criteria weights, deliverables, risks, questions), which a person edits and approves.
 * Nothing is created from AI output directly — onApprove hands the human-edited plan to the page, which
 * publishes it through the platform. OWNER: atelier-ai.
 */
import { useFormatter, useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ProjectPlan } from "@/contracts/ai";
import type { AiRunDTO } from "@/contracts/domain";
import { Icon } from "@/icons";
import { Button, Dialog, Disclosure, Modal, Skeleton, TextArea, cx } from "@/ui";
import type { AiRunDetail } from "../api-types";
import { UNAVAILABLE_CODES, useAiHealth, useAiRun, useContextPreview, useRunHistory } from "../hooks";
import { isTerminal } from "../run-update";
import { AiRequestError, useAiSource } from "../source";
import { AiMark, AiUnavailable, ContextChips, DroppedItems, QueueNote, RunErrorLine, RunMeta, RunTimeline, TestDoubleBanner } from "./parts";
import { cleanPlan, countEdits, PlanEditor, planIssues } from "./plan-editor";

export interface ProjectArchitectPlanProps {
  briefId: string;
  /** Show this run (e.g. brief.aiPlanRunId); otherwise the latest plan drafted for the brief. */
  initialRunId?: string | null;
  /** The person approved the (edited) plan; the page publishes it with the run id. */
  onApprove: (plan: ProjectPlan, runId: string) => void | Promise<void>;
  /** Fires on every run change (e.g. disable "Publish" while a draft is being made). */
  onRunChange?: (run: AiRunDTO | null) => void;
  /** The page is publishing (pending state of the approve button). */
  isApproving?: boolean;
  /** The page already titles this section: drop the heading, keep the AI mark and the description. */
  hideTitle?: boolean;
  className?: string;
}

function Editor({
  run,
  draft,
  onApprove,
  isApproving,
  onRegenerate,
}: {
  run: AiRunDTO;
  draft: ProjectPlan;
  onApprove: ProjectArchitectPlanProps["onApprove"];
  isApproving?: boolean;
  onRegenerate: () => void;
}) {
  const t = useTranslations("ai.plan");
  const format = useFormatter();
  const [plan, setPlan] = useState(draft);
  const [approving, setApproving] = useState(false);
  const issues = useMemo(() => planIssues(plan), [plan]);
  const edits = countEdits(draft, plan);
  const pending = approving || !!isApproving;

  const approve = async () => {
    setApproving(true);
    try {
      await onApprove(cleanPlan(plan), run.id);
    } finally {
      setApproving(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="text-(length:--ui-fs-sm) text-ink-2">
          {t("draftFrom", { time: format.dateTime(new Date(run.finishedAt ?? run.createdAt), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) })}
        </span>
        {edits > 0 ? (
          <>
            <span className="text-(length:--ui-fs-sm) text-ink-3">· {t("edited", { count: edits })}</span>
            <Button size="xs" variant="quiet" onPress={() => setPlan(draft)} isDisabled={pending}>
              {t("reset")}
            </Button>
          </>
        ) : null}
      </div>
      <PlanEditor plan={plan} onChange={setPlan} isDisabled={pending} />
      <div className="flex flex-col gap-2 border-t border-line pt-4">
        {issues.length ? (
          <ul className="m-0 flex list-none flex-col gap-1 p-0" role="status">
            {issues.map((issue) => (
              <li key={issue} className="flex items-center gap-1.5 text-(length:--ui-fs-sm) text-warning">
                <Icon name="warning" size={16} />
                {t(`invalid.${issue}`)}
              </li>
            ))}
          </ul>
        ) : null}
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary" icon={<Icon name="approve" />} onPress={approve} isPending={pending} isDisabled={issues.length > 0}>
            {t("approve")}
          </Button>
          <Button variant="quiet" icon={<Icon name="ai" className="text-ai" />} onPress={onRegenerate} isDisabled={pending}>
            {t("regenerate")}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function ProjectArchitectPlan({ briefId, initialRunId, onApprove, onRunChange, isApproving, hideTitle = false, className }: ProjectArchitectPlanProps) {
  const t = useTranslations("ai.plan");
  // Under the page's own heading the root is a plain div (no second region with the same name).
  const Root = hideTitle ? "div" : "section";
  const rootLabel = hideTitle ? {} : { "aria-label": t("title") };
  const ta = useTranslations("ai.actions");
  const tc = useTranslations("ai.context");
  const tt = useTranslations("ai.timeline");
  const source = useAiSource();
  const health = useAiHealth();

  const history = useRunHistory({ briefId, kind: "project_plan" });
  const [chosen, setChosen] = useState<{ runId: string; seed: AiRunDetail | null } | null>(null);
  const runId = chosen?.runId ?? initialRunId ?? history.runs?.[0]?.id ?? null;
  const { detail, refresh } = useAiRun(runId, chosen?.seed ?? null);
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
  const draft = run?.status === "succeeded" ? (run.output as ProjectPlan | null) : null;
  const request = useMemo(
    () => (!draft && !active && health.status === "available" ? ({ kind: "project_plan", briefId } as const) : null),
    [draft, active, health.status, briefId],
  );
  const preview = useContextPreview(request);

  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const start = useCallback(
    async (extra: { instructions?: string; previousRunId?: string } = {}) => {
      setStarting(true);
      setStartError(null);
      try {
        const started = await source.start({ kind: "project_plan", briefId, ...extra });
        setChosen({ runId: started.run.id, seed: started });
        history.reload();
        return true;
      } catch (err) {
        const e = err instanceof AiRequestError ? err : null;
        if (e && UNAVAILABLE_CODES.has(e.code)) health.markUnavailable(e.code, e.retryAt);
        else setStartError(e?.code ?? "unknown");
        return false;
      } finally {
        setStarting(false);
      }
    },
    [source, briefId, history, health],
  );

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

  const [regenOpen, setRegenOpen] = useState(false);
  const [instructions, setInstructions] = useState("");

  return (
    <Root {...rootLabel} className={cx("flex flex-col gap-4", className)}>
      <header className="flex flex-col gap-1">
        {hideTitle ? (
          <p className="m-0 flex max-w-[68ch] items-start gap-2 text-(length:--ui-fs-sm) text-ink-3">
            <AiMark className="mt-0.5 shrink-0" />
            <span>{t("subtitle")}</span>
          </p>
        ) : (
          <>
            <div className="flex items-center gap-2">
              <h2 className="m-0 text-(length:--ui-fs-lg) font-semibold text-ink">{t("title")}</h2>
              <AiMark />
            </div>
            <p className="m-0 max-w-[68ch] text-(length:--ui-fs-sm) text-ink-3">{t("subtitle")}</p>
          </>
        )}
      </header>

      {unavailable ? <AiUnavailable reason={health.reason} retryAt={health.retryAt} onCheck={() => void health.refresh()} checking={health.checking} /> : null}

      {!draft && !active ? (
        <div className="flex flex-col gap-3">
          {!unavailable ? (
            <div className="flex flex-col gap-2">
              <p className="m-0 text-(length:--ui-fs-xs) font-semibold text-ink-3">{tc("title")}</p>
              {preview.context ? (
                <ContextChips context={preview.context} />
              ) : preview.error ? (
                <RunErrorLine code={preview.error.code} />
              ) : (
                <div className="flex gap-1">
                  {[110, 80, 100, 120].map((w) => (
                    <Skeleton key={w} className="h-5" style={{ width: w }} />
                  ))}
                </div>
              )}
            </div>
          ) : null}
          {run && (run.status === "failed" || run.status === "cancelled") ? (
            <div className="flex flex-col gap-2 border-t border-line pt-3">
              <RunTimeline kind="project_plan" steps={run.steps} status={run.status} />
              {run.error && run.status !== "cancelled" ? <RunErrorLine code={run.error.code} retryAt={detail?.retryAt} /> : null}
            </div>
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="primary" icon={<Icon name="ai" />} onPress={() => void start()} isPending={starting} isDisabled={unavailable}>
              {run ? ta("retry") : t("start")}
            </Button>
            {startError ? <RunErrorLine code={startError} /> : null}
          </div>
        </div>
      ) : null}

      {run && active ? (
        <div className="flex flex-col gap-2 border-t border-line pt-3">
          <p className="m-0 text-(length:--ui-fs-sm) font-medium text-ink">{t("drafting")}</p>
          <QueueNote position={detail?.queuePosition ?? null} />
          <RunTimeline kind="project_plan" steps={run.steps} status={run.status} />
          <Button size="sm" variant="quiet" onPress={cancel} isPending={cancelling} className="self-start">
            {cancelling ? ta("cancelling") : ta("cancel")}
          </Button>
        </div>
      ) : null}

      {draft && run ? (
        <div className="flex flex-col gap-4">
          <TestDoubleBanner model={run.model} />
          <RunMeta run={run} />
          <Editor key={run.id} run={run} draft={draft} onApprove={onApprove} isApproving={isApproving} onRegenerate={() => setRegenOpen(true)} />
          <div className="flex flex-col border-t border-line">
            <DroppedItems dropped={run.dropped} title={run.dropped.length ? `${t("aiNotes")} (${run.dropped.length})` : undefined} />
            {detail?.context ? (
              <Disclosure title={tc("title")} level={4}>
                <div className="px-(--ui-panel-px) pb-3">
                  <p className="m-0 mb-2 text-(length:--ui-fs-xs) text-ink-3">{tc("frozen")}</p>
                  <ContextChips context={detail.context} />
                </div>
              </Disclosure>
            ) : null}
            <Disclosure title={tt("label")} level={4}>
              <div className="px-(--ui-panel-px) pb-3">
                <RunTimeline kind="project_plan" steps={run.steps} status={run.status} />
              </div>
            </Disclosure>
          </div>
        </div>
      ) : null}

      <Modal isOpen={regenOpen} onOpenChange={setRegenOpen} isDismissable={!starting} size="sm">
        <Dialog
          title={t("regenerateTitle")}
          description={t("regenerateHint")}
          footer={
            <>
              <Button variant="quiet" onPress={() => setRegenOpen(false)} isDisabled={starting}>
                {ta("cancel")}
              </Button>
              <Button
                variant="primary"
                icon={<Icon name="ai" />}
                isPending={starting}
                onPress={async () => {
                  const ok = await start({ instructions: instructions.trim() || undefined, previousRunId: run?.id });
                  if (ok) {
                    setRegenOpen(false);
                    setInstructions("");
                  }
                }}
              >
                {t("regenerateRun")}
              </Button>
            </>
          }
        >
          <TextArea
            label={t("instructionsLabel")}
            placeholder={t("instructionsPlaceholder")}
            value={instructions}
            onChange={setInstructions}
            rows={3}
            maxLength={800}
          />
          {startError ? <RunErrorLine code={startError} className="mt-2" /> : null}
        </Dialog>
      </Modal>
    </Root>
  );
}
