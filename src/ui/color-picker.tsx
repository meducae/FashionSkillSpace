"use client";
/**
 * ColorPicker (inline) and ColorSwatchButton (a field that opens the picker in a popover).
 * Value in/out: lowercase "#rrggbb" — the canonical DesignState colour (src/contracts/design-state.ts).
 *   area      saturation × brightness (HSB)
 *   hue       ColorSlider
 *   hex       ColorField (type or paste)
 *   palette   optional swatch row (a brand's palette, a fabric's colourways)
 *   eyedropper  only where the browser has the EyeDropper API (Chromium); otherwise not rendered
 * While editing, the picker keeps an HSB colour internally so hue survives greys and black.
 */
import { useTranslations } from "next-intl";
import {
  Button,
  ColorArea,
  ColorField,
  ColorPicker as RACColorPicker,
  ColorPickerStateContext,
  ColorSlider,
  ColorSwatch,
  ColorSwatchPicker,
  ColorSwatchPickerItem,
  ColorThumb,
  Dialog,
  DialogTrigger,
  Input,
  SliderTrack,
  parseColor,
  type Color,
} from "react-aria-components";
import { useContext, useId, useState, useSyncExternalStore, type ReactNode } from "react";
import { cx } from "./cx";
import { fieldLayout, fieldShell, inputText, type FieldSize, type LabelPosition } from "./field";
import { Glyph } from "./glyphs";
import { IconButton } from "./icon-button";
import { Popover } from "./popover";
import { swatchRing } from "./swatch";

export type PaletteEntry = string | { color: string; name: string };

const HEX_RE = /^#[0-9a-f]{6}$/i;

export function toHex(color: Color): string {
  return color.toString("hex").toLowerCase();
}

function safeParse(value: string | undefined, fallback = "#000000"): Color {
  try {
    return parseColor(value && HEX_RE.test(value) ? value : fallback).toFormat("hsb");
  } catch {
    return parseColor(fallback).toFormat("hsb");
  }
}

const subscribeNoop = () => () => {};
function useEyeDropperSupported() {
  return useSyncExternalStore(
    subscribeNoop,
    () => typeof window !== "undefined" && "EyeDropper" in window,
    () => false,
  );
}

interface EyeDropperResult {
  sRGBHex: string;
}
type EyeDropperCtor = new () => { open: () => Promise<EyeDropperResult> };

function EyeDropperButton({ onPicked }: { onPicked: (c: Color) => void }) {
  const t = useTranslations("ui.color");
  const state = useContext(ColorPickerStateContext);
  const supported = useEyeDropperSupported();
  if (!supported || !state) return null;
  return (
    <IconButton
      label={t("eyedropper")}
      icon={<Glyph name="eyedropper" />}
      variant="secondary"
      size="sm"
      onPress={async () => {
        const Ctor = (window as unknown as { EyeDropper?: EyeDropperCtor }).EyeDropper;
        if (!Ctor) return;
        try {
          const result = await new Ctor().open();
          const picked = parseColor(result.sRGBHex).toFormat("hsb");
          state.setColor(picked);
          onPicked(picked);
        } catch {
          // The user dismissed the eyedropper (Esc) — nothing to do.
        }
      }}
    />
  );
}

const thumb =
  "size-3.5 rounded-pill border-2 border-ink-inverse ring-1 ring-ink/60 data-dragging:size-4 data-focus-visible:size-4 " +
  "data-focus-visible:outline-2 data-focus-visible:outline-solid data-focus-visible:outline-offset-2 data-focus-visible:outline-focus transition-[width,height] duration-(--a-dur-1)";

export interface ColorPickerProps {
  value?: string;
  defaultValue?: string;
  onChange?: (hex: string) => void;
  /** Fired when a drag ends or a value is committed (use for undo steps / persistence). */
  onChangeEnd?: (hex: string) => void;
  palette?: PaletteEntry[];
  className?: string;
}

export function ColorPicker({ value, defaultValue, onChange, onChangeEnd, palette, className }: ColorPickerProps) {
  const t = useTranslations("ui.color");
  // The internal HSB colour plus the canonical hex it stands for. Comparing the parent's value with that stored hex
  // (never with a colour-space round trip) keeps the sync loop-free.
  const [current, setCurrent] = useState(() => {
    const initial = safeParse(value ?? defaultValue);
    return { color: initial, hex: toHex(initial) };
  });
  // Controlled: whenever the parent's value differs from what the picker holds (an external change, or the parent
  // rejected/clamped an edit), follow the parent. While they agree, the HSB colour is kept, so the hue survives
  // greys and black during a drag.
  if (value !== undefined && HEX_RE.test(value) && value.toLowerCase() !== current.hex) {
    setCurrent({ color: safeParse(value), hex: value.toLowerCase() });
  }
  const color = current.color;

  const change = (c: Color) => {
    const next = c.toFormat("hsb");
    const hex = toHex(next);
    setCurrent({ color: next, hex });
    onChange?.(hex);
  };
  const end = (c: Color) => onChangeEnd?.(toHex(c));

  return (
    <RACColorPicker value={color} onChange={change}>
      <div className={cx("flex w-56 flex-col gap-2.5 font-text", className)}>
        <ColorArea
          aria-label={t("area")}
          colorSpace="hsb"
          xChannel="saturation"
          yChannel="brightness"
          onChangeEnd={end}
          className="aspect-[4/3] w-full shrink-0 rounded-(--ui-r-media)"
        >
          <ColorThumb className={thumb} />
        </ColorArea>
        <ColorSlider aria-label={t("hue")} colorSpace="hsb" channel="hue" onChangeEnd={end}>
          <SliderTrack className="h-3.5 w-full rounded-pill">
            <ColorThumb className={cx(thumb, "top-1/2")} />
          </SliderTrack>
        </ColorSlider>
        <div className="flex items-center gap-1.5">
          <EyeDropperButton onPicked={end} />
          <ColorField aria-label={t("hex")} onChange={(c) => c && end(c)} className="min-w-0 flex-1">
            <Input className={cx(fieldShell("sm"), inputText, "px-(--ui-px-sm) font-mono tracking-wide uppercase")} />
          </ColorField>
        </div>
        {palette && palette.length > 0 ? (
          <ColorSwatchPicker
            aria-label={t("palette")}
            layout="grid"
            onChange={(c) => end(c)}
            className="flex flex-wrap gap-2 pt-1"
          >
            {palette.map((entry) => {
              const hex = typeof entry === "string" ? entry : entry.color;
              const name = typeof entry === "string" ? undefined : entry.name;
              return (
                <ColorSwatchPickerItem
                  key={hex}
                  color={hex}
                  className={cx(
                    "group/swatch relative size-6 cursor-default rounded-pill outline-hidden pointer-coarse:size-9",
                    "data-focus-visible:outline-2 data-focus-visible:outline-solid data-focus-visible:outline-offset-2 data-focus-visible:outline-focus",
                  )}
                >
                  <ColorSwatch
                    colorName={name}
                    className="size-full rounded-pill ring-1 ring-ink/12 ring-inset transition-[scale] duration-(--a-dur-1) group-data-hovered/swatch:scale-110 group-data-selected/swatch:shadow-[0_0_0_2px_var(--ui-overlay-bg),0_0_0_3.5px_var(--a-ink)]"
                  />
                </ColorSwatchPickerItem>
              );
            })}
          </ColorSwatchPicker>
        ) : null}
      </div>
    </RACColorPicker>
  );
}

export interface ColorSwatchButtonProps extends ColorPickerProps {
  label?: ReactNode;
  /** Accessible name when there is no visible label. */
  "aria-label"?: string;
  labelPosition?: LabelPosition;
  size?: FieldSize;
  isDisabled?: boolean;
}

/** A field showing the current colour + hex; opens the ColorPicker in a popover. */
export function ColorSwatchButton({
  label,
  labelPosition = "top",
  size = "md",
  isDisabled,
  className,
  value,
  defaultValue,
  onChange,
  ...pickerProps
}: ColorSwatchButtonProps) {
  const t = useTranslations("ui.color");
  const labelId = useId();
  const valueId = useId();
  const [uncontrolled, setUncontrolled] = useState(defaultValue ?? "#000000");
  const raw = value ?? uncontrolled;
  // Never let a malformed value (e.g. "#fff", "") reach ColorSwatch/parseColor, which would throw.
  const current = HEX_RE.test(raw) ? raw.toLowerCase() : "#000000";

  return (
    <div className={fieldLayout(labelPosition, className)}>
      {label ? (
        <span id={labelId} className="min-w-0 truncate font-text text-(length:--ui-label-fs) leading-tight font-medium text-ink-2">
          {label}
        </span>
      ) : null}
      <DialogTrigger>
        <Button
          isDisabled={isDisabled}
          aria-label={label ? undefined : (pickerProps["aria-label"] ?? t("edit"))}
          aria-labelledby={label ? `${labelId} ${valueId}` : undefined}
          className={cx(
            fieldShell(size),
            "flex cursor-default items-center gap-2 pr-(--ui-px-sm) pl-1.5 text-left",
            "data-focus-visible:border-focus data-focus-visible:ring-1 data-focus-visible:ring-focus data-focus-visible:outline-hidden",
          )}
        >
          <ColorSwatch color={current} className={cx("size-[calc(var(--ui-h-sm)-10px)] shrink-0 rounded-pill", swatchRing)} />
          <span id={valueId} className="min-w-0 flex-1 truncate font-mono tracking-wide text-ink uppercase tabular-nums">
            {current}
          </span>
        </Button>
        <Popover placement="bottom start" className="p-3">
          <Dialog aria-label={typeof label === "string" ? label : t("edit")} className="outline-hidden">
            <ColorPicker
              {...pickerProps}
              value={current}
              onChange={(hex) => {
                if (value === undefined) setUncontrolled(hex);
                onChange?.(hex);
              }}
            />
          </Dialog>
        </Popover>
      </DialogTrigger>
    </div>
  );
}
