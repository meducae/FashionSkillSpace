"use client";
/**
 * GarmentOptions — the shape decisions for one zone of the garment (UX: tap a region, see only its options).
 * Choices are visual tiles (each thumbnail is the current design WITH that option), measures are cm sliders with
 * named stops, panels are switches. Unavailable options stay visible, disabled, with the reason in words
 * (garmentIssues). Everything here changes the shape — the flats and the generated 3D garment — and says so.
 *
 * Controlled: `spec` in, `onChange` (a finished change) and `onPreview` (a drag in progress) out. Hosts usually wire
 * them to useSpecHistory's commit / preview.
 */
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { MeasureSlider, OptionTiles, Switch, ToggleButton, ToggleButtonGroup } from "@/ui";
import { cx } from "@/ui/cx";
import type { GarmentRegion, GarmentSpec, PanelKey } from "@/contracts/garment";
import { regionsFor } from "@/contracts/garment";
import {
  applyChoice,
  applyMeasure,
  choiceProblem,
  regionsOfZone,
  withOption,
  zoneContent,
  zoneOf,
  zonesFor,
  type ChoicePath,
  type Measure,
  type MeasurePath,
  type Zone,
} from "./model";
import { MEASURE_KEY, useSpecText } from "./text";
import { FlatSvg, type FlatDrawing, type RegionLook } from "./FlatSvg";
import { groupThumbs } from "./thumbs";

export interface GarmentOptionsProps {
  spec: GarmentSpec;
  /** A finished change (a tile, a switch, a slider released, a stop pressed). */
  onChange(spec: GarmentSpec): void;
  /** A slider being dragged; defaults to onChange. */
  onPreview?(spec: GarmentSpec): void;
  /** The selected region (from the flat or the 3D garment); its zone's options show. null = the body. */
  region: GarmentRegion | null;
  /** Choosing a section from the list selects its first region (when it has one on this garment). */
  onRegionChange?(region: GarmentRegion | null): void;
  /** "panel": sections as a segmented list above the options (desktop). "sheet": a sideways row (phones). */
  layout?: "panel" | "sheet";
  /** drawFlat (front view): each option tile is drawn as the design WITH that option, one crop per group. */
  draw?(spec: GarmentSpec): FlatDrawing;
  /** Region average colours for the tiles' solid region (the piece's look). */
  look?: Partial<Record<GarmentRegion, RegionLook>>;
  /** Read-only (a role that cannot change the design, or an earlier version on stage): shown, not changeable. */
  isDisabled?: boolean;
  /** A measure is being dragged ("drag") or was let go ("end"): the flat shows its dimension line meanwhile. */
  onMeasure?(path: MeasurePath, phase: "drag" | "end"): void;
  className?: string;
}

const CHOICE_LABEL: Record<ChoicePath, { ns: "zones" | "regions" | "workspace"; key: string }> = {
  neckline: { ns: "zones", key: "neckline" },
  closure: { ns: "zones", key: "closure" },
  hem: { ns: "zones", key: "hem" },
  "sleeve.cuff": { ns: "regions", key: "cuffs" },
  "pockets.chest": { ns: "workspace", key: "changes.chestPocket" },
  "pockets.hip": { ns: "workspace", key: "changes.hipPocket" },
};

/**
 * The zone shown: the region's; else a section picked from the list that has no region on this garment (a crew
 * neckline has no collar to tap); else the body. Falls back to the first section the type offers.
 */
export function zoneFor(region: GarmentRegion | null, spec: GarmentSpec, picked: Zone | null = null): Zone {
  const zones = zonesFor(spec);
  const zone = region ? zoneOf(region) : (picked ?? "body");
  return zones.includes(zone) ? zone : (zones[0] ?? "body");
}

export function GarmentOptions({
  spec,
  onChange,
  onPreview = onChange,
  region,
  onRegionChange,
  layout = "panel",
  draw,
  look,
  isDisabled = false,
  onMeasure,
  className,
}: GarmentOptionsProps) {
  const t = useTranslations("garment");
  const tw = useTranslations("workspace");
  const text = useSpecText();
  const zones = zonesFor(spec);
  // A section picked from the list. It shows until a region is selected elsewhere (the flat, the 3D garment): a crew
  // neckline has no collar to select, and a section's region may not be on this base yet.
  const [picked, setPicked] = useState<Zone | null>(null);
  const [seenRegion, setSeenRegion] = useState(region);
  if (region !== seenRegion) {
    setSeenRegion(region);
    if (region) setPicked(null);
  }
  const zone = picked && zonesFor(spec).includes(picked) ? picked : zoneFor(region, spec);
  const content = zoneContent(zone, spec);
  // One crop per option group (flats.md §6): computed once per spec and section.
  const thumbs = useMemo(() => {
    if (!draw) return {};
    return Object.fromEntries(
      zoneContent(zone, spec).choices.map((c) => [c.path, groupThumbs(c.path, c.values.map((v) => withOption(spec, c.path, v)), draw)]),
    ) as Partial<Record<ChoicePath, ReturnType<typeof groupThumbs>>>;
  }, [draw, spec, zone]);

  const choiceLabel = (path: ChoicePath) => {
    const l = CHOICE_LABEL[path];
    return l.ns === "workspace" ? tw(l.key as never) : t(`${l.ns}.${l.key}` as never);
  };

  const measureSlider = (m: Measure) => {
    const key = MEASURE_KEY[m.path];
    const value = m.path.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], spec) as number;
    return (
      <MeasureSlider
        key={m.path}
        label={t(`measures.${key}` as never)}
        // Phones: the label and the named stops say what the measure is; the hint line would cost a row per slider.
        description={layout === "sheet" ? undefined : t(`measureHints.${key}` as never)}
        minValue={m.min}
        maxValue={m.max}
        step={m.step}
        value={value}
        formatOptions={{ style: "unit", unit: "centimeter", maximumFractionDigits: 1 }}
        stops={m.stops.map((s) => ({ value: s.value, label: t(`stops.${key}.${s.key}` as never) }))}
        isDisabled={isDisabled}
        onChange={(v) => {
          onMeasure?.(m.path, "drag");
          onPreview(applyMeasure(spec, m.path, v));
        }}
        onChangeEnd={(v) => {
          onMeasure?.(m.path, "end");
          onChange(applyMeasure(spec, m.path, v));
        }}
      />
    );
  };

  const choiceTiles = (path: ChoicePath, values: readonly string[]) => {
    const current = path.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], spec) as string;
    return (
      <OptionTiles
        key={path}
        label={choiceLabel(path)}
        layout={layout === "sheet" ? "rail" : "grid"}
        size="sm"
        isDisabled={isDisabled}
        selectedKey={current}
        onSelectionChange={(id) => {
          if (id !== current && !choiceProblem(spec, path, id)) onChange(applyChoice(spec, path, id));
        }}
        items={values.map((value, i) => {
          const problem = choiceProblem(spec, path, value);
          const group = thumbs[path];
          const thumb = group?.thumbs[i];
          return {
            id: value,
            label: text.option(path, value),
            thumbnail: thumb ? <FlatSvg variant="mini" drawing={thumb.drawing} focus={thumb.focus} focusBox={group.crop} marks={thumb.marks} look={look} /> : null,
            isDisabled: !!problem,
            disabledReason: problem ? t(`issues.${problem}` as never) : undefined,
          };
        })}
      />
    );
  };

  const panelSwitch = (key: PanelKey) => {
    const on = spec.panels[key];
    const problem = choiceProblem(spec, `panels.${key}`, !on);
    return (
      <div key={key} className="flex flex-col gap-1">
        <Switch isSelected={on} isDisabled={isDisabled || !!problem} onChange={(v: boolean) => onChange(applyChoice(spec, `panels.${key}`, v))}>
          {t(`panels.${key}` as never)}
        </Switch>
        {problem && <p className="text-ui-xs text-ink-3">{t(`issues.${problem}` as never)}</p>}
      </div>
    );
  };

  const selectZone = (z: Zone) => {
    setPicked(z);
    // Select the section's first region on this garment (the flat and the 3D garment highlight it), if it has one.
    onRegionChange?.(regionsOfZone(z, regionsFor(spec))[0] ?? null);
  };

  return (
    <div className={cx("flex flex-col", layout === "sheet" ? "gap-3" : "gap-4", className)}>
      <div className={cx(layout === "sheet" && "-mx-(--options-bleed,1.25rem) overflow-x-auto overscroll-x-contain px-(--options-bleed,1.25rem) [scrollbar-width:none]")}>
        <ToggleButtonGroup
          aria-label={tw("tabs.parts")}
          selectionMode="single"
          disallowEmptySelection
          selectedKeys={[zone]}
          onSelectionChange={(keys) => {
            const z = [...keys][0] as Zone | undefined;
            if (z) selectZone(z);
          }}
          className={cx(layout === "sheet" ? "w-max" : "flex-wrap")}
        >
          {zones.map((z) => (
            <ToggleButton key={z} id={z} size="sm">
              {t(`zones.${z}` as never)}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      </div>

      <p className="text-ui-xs text-ink-3">{t("effects.shape")}</p>

      {content.measures.map(measureSlider)}
      {content.choices.map((c) => choiceTiles(c.path, c.values))}
      {content.panels.length > 0 && <div className="flex flex-col gap-3">{content.panels.map(panelSwitch)}</div>}
    </div>
  );
}

