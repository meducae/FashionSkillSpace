"use client";
/**
 * NumberField — RAC NumberField with LABEL SCRUBBING (drag horizontally on the label, like Figma/Blender).
 *   drag            1 step per 2px          Shift  ×10          Alt/Option  ×0.1 (slower)
 *   Esc while dragging restores the value it started from. A plain click on the label still focuses the input.
 * Keyboard (RAC): ↑/↓ step, PgUp/PgDn ×10, Home/End min/max, type + Enter/blur to commit.
 * onScrubStart / onScrubEnd let the workspace coalesce a live drag into one undo step.
 * Maths: src/ui/scrub.ts (unit-tested).
 */
import { useTranslations } from "next-intl";
import {
  Button,
  Group,
  Input,
  NumberField as RACNumberField,
  NumberFieldStateContext,
  type NumberFieldProps as RACNumberFieldProps,
  type ValidationResult,
} from "react-aria-components";
import { useCallback, useContext, useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { cx } from "./cx";
import { Description, FieldError, Label, fieldLayout, fieldShell, inputBare, inputText, type FieldSize, type LabelPosition } from "./field";
import { Glyph } from "./glyphs";
import { SCRUB_THRESHOLD_PX, scrubModeFromModifiers, scrubValue, type ScrubMode } from "./scrub";
import { useSurface } from "./surface";

export interface NumberFieldProps extends Omit<RACNumberFieldProps, "className" | "children"> {
  label?: ReactNode;
  description?: ReactNode;
  errorMessage?: string | ((validation: ValidationResult) => string);
  labelPosition?: LabelPosition;
  size?: FieldSize;
  placeholder?: string;
  /** Unit or suffix shown inside the box (e.g. "×", "cm"). Prefer formatOptions for %, currency, units. */
  unit?: ReactNode;
  /** Drag on the label to change the value (default true when there is a visible label). */
  scrub?: boolean;
  /** Pixels of travel per step while scrubbing (default 2). */
  pixelsPerStep?: number;
  onScrubStart?: () => void;
  onScrubEnd?: (value: number) => void;
  /** −/+ buttons. Default: shown on paper, hidden in the dense workspace (scrub + arrow keys instead). */
  showSteppers?: boolean;
  className?: string;
}

interface DragState {
  pointerId: number;
  anchorX: number;
  anchorValue: number;
  startValue: number;
  mode: ScrubMode;
  active: boolean;
  last: number;
}

function ScrubLabel({
  children,
  enabled,
  step,
  minValue,
  maxValue,
  pixelsPerStep,
  onScrubStart,
  onScrubEnd,
}: {
  children: ReactNode;
  enabled: boolean;
  step?: number;
  minValue?: number;
  maxValue?: number;
  pixelsPerStep?: number;
  onScrubStart?: () => void;
  onScrubEnd?: (value: number) => void;
}) {
  const t = useTranslations("ui.number");
  const state = useContext(NumberFieldStateContext);
  const drag = useRef<DragState | null>(null);
  const suppressClick = useRef(false);
  const labelRef = useRef<HTMLLabelElement>(null);

  // Esc cancels an active scrub. The listener exists only while a scrub is active (added on activation).
  const finishRef = useRef<(commit: boolean) => void>(() => {});
  const [onKey] = useState(() => (e: KeyboardEvent) => {
    if (e.key === "Escape" && drag.current?.active) {
      e.preventDefault();
      e.stopPropagation();
      finishRef.current(false);
    }
  });

  const finish = useCallback(
    (commit: boolean) => {
      const d = drag.current;
      drag.current = null;
      window.removeEventListener("keydown", onKey, true);
      delete document.documentElement.dataset.uiScrubbing;
      if (!d) return;
      try {
        labelRef.current?.releasePointerCapture(d.pointerId);
      } catch {
        // capture already released
      }
      if (!d.active) return;
      suppressClick.current = true;
      if (!commit && state) {
        state.setNumberValue(d.startValue);
        onScrubEnd?.(d.startValue);
      } else {
        onScrubEnd?.(d.last);
      }
    },
    [onKey, onScrubEnd, state],
  );

  useEffect(() => {
    finishRef.current = finish;
  }, [finish]);

  // Unmount mid-drag: drop the listener and the global scrubbing flag.
  useEffect(
    () => () => {
      window.removeEventListener("keydown", onKey, true);
      if (drag.current?.active) delete document.documentElement.dataset.uiScrubbing;
    },
    [onKey],
  );

  const onPointerDown = (e: PointerEvent<HTMLLabelElement>) => {
    if (!enabled || !state || e.button !== 0 || !e.isPrimary) return;
    e.preventDefault(); // no text selection; the click that follows still focuses the input
    const value = state.numberValue;
    drag.current = {
      pointerId: e.pointerId,
      anchorX: e.clientX,
      anchorValue: value,
      startValue: value,
      mode: scrubModeFromModifiers(e),
      active: false,
      last: value,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: PointerEvent<HTMLLabelElement>) => {
    const d = drag.current;
    if (!d || !state || e.pointerId !== d.pointerId) return;
    if (!d.active) {
      if (Math.abs(e.clientX - d.anchorX) < SCRUB_THRESHOLD_PX) return;
      d.active = true;
      d.anchorX = e.clientX;
      document.documentElement.dataset.uiScrubbing = "";
      window.addEventListener("keydown", onKey, true);
      onScrubStart?.();
    }
    const mode = scrubModeFromModifiers(e);
    if (mode !== d.mode) {
      // Re-anchor so changing the modifier mid-drag never jumps the value.
      d.mode = mode;
      d.anchorX = e.clientX;
      d.anchorValue = d.last;
    }
    const next = scrubValue(d.anchorValue, e.clientX - d.anchorX, { step, minValue, maxValue, pixelsPerStep, mode });
    if (!Object.is(next, d.last)) {
      d.last = next;
      state.setNumberValue(next);
    }
  };

  return (
    <Label
      ref={labelRef}
      title={enabled ? t("scrubHint") : undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={(e) => {
        if (drag.current && e.pointerId === drag.current.pointerId) finish(true);
      }}
      onPointerCancel={() => finish(false)}
      onLostPointerCapture={() => {
        if (drag.current) finish(true);
      }}
      onClick={(e) => {
        if (suppressClick.current) {
          e.preventDefault();
          suppressClick.current = false;
        }
      }}
      className={cx(
        "truncate",
        enabled && "cursor-ew-resize touch-none select-none hover:text-ink",
        "transition-colors duration-(--a-dur-1)",
      )}
    >
      {children}
    </Label>
  );
}

export function NumberField({
  label,
  description,
  errorMessage,
  labelPosition = "top",
  size = "md",
  placeholder,
  unit,
  scrub = true,
  pixelsPerStep,
  onScrubStart,
  onScrubEnd,
  showSteppers,
  className,
  ...props
}: NumberFieldProps) {
  const t = useTranslations("ui.number");
  const { density } = useSurface();
  const steppers = showSteppers ?? density === "editorial";
  const canScrub = scrub && !props.isDisabled && !props.isReadOnly;

  const stepButton = cx(
    "flex size-[calc(var(--ui-h-md)-14px)] shrink-0 cursor-default items-center justify-center rounded-pill text-ink-3",
    "transition-[background-color,color,scale] duration-(--a-dur-1) data-hovered:bg-(color:--ui-tone-2) data-hovered:text-ink",
    "data-pressed:scale-90 data-pressed:bg-(color:--ui-tone-3) data-disabled:opacity-40",
  );

  return (
    <RACNumberField {...props} className={fieldLayout(labelPosition, className)}>
      {label ? (
        <ScrubLabel
          enabled={canScrub}
          step={props.step ?? (props.formatOptions?.style === "percent" ? 0.01 : undefined)}
          minValue={props.minValue}
          maxValue={props.maxValue}
          pixelsPerStep={pixelsPerStep}
          onScrubStart={onScrubStart}
          onScrubEnd={onScrubEnd}
        >
          {label}
        </ScrubLabel>
      ) : labelPosition === "side" ? (
        <span aria-hidden />
      ) : null}
      <Group className={cx(fieldShell(size, "focus-within"), "flex items-center")}>
        <Input placeholder={placeholder} className={cx(inputText, inputBare, "flex-1 px-(--ui-px-sm) tabular-nums")} />
        {unit ? <span className="flex shrink-0 items-center pr-(--ui-px-sm) text-ink-3 select-none">{unit}</span> : null}
        {steppers ? (
          <>
            <Button slot="decrement" aria-label={t("decrement")} className={stepButton}>
              <Glyph name="minus" className="size-3" />
            </Button>
            <Button slot="increment" aria-label={t("increment")} className={cx(stepButton, "mr-1.5")}>
              <Glyph name="plus" className="size-3" />
            </Button>
          </>
        ) : null}
      </Group>
      {description ? <Description>{description}</Description> : null}
      <FieldError>{errorMessage}</FieldError>
    </RACNumberField>
  );
}
