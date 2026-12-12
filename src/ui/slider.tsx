"use client";
/**
 * Slider — single value, a hairline track with an ink fill and a needle thumb (precise, not a toy knob).
 * `valueField` adds an inline editable number (typed values go through the slider's own state, so min/max/step
 * are respected and onChange/onChangeEnd fire as for a drag).
 */
import {
  Input,
  NumberField as RACNumberField,
  Slider as RACSlider,
  SliderOutput,
  SliderStateContext,
  SliderThumb,
  SliderTrack,
  type SliderProps as RACSliderProps,
} from "react-aria-components";
import { useContext, type ReactNode } from "react";
import { cx } from "./cx";
import { Description, Label, fieldShell, inputText, type LabelPosition } from "./field";

export interface SliderProps extends Omit<RACSliderProps<number>, "className" | "children"> {
  label?: string;
  labelPosition?: LabelPosition;
  description?: ReactNode;
  /** Show an inline editable number instead of a read-only value. */
  valueField?: boolean;
  /** Hide the value entirely (e.g. when it is shown elsewhere). */
  hideValue?: boolean;
  className?: string;
}

function SliderValueField({
  label,
  formatOptions,
  onChangeEnd,
}: {
  label?: string;
  formatOptions?: Intl.NumberFormatOptions;
  onChangeEnd?: (value: number) => void;
}) {
  const state = useContext(SliderStateContext);
  if (!state) return null;
  return (
    <RACNumberField
      aria-label={label}
      value={state.values[0]}
      minValue={state.getThumbMinValue(0)}
      maxValue={state.getThumbMaxValue(0)}
      step={state.step}
      formatOptions={formatOptions}
      isDisabled={state.isDisabled}
      onChange={(v) => {
        if (Number.isNaN(v)) return;
        state.setThumbValue(0, v);
        onChangeEnd?.(v);
      }}
      className="w-14 shrink-0"
    >
      <Input className={cx(fieldShell("sm"), inputText, "px-1.5 text-right tabular-nums")} />
    </RACNumberField>
  );
}

function Track({ className }: { className?: string }) {
  return (
    <SliderTrack className={cx("relative h-(--ui-h-sm) min-w-16 cursor-default", className)}>
      {({ state }) => (
        <>
          <div className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 rounded-pill bg-line-strong" />
          <div
            className="absolute top-1/2 left-0 h-0.5 -translate-y-1/2 rounded-pill bg-ink"
            style={{ width: `${state.getThumbPercent(0) * 100}%` }}
          />
          <SliderThumb
            className={cx(
              "top-1/2 h-3.5 w-1 -translate-y-1/2 rounded-xs bg-ink",
              "before:absolute before:-inset-x-2 before:-inset-y-1.5 before:content-['']",
              "transition-[height] duration-(--a-dur-1) ease-atelier-out data-hovered:h-4 data-dragging:h-4",
              "data-focus-visible:outline-2 data-focus-visible:outline-solid data-focus-visible:outline-offset-2 data-focus-visible:outline-focus",
              "data-disabled:bg-ink-3",
            )}
          />
        </>
      )}
    </SliderTrack>
  );
}

export function Slider({
  label,
  labelPosition = "top",
  description,
  valueField = false,
  hideValue = false,
  className,
  ...props
}: SliderProps) {
  const value = hideValue ? null : valueField ? (
    <SliderValueField label={label ?? props["aria-label"]} formatOptions={props.formatOptions} onChangeEnd={props.onChangeEnd} />
  ) : (
    <SliderOutput className="shrink-0 text-(length:--ui-fs-sm) text-ink-2 tabular-nums" />
  );

  return (
    <RACSlider
      {...props}
      aria-label={label ? undefined : props["aria-label"]}
      className={cx(
        "group/field min-w-0 font-text data-disabled:opacity-50",
        labelPosition === "side"
          ? "grid grid-cols-[var(--ui-label-col,88px)_minmax(0,1fr)] items-center gap-x-3"
          : "flex flex-col gap-0.5",
        className,
      )}
    >
      {labelPosition === "side" ? (
        <>
          {label ? <Label className="truncate">{label}</Label> : <span />}
          <div className="flex min-w-0 items-center gap-2">
            <Track className="flex-1" />
            {value}
          </div>
        </>
      ) : (
        <>
          <div className="flex items-center justify-between gap-3">
            {label ? <Label>{label}</Label> : <span />}
            {value}
          </div>
          <Track className="-mt-1 w-full" />
        </>
      )}
      {description ? <Description>{description}</Description> : null}
    </RACSlider>
  );
}
