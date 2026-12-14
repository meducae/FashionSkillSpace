"use client";
/**
 * MeasureSlider: one garment measurement (cm) with named stops. OWNER: atelier-components. FDS, D-023.
 *
 *   <MeasureSlider label="Body length" minValue={42} maxValue={85} step={0.5} value={length}
 *     onChange={setLength} onChangeEnd={pushHistory}
 *     stops={[{ value: 45, label: "Cropped" }, { value: 68, label: "Hip" }, { value: 80, label: "Thigh" }]} />
 *
 * - RAC Slider: arrows step, Page Up/Down jump, Home/End; onChange while dragging, onChangeEnd on release (and after
 *   every keyboard step or stop press), so undo history can be pushed on end only.
 * - The value reads "72 cm" (Intl unit formatting in the UI locale; override with `formatOptions`). On a stop, the
 *   thumb announces "Hip · 68 cm".
 * - Stops: ticks on the track and their names under it; a name is a button that snaps the value there. Names that
 *   would touch are staggered onto a second row under their own ticks (e.g. flare's −6 and 0); only when two rows
 *   aren't enough (long ru/uz names, narrow panels) do they wrap into a row of chips with their values.
 * - Touch: the thumb's hit area is 44 px and so is each stop's.
 * - `isDisabled` + `disabledReason`: the reason is shown and is the thumb's description.
 */
import { useTranslations } from "next-intl";
import {
  Button as RACButton,
  Slider as RACSlider,
  SliderOutput,
  SliderStateContext,
  SliderThumb,
  SliderTrack,
} from "react-aria-components";
import { useContext, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { cx } from "./cx";
import { Label } from "./field";
import { nativeFocusRing } from "./focus";
import { layoutStops, type StopLayout } from "./measure-math";

export interface MeasureStop {
  value: number;
  label: string;
}

export interface MeasureSliderProps {
  label: string;
  value?: number;
  defaultValue?: number;
  onChange?: (value: number) => void;
  onChangeEnd?: (value: number) => void;
  minValue: number;
  maxValue: number;
  /** Default 1. */
  step?: number;
  /** Default: centimetres, short ("72 cm" · "72 см" · "72 sm"), one decimal when the step is fractional. */
  formatOptions?: Intl.NumberFormatOptions;
  stops?: MeasureStop[];
  description?: ReactNode;
  isDisabled?: boolean;
  /** Why it can't be changed here; shown under the slider when disabled. */
  disabledReason?: string;
  className?: string;
}

const pct = (v: number, min: number, max: number) => (max > min ? Math.min(1, Math.max(0, (v - min) / (max - min))) : 0);
const near = (a: number, b: number) => Math.abs(a - b) < 1e-6;

/**
 * Stop names under their ticks. Neighbours that would touch are staggered onto a second row (still under their own
 * ticks); only when two rows aren't enough do the names wrap into a chip row with their values.
 */
function Stops({ stops, label, onChangeEnd }: { stops: MeasureStop[]; label: string; onChangeEnd?: (v: number) => void }) {
  const t = useTranslations("ui.measure");
  const state = useContext(SliderStateContext);
  const rowRef = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<{ placed: StopLayout | null; crowded: boolean } | null>(null);
  const min = state?.getThumbMinValue(0) ?? 0;
  const max = state?.getThumbMaxValue(0) ?? 1;
  const value = state?.values[0];
  const sorted = useMemo(() => [...stops].sort((a, b) => a.value - b.value), [stops]);
  const widths = useRef<number[]>([]);

  // Measure the names once laid out under their ticks; fall back to chips if any two would touch.
  useLayoutEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const place = () => {
      const W = row.clientWidth;
      const buttons = Array.from(row.querySelectorAll<HTMLElement>("[data-stop]"));
      if (!layout?.crowded && buttons.length === sorted.length) widths.current = buttons.map((b) => b.offsetWidth);
      const ws = widths.current;
      if (ws.length !== sorted.length || W === 0) return;
      const placed = layoutStops(
        sorted.map((s) => pct(s.value, min, max) * W),
        ws,
        W,
      );
      const crowded = placed === null;
      setLayout((prev) =>
        prev &&
        prev.crowded === crowded &&
        (crowded ||
          (prev.placed !== null &&
            placed !== null &&
            prev.placed.rowCount === placed.rowCount &&
            prev.placed.rows.every((r, i) => r === placed.rows[i]) &&
            prev.placed.lefts.every((l, i) => Math.abs(l - placed.lefts[i]) < 0.5)))
          ? prev
          : { placed, crowded },
      );
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(row);
    return () => ro.disconnect();
  }, [sorted, min, max, layout?.crowded]);

  if (!state) return null;
  const press = (v: number) => {
    const next = Math.min(max, Math.max(min, v));
    state.setThumbValue(0, next);
    onChangeEnd?.(next);
  };
  const crowded = layout?.crowded ?? false;
  const placed = layout?.placed ?? null;
  return (
    <div
      ref={rowRef}
      role="group"
      aria-label={`${label}: ${t("presets")}`}
      style={!crowded ? { height: `calc(var(--ui-stop-row) * ${placed?.rowCount ?? 1})` } : undefined}
      className={cx(
        "relative -mt-1 min-w-0 [--ui-stop-row:2rem] pointer-coarse:[--ui-stop-row:2.75rem]",
        crowded && "flex flex-wrap gap-1.5",
      )}
    >
      {sorted.map((s, i) => {
        const active = value != null && near(value, s.value);
        return (
          <RACButton
            key={`${s.value}-${s.label}`}
            data-stop=""
            isDisabled={state.isDisabled}
            onPress={() => press(s.value)}
            style={
              crowded
                ? undefined
                : placed
                  ? { left: placed.lefts[i], top: `calc(var(--ui-stop-row) * ${placed.rows[i]})` }
                  : { left: `${pct(s.value, min, max) * 100}%`, translate: "-50% 0" }
            }
            className={cx(
              "flex h-8 cursor-default items-center gap-1 rounded-pill px-2 font-text text-(length:--ui-label-fs) whitespace-nowrap",
              "transition-colors duration-(--a-dur-1) ease-atelier-out pointer-coarse:h-11 data-disabled:opacity-40",
              crowded ? "bg-(color:--ui-tone-1) data-hovered:bg-(color:--ui-tone-2)" : "absolute top-0 data-hovered:bg-(color:--ui-tone-1)",
              active ? "font-medium text-ink" : "text-ink-3 data-hovered:text-ink-2",
              nativeFocusRing,
              "data-focus-visible:outline-2 data-focus-visible:outline-solid data-focus-visible:outline-focus data-focus-visible:outline-offset-2",
            )}
          >
            {s.label}
            {crowded ? <span className="font-mono tabular-nums text-ink-3">{s.value}</span> : null}
          </RACButton>
        );
      })}
    </div>
  );
}

function Track({ stops, describedBy }: { stops: MeasureStop[]; describedBy?: string }) {
  const state = useContext(SliderStateContext);
  const inputRef = useRef<HTMLInputElement>(null);
  // On a stop the thumb reads "Hip · 68 cm" (RAC sets aria-valuetext from the number alone, every render).
  useLayoutEffect(() => {
    const input = inputRef.current;
    if (!input || !state) return;
    const v = state.values[0];
    const stop = stops.find((s) => near(s.value, v));
    const formatted = state.getThumbValueLabel(0);
    input.setAttribute("aria-valuetext", stop ? `${stop.label} · ${formatted}` : formatted);
  });
  if (!state) return null;
  const min = state.getThumbMinValue(0);
  const max = state.getThumbMaxValue(0);
  const fill = state.getThumbPercent(0);
  return (
    <SliderTrack className="relative h-8 min-w-24 cursor-default pointer-coarse:h-11">
      <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-pill bg-surface-2" />
      <div
        className="absolute top-1/2 left-0 h-1.5 -translate-y-1/2 rounded-pill bg-surface-inverse"
        style={{ width: `${fill * 100}%` }}
      />
      {stops.map((s) => {
        const p = pct(s.value, min, max);
        return (
          <span
            key={`${s.value}-${s.label}`}
            aria-hidden
            className={cx(
              "absolute top-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-pill",
              p <= fill ? "bg-ink-inverse/60" : "bg-(color:--ui-tone-4)",
            )}
            style={{ left: `${p * 100}%` }}
          />
        );
      })}
      <SliderThumb
        inputRef={inputRef}
        aria-describedby={describedBy}
        className="group/thumb top-1/2 flex size-7 items-center justify-center rounded-pill pointer-coarse:size-11"
      >
        <span
          className={cx(
            "block size-5 rounded-pill bg-(color:--ui-knob) shadow-[var(--ui-shadow-float)] ring-1 ring-[color:var(--ui-tone-3)] pointer-coarse:size-6",
            "transition-[scale] duration-(--a-dur-1) ease-atelier-out group-data-hovered/thumb:scale-110 group-data-dragging/thumb:scale-115",
            "group-data-focus-visible/thumb:outline-2 group-data-focus-visible/thumb:outline-solid group-data-focus-visible/thumb:outline-offset-2 group-data-focus-visible/thumb:outline-focus",
            "group-data-disabled/thumb:bg-(color:--ui-tone-4) group-data-disabled/thumb:shadow-none",
          )}
        />
      </SliderThumb>
    </SliderTrack>
  );
}

export function MeasureSlider({
  label,
  value,
  defaultValue,
  onChange,
  onChangeEnd,
  minValue,
  maxValue,
  step = 1,
  formatOptions,
  stops = [],
  description,
  isDisabled = false,
  disabledReason,
  className,
}: MeasureSliderProps) {
  const noteId = useId();
  const format = formatOptions ?? {
    style: "unit" as const,
    unit: "centimeter",
    unitDisplay: "short" as const,
    maximumFractionDigits: Number.isInteger(step) ? 0 : 1,
  };
  const note = isDisabled && disabledReason ? disabledReason : description;
  return (
    <RACSlider
      value={value}
      defaultValue={defaultValue}
      onChange={(v) => onChange?.(v as number)}
      onChangeEnd={(v) => onChangeEnd?.(v as number)}
      minValue={minValue}
      maxValue={maxValue}
      step={step}
      formatOptions={format}
      isDisabled={isDisabled}
      className={cx("flex w-full min-w-0 flex-col gap-1 font-text", className)}
    >
      <div className="flex items-baseline justify-between gap-3">
        <Label>{label}</Label>
        <SliderOutput className="font-mono text-(length:--ui-fs-md) text-ink tabular-nums data-disabled:text-ink-3" />
      </div>
      <Track stops={stops} describedBy={note ? noteId : undefined} />
      {stops.length ? <Stops stops={stops} label={label} onChangeEnd={onChangeEnd} /> : null}
      {note ? (
        <p id={noteId} className="m-0 text-(length:--ui-help-fs) leading-snug text-ink-3">
          {note}
        </p>
      ) : null}
    </RACSlider>
  );
}
