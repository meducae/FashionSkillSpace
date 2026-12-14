"use client";
/**
 * GarmentEditor — the anatomy editor in one piece: the interactive flat (Front · Back) above the selected region's
 * shape options, with undo/redo over the spec. "panel" (desktop) or "sheet" (inside a phone sheet: the flat stays
 * at the top, options scroll under it). The design builder composes GarmentFlat + GarmentOptions itself; the studio's
 * Edit design uses this.
 */
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { FloatingToolbar, IconButton } from "@/ui";
import { cx } from "@/ui/cx";
import type { GarmentRegion, GarmentSpec } from "@/contracts/garment";
import { GarmentFlat } from "./GarmentFlat";
import { GarmentOptions } from "./GarmentOptions";
import type { FlatView } from "./FlatCanvas";
import type { RegionLook } from "./FlatSvg";
import { frontFlat } from "./draw";
import type { SpecHistoryApi } from "./useSpecHistory";
import type { MeasurePath } from "./model";
import { Icon } from "@/icons";

export interface GarmentEditorProps {
  spec: GarmentSpec;
  /** The host's history (useSpecHistory), so the studio and the builder keep their own undo stacks. */
  history: SpecHistoryApi;
  region: GarmentRegion | null;
  onRegionChange?(region: GarmentRegion | null): void;
  view?: FlatView;
  onViewChange?(view: FlatView): void;
  layout?: "panel" | "sheet";
  look?: Partial<Record<GarmentRegion, RegionLook>>;
  isDisabled?: boolean;
  className?: string;
}

export function GarmentEditor({
  spec,
  history,
  region,
  onRegionChange,
  view: viewProp,
  onViewChange,
  layout = "panel",
  look,
  isDisabled = false,
  className,
}: GarmentEditorProps) {
  const t = useTranslations("garment");
  const [ownView, setOwnView] = useState<FlatView>("front");
  const view = viewProp ?? ownView;
  // The dimension line on the flat while a measure moves; it fades 600 ms after release (flats.md §8).
  const [measure, setMeasure] = useState<{ path: MeasurePath; fading: boolean } | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const onMeasure = (path: MeasurePath, phase: "drag" | "end") => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setMeasure({ path, fading: false });
    if (phase === "end") {
      timers.current.push(setTimeout(() => setMeasure((m) => (m ? { ...m, fading: true } : m)), 250));
      timers.current.push(setTimeout(() => setMeasure(null), 900));
    }
  };
  const setView = (v: string) => {
    const next = v === "back" ? "back" : "front";
    if (onViewChange) onViewChange(next);
    else setOwnView(next);
  };
  return (
    <div className={cx("flex min-h-0 flex-col gap-3", className)}>
      <GarmentFlat
        spec={spec}
        view={view}
        onViewChange={setView}
        region={region}
        onRegionChange={isDisabled ? undefined : (r) => onRegionChange?.(r)}
        look={look}
        measure={measure}
        className={cx("shrink-0 rounded-surface", layout === "sheet" ? "h-[38svh]" : "aspect-[4/5] max-h-[46vh]")}
        toolbar={
          !isDisabled && (history.canUndo || history.canRedo) ? (
            <FloatingToolbar aria-label={t("undo")}>
              <IconButton label={t("undo")} icon={<Icon name="undo" size={16} />} isDisabled={!history.canUndo} onPress={() => history.undo()} />
              <IconButton label={t("redo")} icon={<Icon name="redo" size={16} />} isDisabled={!history.canRedo} onPress={() => history.redo()} />
            </FloatingToolbar>
          ) : undefined
        }
      />
      <GarmentOptions
        spec={spec}
        onChange={history.commit}
        onPreview={history.preview}
        region={region}
        onRegionChange={onRegionChange}
        layout={layout}
        draw={frontFlat}
        look={look}
        isDisabled={isDisabled}
        onMeasure={onMeasure}
      />
    </div>
  );
}
