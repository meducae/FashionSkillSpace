"use client";
/**
 * Shared AI UI pieces: the AI mark, the real-step run timeline, context chips, dropped-items transparency,
 * the unavailable state, run errors and the test-double banner. Tokens only (verdigris --a-ai for AI
 * attribution, never purple), density-aware through the --ui-* variables of src/ui. OWNER: atelier-ai.
 */
import { useFormatter, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import type { AiRunKind, AiRunStep, AiStepKey } from "@/contracts/ai";
import type { AiRunDTO } from "@/contracts/domain";
import { Icon, type IconName } from "@/icons";
import { Button, Disclosure, InlineAlert, Spinner, cx } from "@/ui";
import type { AiContextSummary } from "../api-types";
import { CONTEXT_STAT_KEYS, KIND_STEPS, parseDropReason, parseStepDetail, type StepParams } from "../format";
import { useElapsed } from "../hooks";

/* ------------------------------------------------------------------ */
/* AI mark                                                             */
/* ------------------------------------------------------------------ */

/** The explicit "AI" attribution: verdigris glyph + label. Always paired with text, never colour alone. */
export function AiMark({ className, children }: { className?: string; children?: ReactNode }) {
  const t = useTranslations("ai");
  // The identity's "ai" glyph is itself the AI monogram, so it carries the label (no doubled "AI AI").
  return (
    <span className={cx("inline-flex items-center gap-1 text-(length:--ui-fs-xs) text-ai", className)}>
      <Icon name="ai" size={16} label={t("tag")} />
      {children ? <span className="text-ink-3">{children}</span> : null}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Run timeline                                                        */
/* ------------------------------------------------------------------ */

function StepGlyph({ status }: { status: AiRunStep["status"] | "pending" }) {
  if (status === "active") return <Spinner size={12} className="text-ai" />;
  if (status === "done") return <Icon name="check" size={12} className="text-ink-3" />;
  if (status === "failed") return <Icon name="error" size={12} className="text-danger" />;
  return <span aria-hidden className="block size-[7px] rounded-pill border border-line-strong" />;
}

function useStepLabel() {
  const t = useTranslations("ai");
  return (key: AiStepKey, status: AiRunStep["status"] | "pending", params: StepParams) => {
    const p = { count: 0, dropped: 0, seconds: 0, ...params };
    return t(`steps.${key}.${status}`, p);
  };
}

function StepFacts({ step, params }: { step: AiRunStep; params: StepParams }) {
  const t = useTranslations("ai");
  const facts: string[] = [];
  if (step.key === "context") {
    for (const key of CONTEXT_STAT_KEYS) if (typeof params[key] === "number") facts.push(t(`stats.${key}`, { n: params[key] as number }));
  }
  if (typeof params.effort === "string" && step.key === "dispatch") facts.push(t("stepNote.effort", { effort: t(`effort.${params.effort}`) }));
  if (typeof params.attempt === "number") facts.push(t("stepNote.attempt", { attempt: params.attempt }));
  if (typeof params.reconnect === "number" && typeof params.of === "number")
    facts.push(t("stepNote.reconnect", { reconnect: params.reconnect, of: params.of }));
  if (typeof params.adjusted === "number" && params.adjusted > 0) facts.push(t("stepNote.adjusted", { adjusted: params.adjusted }));
  if (!facts.length) return null;
  return <p className="m-0 text-(length:--ui-fs-xs) leading-snug text-ink-3">{facts.join(" · ")}</p>;
}

function ActiveElapsed({ since }: { since: string }) {
  const t = useTranslations("ai");
  const seconds = useElapsed(since, true);
  if (seconds === null) return null;
  return <span className="shrink-0 font-mono text-(length:--ui-fs-xs) text-ink-3 tabular-nums">{t("timeline.elapsed", { seconds })}</span>;
}

/**
 * The run's real steps (persisted on the server as they happen). Steps not reached yet are listed muted so
 * people see what will happen; a spinner appears only on the step that is genuinely running.
 */
export function RunTimeline({ kind, steps, status, className }: { kind: AiRunKind; steps: AiRunStep[]; status: AiRunDTO["status"]; className?: string }) {
  const t = useTranslations("ai");
  const label = useStepLabel();
  const terminal = status === "succeeded" || status === "failed" || status === "cancelled";
  const known = new Map(steps.map((s) => [s.key, s]));
  const order = KIND_STEPS[kind];
  return (
    <ol aria-label={t("timeline.label")} className={cx("m-0 flex list-none flex-col gap-1.5 p-0", className)}>
      {order.map((key) => {
        const step = known.get(key);
        if (!step) {
          if (terminal) return null; // never reached: do not pretend it might still happen
          return (
            <li key={key} className="flex items-center gap-2 text-(length:--ui-fs-sm) text-ink-3">
              <span className="flex size-3 shrink-0 items-center justify-center">
                <StepGlyph status="pending" />
              </span>
              <span className="truncate">{label(key, "pending", {})}</span>
            </li>
          );
        }
        const params = parseStepDetail(step.detail);
        return (
          <li key={key} className="flex items-start gap-2" aria-current={step.status === "active" ? "step" : undefined}>
            <span className="mt-[3px] flex size-3 shrink-0 items-center justify-center">
              <StepGlyph status={step.status} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-2">
                <span
                  className={cx(
                    "min-w-0 flex-1 text-(length:--ui-fs-sm) leading-snug",
                    step.status === "failed" ? "text-danger" : step.status === "active" ? "text-ink" : "text-ink-2",
                  )}
                >
                  {label(key, step.status, params)}
                </span>
                {step.status === "active" ? <ActiveElapsed since={step.at} /> : null}
              </div>
              <StepFacts step={step} params={params} />
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/* ------------------------------------------------------------------ */
/* Context chips                                                       */
/* ------------------------------------------------------------------ */

function Chip({ icon, children, title }: { icon: IconName; children: ReactNode; title?: string }) {
  return (
    <li
      title={title}
      className="inline-flex max-w-full items-center gap-1.5 rounded-control bg-surface-2 px-2 py-0.5 text-(length:--ui-fs-xs) text-ink-2"
    >
      <Icon name={icon} size={12} className="shrink-0 text-ink-3" />
      <span className="truncate">{children}</span>
    </li>
  );
}

/** "Exactly what the AI sees": every input as a chip, from the server's own context summary. */
export function ContextChips({ context, className }: { context: AiContextSummary; className?: string }) {
  const t = useTranslations("ai");
  const tv = useTranslations("ai.cd.view");
  switch (context.kind) {
    case "creative_review":
      return (
        <div className={cx("flex flex-col gap-2", className)}>
          <ul className="m-0 flex list-none flex-wrap gap-1 p-0">
            <Chip icon="brief" title={context.brief?.house}>
              {context.brief ? t("context.brief", { title: context.brief.title }) : t("context.noBrief")}
            </Chip>
            <Chip icon="approve">{t("stats.criteria", { n: context.criteria.standard + context.criteria.brief })}</Chip>
            <Chip icon="version">
              {t("context.version", { number: context.version.number })} · {t("stats.changes", { n: context.changes })}
            </Chip>
            <Chip icon="parts">{t("stats.parts", { n: context.parts })}</Chip>
            <Chip icon="fabric">{t("stats.fabrics", { n: context.fabrics })}</Chip>
            <Chip icon="note">{t("stats.notes", { n: context.notes })}</Chip>
            <Chip icon="request-changes">{t("stats.decisions", { n: context.decisions })}</Chip>
            {context.otherPieces > 0 ? <Chip icon="look">{t("stats.pieces", { n: context.otherPieces })}</Chip> : null}
            {context.focusPart ? <Chip icon="frame">{t("context.focusPart", { name: context.focusPart.name })}</Chip> : null}
            {context.focus ? <Chip icon="comment">{t("context.focus", { text: context.focus })}</Chip> : null}
          </ul>
          <div className="flex items-center gap-1.5">
            {context.views.length ? (
              context.views.map((v) => (
                // Version previews are content (renders of the garment), not UI decoration.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={v.view}
                  src={v.url}
                  alt={t("context.viewAlt", { view: tv(v.view) })}
                  width={40}
                  height={40}
                  loading="lazy"
                  className="size-10 rounded-media bg-(color:--a-viewport) object-cover"
                />
              ))
            ) : (
              <span className="text-(length:--ui-fs-xs) text-ink-3">{t("context.views", { count: 0 })}</span>
            )}
          </div>
        </div>
      );
    case "project_plan":
      return (
        <ul className={cx("m-0 flex list-none flex-wrap gap-1 p-0", className)}>
          <Chip icon="brief" title={context.brief.house}>
            {t("context.brief", { title: context.brief.title })}
          </Chip>
          <Chip icon="approve">{t("stats.criteria", { n: context.criteria })}</Chip>
          <Chip icon="team">{t("stats.roles", { n: context.requiredRoles })}</Chip>
          <Chip icon="calendar">
            {context.daysToDeadline !== null ? t("context.deadline", { days: context.daysToDeadline }) : t("context.noDeadline")}
          </Chip>
          {context.revisionOf ? <Chip icon="history">{t("context.revisionOf")}</Chip> : null}
          {context.instructions ? <Chip icon="comment">{t("context.instructions", { text: context.instructions })}</Chip> : null}
        </ul>
      );
    case "talent_match":
      return (
        <ul className={cx("m-0 flex list-none flex-wrap gap-1 p-0", className)}>
          <Chip icon="brief" title={context.brief.house}>
            {t("context.brief", { title: context.brief.title })}
          </Chip>
          <Chip icon="team">{t("stats.candidates", { n: context.candidates })}</Chip>
          <Chip icon="evidence">{t("stats.evidence", { n: context.evidence })}</Chip>
        </ul>
      );
    case "change_note":
      return (
        <ul className={cx("m-0 flex list-none flex-wrap gap-1 p-0", className)}>
          <Chip icon="history">
            {context.baseVersion !== null ? t("context.baseVersion", { number: context.baseVersion }) : t("context.initial")}
          </Chip>
          <Chip icon="edit">{t("stats.changes", { n: context.changes })}</Chip>
        </ul>
      );
    case "brief_check":
      return (
        <ul className={cx("m-0 flex list-none flex-wrap gap-1 p-0", className)}>
          <Chip icon="brief" title={context.brief.house}>
            {t("context.brief", { title: context.brief.title })}
          </Chip>
          <Chip icon="version">{t("stats.versions", { n: context.versions })}</Chip>
          <Chip icon="approve">{t("stats.items", { n: context.items })}</Chip>
        </ul>
      );
    case "colour_story":
      return (
        <ul className={cx("m-0 flex list-none flex-wrap gap-1 p-0", className)}>
          <Chip icon="garment">{context.garment.name}</Chip>
          {context.brief ? (
            <Chip icon="brief" title={context.brief.house}>
              {t("context.brief", { title: context.brief.title })}
            </Chip>
          ) : null}
          <Chip icon="parts">{t("stats.parts", { n: context.parts })}</Chip>
          <Chip icon="fabric">{t("stats.fabrics", { n: context.fabrics })}</Chip>
          <Chip icon="color">{t("stats.colours", { n: context.colours })}</Chip>
        </ul>
      );
    case "garment_proposal":
      return (
        <ul className={cx("m-0 flex list-none flex-wrap gap-1 p-0", className)}>
          <Chip icon="comment" title={context.description}>
            {t("context.focus", { text: context.description })}
          </Chip>
          {context.brief ? (
            <Chip icon="brief" title={context.brief.house}>
              {t("context.brief", { title: context.brief.title })}
            </Chip>
          ) : null}
          <Chip icon="fabric">{t("stats.fabrics", { n: context.fabrics })}</Chip>
          {context.reference ? <Chip icon="image">{t("proposal.reference")}</Chip> : null}
        </ul>
      );
  }
}

/* ------------------------------------------------------------------ */
/* Dropped items (validation transparency)                             */
/* ------------------------------------------------------------------ */

export function DroppedItems({ dropped, title, className }: { dropped: { path: string; reason: string }[]; title?: ReactNode; className?: string }) {
  const t = useTranslations("ai.dropped");
  if (!dropped.length) return null;
  return (
    <Disclosure title={title ?? t("title", { count: dropped.length })} level={4} className={className}>
      <div className="flex flex-col gap-2 px-(--ui-panel-px) pt-1 pb-3">
        <p className="m-0 text-(length:--ui-fs-xs) text-ink-3">{t("hint")}</p>
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
          {dropped.map((d, i) => {
            const { code, ref } = parseDropReason(d.reason);
            return (
              <li key={`${d.path}-${i}`} className="flex flex-col">
                <span className="text-(length:--ui-fs-sm) text-ink-2">{t(`reasons.${code}`, { ref })}</span>
                <span className="font-mono text-(length:--ui-fs-xs) text-ink-3">{d.path}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </Disclosure>
  );
}

/* ------------------------------------------------------------------ */
/* Availability, errors, test double                                   */
/* ------------------------------------------------------------------ */

export function AiUnavailable({
  reason,
  retryAt,
  onCheck,
  checking,
  compact = false,
  className,
}: {
  reason: string | null;
  retryAt: string | null;
  onCheck?: () => void;
  checking?: boolean;
  compact?: boolean;
  className?: string;
}) {
  const t = useTranslations("ai.unavailable");
  const ta = useTranslations("ai.actions");
  const format = useFormatter();
  const known = reason && ["ai_disabled", "codex_missing", "auth_required", "usage_limited"].includes(reason) ? reason : "unknown";
  const until = retryAt ? format.dateTime(new Date(retryAt), { hour: "2-digit", minute: "2-digit" }) : null;
  if (compact) {
    return (
      <p className={cx("m-0 flex items-center gap-1.5 text-(length:--ui-fs-xs) text-ink-3", className)} role="status">
        <Icon name="offline" size={12} className="shrink-0" />
        <span>
          {t(`reasons.${known}`)}
          {until ? ` ${t("until", { time: until })}` : ""}
        </span>
      </p>
    );
  }
  return (
    <InlineAlert
      tone="warning"
      title={t("title")}
      className={className}
      action={
        onCheck ? (
          <Button size="xs" variant="quiet" onPress={onCheck} isPending={checking}>
            {ta("checkAgain")}
          </Button>
        ) : undefined
      }
    >
      {t(`reasons.${known}`)}
      {until ? ` ${t("until", { time: until })}` : ""}
    </InlineAlert>
  );
}

export function RunErrorLine({ code, retryAt, className }: { code: string; retryAt?: string | null; className?: string }) {
  const t = useTranslations("ai.errors");
  const tu = useTranslations("ai.unavailable");
  const format = useFormatter();
  const known = t.has(code) ? code : "unknown";
  const until = retryAt ? format.dateTime(new Date(retryAt), { hour: "2-digit", minute: "2-digit" }) : null;
  return (
    <p role="alert" className={cx("m-0 flex items-start gap-1.5 text-(length:--ui-fs-sm) text-danger", className)}>
      <Icon name="warning" size={16} className="mt-px shrink-0" />
      <span>
        {t(known)}
        {until ? ` ${tu("until", { time: until })}` : ""}
      </span>
    </p>
  );
}

export function TestDoubleBanner({ model, className }: { model: string; className?: string }) {
  const t = useTranslations("ai");
  if (model !== "test-double") return null;
  return (
    <InlineAlert tone="warning" className={className}>
      {t("testDouble")}
    </InlineAlert>
  );
}

/** "gpt-6.2-astra · medium effort · 38 s" — what actually ran, for transparency (effort from the dispatch step). */
export function RunMeta({ run, className }: { run: AiRunDTO; className?: string }) {
  const t = useTranslations("ai");
  const format = useFormatter();
  const dispatch = run.steps.find((s) => s.key === "dispatch");
  const effort = dispatch ? parseStepDetail(dispatch.detail).effort : undefined;
  const seconds =
    run.startedAt && run.finishedAt ? Math.max(0, Math.round((Date.parse(run.finishedAt) - Date.parse(run.startedAt)) / 1000)) : null;
  const when = run.finishedAt ?? run.createdAt;
  return (
    <p className={cx("m-0 flex flex-wrap items-center gap-x-1.5 font-mono text-(length:--ui-fs-xs) text-ink-3", className)}>
      <span>{format.dateTime(new Date(when), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
      <span aria-hidden>·</span>
      <span>{run.model}</span>
      {typeof effort === "string" ? (
        <>
          <span aria-hidden>·</span>
          <span>{t("stepNote.effort", { effort: t(`effort.${effort}`) })}</span>
        </>
      ) : null}
      {seconds !== null ? (
        <>
          <span aria-hidden>·</span>
          <span>{t("timeline.elapsed", { seconds })}</span>
        </>
      ) : null}
    </p>
  );
}

/** Queue position for a waiting run: "Waiting · 1 run ahead". */
export function QueueNote({ position, className }: { position: number | null; className?: string }) {
  const t = useTranslations("ai");
  if (position === null || position < 1) return null;
  return <p className={cx("m-0 text-(length:--ui-fs-xs) text-ink-3", className)}>{t("queue", { ahead: position - 1 })}</p>;
}

/* ------------------------------------------------------------------ */
/* Live run line (queued / running)                                    */
/* ------------------------------------------------------------------ */

/** One line while a run is really queued or running: the ember dot, the real active step, elapsed time, Cancel. */
export function LiveRunStatus({ run, label, onCancel, cancelling }: { run: AiRunDTO; label: string; onCancel: () => void; cancelling: boolean }) {
  const t = useTranslations("ai");
  const elapsed = useElapsed(run.startedAt, true);
  const active = run.steps.find((s) => s.status === "active");
  return (
    <div className="flex items-center gap-2 rounded-control bg-surface-2 px-3 py-2">
      {/* Ember = live state: shown only while the run is really queued or running. */}
      <span aria-hidden className="size-2 shrink-0 rounded-pill bg-accent motion-safe:animate-pulse" />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-(length:--ui-fs-sm) font-medium text-ink">{label}</span>
        <span className="truncate text-(length:--ui-fs-xs) text-ink-3">
          {/* Only the step is announced; the ticking seconds would make a screen reader talk every second. */}
          <span role="status">{active ? t(`steps.${active.key}.active`) : run.status === "queued" ? t("cd.liveQueued") : ""}</span>
          {elapsed !== null ? <span aria-hidden>{` · ${t("timeline.elapsed", { seconds: elapsed })}`}</span> : null}
        </span>
      </div>
      <Button size="xs" variant="quiet" onPress={onCancel} isPending={cancelling}>
        {cancelling ? t("actions.cancelling") : t("actions.cancel")}
      </Button>
    </div>
  );
}
