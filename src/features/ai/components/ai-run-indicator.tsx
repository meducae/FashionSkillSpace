"use client";
/**
 * Small top-bar indicator for one AI run while it is queued or running (e.g. a Creative Director review started
 * by a collaborator, learned from the project's `ai.run.updated` events). Shows the real current step; renders
 * nothing once the run has ended. OWNER: atelier-ai.
 */
import { useTranslations } from "next-intl";
import { Button, Spinner, cx } from "@/ui";
import { useAiRun } from "../hooks";
import { isTerminal } from "../run-update";

export interface AiRunIndicatorProps {
  runId: string | null;
  /** Open the panel that shows this run. */
  onOpen?: () => void;
  className?: string;
}

export function AiRunIndicator({ runId, onOpen, className }: AiRunIndicatorProps) {
  const t = useTranslations("ai");
  const { detail } = useAiRun(runId);
  const run = detail?.run;
  if (!run || isTerminal(run.status)) return null;
  const step = [...run.steps].reverse().find((s) => s.status === "active");
  const label = t("indicator.label", {
    kind: t(`kinds.${run.kind}`),
    status: step ? t(`steps.${step.key}.active`) : t(`status.${run.status}`),
  });
  return (
    <Button
      size="xs"
      variant="quiet"
      onPress={onOpen}
      isDisabled={!onOpen}
      aria-label={onOpen ? `${label} — ${t("indicator.open")}` : label}
      className={cx("max-w-72", className)}
    >
      <span className="flex min-w-0 items-center gap-1.5">
        <Spinner size={12} className="shrink-0 text-ai" />
        <span className="truncate">{label}</span>
      </span>
    </Button>
  );
}
