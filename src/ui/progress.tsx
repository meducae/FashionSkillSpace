"use client";
/**
 * ProgressBar (a task moving toward completion) and Meter (a measured quantity within a range).
 * REAL VALUES ONLY: pass the actual fraction from the system (upload bytes, steps completed).
 * `isIndeterminate` is for work with a genuinely unknown total; prefer <Spinner> for those in compact places.
 */
import {
  Meter as RACMeter,
  ProgressBar as RACProgressBar,
  type MeterProps as RACMeterProps,
  type ProgressBarProps as RACProgressBarProps,
} from "react-aria-components";
import { cx } from "./cx";
import { Label } from "./field";

interface BarBase {
  label?: string;
  /** Show the formatted value next to the label (default true when labelled). */
  showValue?: boolean;
  className?: string;
}

function Header({ label, valueText, showValue }: { label?: string; valueText?: string; showValue: boolean }) {
  if (!label && !showValue) return null;
  return (
    <div className="flex items-baseline justify-between gap-3">
      {label ? <Label>{label}</Label> : <span />}
      {showValue && valueText ? (
        <span className="text-(length:--ui-label-fs) text-ink-2 tabular-nums">{valueText}</span>
      ) : null}
    </div>
  );
}

export interface ProgressBarProps extends Omit<RACProgressBarProps, "className" | "children">, BarBase {}

export function ProgressBar({ label, showValue = true, className, ...props }: ProgressBarProps) {
  return (
    <RACProgressBar {...props} aria-label={label ? undefined : props["aria-label"]} className={cx("flex flex-col gap-1.5 font-text", className)}>
      {({ percentage, valueText, isIndeterminate }) => (
        <>
          <Header label={label} valueText={isIndeterminate ? undefined : valueText} showValue={showValue} />
          <div className="relative h-1 w-full overflow-hidden rounded-pill bg-(color:--ui-tone-3)">
            {isIndeterminate ? (
              <div className="absolute inset-y-0 w-2/5 animate-[ui-indeterminate_1.4s_var(--a-ease-in-out)_infinite] rounded-pill bg-ink" />
            ) : (
              <div
                className="absolute inset-0 origin-left rounded-pill bg-ink transition-transform duration-(--a-dur-2) ease-atelier-out"
                style={{ transform: `scaleX(${(percentage ?? 0) / 100})` }}
              />
            )}
          </div>
        </>
      )}
    </RACProgressBar>
  );
}

export interface MeterProps extends Omit<RACMeterProps, "className" | "children">, BarBase {
  tone?: "ink" | "success" | "warning" | "danger";
}

const METER_FILL = { ink: "bg-ink", success: "bg-success", warning: "bg-warning", danger: "bg-danger" } as const;

export function Meter({ label, showValue = true, tone = "ink", className, ...props }: MeterProps) {
  return (
    <RACMeter {...props} aria-label={label ? undefined : props["aria-label"]} className={cx("flex flex-col gap-1.5 font-text", className)}>
      {({ percentage, valueText }) => (
        <>
          <Header label={label} valueText={valueText} showValue={showValue} />
          <div className="relative h-1.5 w-full overflow-hidden rounded-pill bg-(color:--ui-tone-3)">
            <div className={cx("absolute inset-y-0 left-0 rounded-pill", METER_FILL[tone])} style={{ width: `${percentage}%` }} />
          </div>
        </>
      )}
    </RACMeter>
  );
}
