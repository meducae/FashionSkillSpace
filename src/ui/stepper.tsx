"use client";
/**
 * Stepper: where you are in a staged flow (the garment builder: Garment → Style → Save). OWNER: atelier-components.
 *
 *   <Stepper aria-label={t("steps.label")} steps={[{ id: "garment", label: "Garment" }, …]} current={stage}
 *     onStepChange={setStage} isStepReachable={() => true} />
 *
 * - A <nav> with an ordered list. Reachable steps are buttons; the current one carries aria-current="step".
 * - Default reachability: the steps before the current one (go back, never skip ahead). Pass `isStepReachable`
 *   to allow more.
 * - Container-aware, not viewport-aware: wide, it shows every label; narrow (< 28rem), numbers with only the current
 *   label, still ≥ 44 px targets.
 * - Completed steps show a check; the order is announced ("Step 2 of 3").
 */
import { useTranslations } from "next-intl";
import { Button as RACButton } from "react-aria-components";
import type { ReactNode } from "react";
import { cx } from "./cx";
import { focusRing } from "./focus";
import { Glyph } from "./glyphs";

export interface StepperStep {
  id: string;
  label: string;
}

export interface StepperProps {
  "aria-label": string;
  steps: StepperStep[];
  current: string;
  onStepChange?: (id: string) => void;
  isStepReachable?: (id: string, index: number) => boolean;
  /** Freeze navigation (e.g. while creating). */
  isDisabled?: boolean;
  className?: string;
}

export function Stepper({
  "aria-label": label,
  steps,
  current,
  onStepChange,
  isStepReachable,
  isDisabled = false,
  className,
}: StepperProps) {
  const t = useTranslations("ui.stepper");
  const currentIndex = Math.max(
    0,
    steps.findIndex((s) => s.id === current),
  );
  return (
    <nav aria-label={label} className={cx("@container min-w-0", className)}>
      <ol className="m-0 flex list-none items-center gap-1 p-0">
        {steps.map((step, i) => {
          const isCurrent = i === currentIndex;
          const isDone = i < currentIndex;
          const reachable =
            !isCurrent && !isDisabled && !!onStepChange && (isStepReachable ? isStepReachable(step.id, i) : i < currentIndex);
          const position = t("position", { current: i + 1, total: steps.length });
          const content: ReactNode = (
            <>
              <span
                aria-hidden
                className={cx(
                  "flex size-6 shrink-0 items-center justify-center rounded-pill text-(length:--ui-label-fs) font-semibold tabular-nums",
                  "transition-colors duration-(--a-dur-2) ease-atelier-out",
                  isCurrent
                    ? "bg-surface-inverse text-ink-inverse"
                    : isDone
                      ? "bg-(color:--ui-tone-3) text-ink"
                      : "bg-(color:--ui-tone-1) text-ink-3",
                )}
              >
                {isDone ? <Glyph name="check" className="size-3.5" /> : i + 1}
              </span>
              <span className="sr-only">{position}, </span>
              <span
                className={cx(
                  "truncate",
                  isCurrent ? "text-ink" : isDone ? "text-ink-2" : "text-ink-3",
                  // narrow containers: only the current step keeps its label visible
                  !isCurrent && "sr-only @md:not-sr-only",
                )}
              >
                {step.label}
              </span>
              {isDone ? <span className="sr-only"> ({t("done")})</span> : null}
            </>
          );
          const shape = cx(
            "flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-pill px-2.5 font-text text-(length:--ui-fs-md) font-medium",
            isCurrent && "bg-(color:--ui-tone-1) pr-3.5",
          );
          return (
            <li key={step.id} className={cx("flex min-w-0 items-center gap-1", isCurrent ? "shrink-0" : "shrink")}>
              {i > 0 ? (
                <span
                  aria-hidden
                  className={cx("h-0.5 w-3 shrink-0 rounded-pill @md:w-6", i <= currentIndex ? "bg-(color:--ui-tone-4)" : "bg-(color:--ui-tone-2)")}
                />
              ) : null}
              {reachable ? (
                <RACButton
                  onPress={() => onStepChange?.(step.id)}
                  className={cx(
                    shape,
                    "cursor-default transition-colors duration-(--a-dur-1) ease-atelier-out data-hovered:bg-(color:--ui-tone-1)",
                    focusRing,
                  )}
                >
                  {content}
                </RACButton>
              ) : (
                <span aria-current={isCurrent ? "step" : undefined} className={shape}>
                  {content}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
