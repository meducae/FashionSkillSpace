"use client";
/**
 * GarmentFlat — the interactive flat of a spec (drawFlat) on its stage: select a region by clicking or tapping it, or
 * from the keyboard; Front · Back in a floating switch (the builder adds 3D). The same `region` drives the options and
 * the 3D garment, so the flat, the options and the 3D view always point at the same part.
 */
import { useMemo, type ReactNode } from "react";
import type { GarmentRegion, GarmentSpec } from "@/contracts/garment";
import { FlatCanvas, type FlatView } from "./FlatCanvas";
import type { RegionLook } from "./FlatSvg";
import { flatOf } from "./draw";
import { MeasureOverlay } from "./MeasureOverlay";
import type { MeasurePath } from "./model";

export interface GarmentFlatProps {
  spec: GarmentSpec;
  view: FlatView;
  onViewChange?(view: string): void;
  /** Views offered in the switch; default Front · Back. */
  views?: { id: string; label: string }[];
  region: GarmentRegion | null;
  onRegionChange?(region: GarmentRegion): void;
  look?: Partial<Record<GarmentRegion, RegionLook>>;
  toolbar?: ReactNode;
  /** The measure being adjusted: its dimension line on the flat (fading after release). */
  measure?: { path: MeasurePath; fading: boolean } | null;
  className?: string;
}

export function GarmentFlat({ spec, view, onViewChange, views, region, onRegionChange, look, toolbar, measure, className }: GarmentFlatProps) {
  const drawing = useMemo(() => flatOf(spec, view), [spec, view]);
  return (
    <FlatCanvas
      drawing={drawing}
      view={view}
      views={views}
      onViewChange={onViewChange}
      region={region}
      onRegionChange={onRegionChange}
      look={look}
      toolbar={toolbar}
      overlay={measure ? <MeasureOverlay drawing={drawing} spec={spec} path={measure.path} fading={measure.fading} /> : undefined}
      className={className}
    />
  );
}
