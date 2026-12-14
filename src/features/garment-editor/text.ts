"use client";
/**
 * Spec paths and values in the viewer's words (messages/garment.json, product's anatomy glossary): "Neckline",
 * "Shirt collar", "Body length", "68 cm · Hip". Used by the editor and by every "what changed" list.
 */
import { useCallback, useMemo } from "react";
import { useFormatter, useTranslations } from "next-intl";
import type { GarmentSpec } from "@/contracts/garment";
import { STOPS, type MeasurePath } from "./model";

/** Spec path → the garment.json key of its measure (measures.<key>, stops.<key>). */
export const MEASURE_KEY: Record<MeasurePath, string> = {
  "body.length": "length",
  "body.ease": "ease",
  "body.flare": "flare",
  "body.shoulderDrop": "shoulderDrop",
  "sleeve.length": "sleeveLength",
  "sleeve.width": "sleeveWidth",
};

/** Choice path → its option namespace in garment.json. */
const CHOICE_NS: Record<string, string> = {
  neckline: "necklines",
  closure: "closures",
  hem: "hems",
  "sleeve.cuff": "cuffs",
  "pockets.chest": "chestPockets",
  "pockets.hip": "hipPockets",
};

export function useSpecText() {
  const t = useTranslations("garment");
  const tw = useTranslations("workspace");
  const format = useFormatter();

  const cm = useCallback(
    (value: number) => t("unit", { value: format.number(value, { maximumFractionDigits: 1 }) }),
    [t, format],
  );

  const option = useCallback((path: string, value: string) => t(`${CHOICE_NS[path]}.${value}` as never), [t]);

  /** The name of a spec path: "Collar and neckline", "Body length", "Yoke"… */
  const pathLabel = useCallback(
    (path: string): string => {
      if (path === "") return tw("changes.scope.garment");
      if (path === "type") return tw("changes.specType");
      if (path in MEASURE_KEY) return t(`measures.${MEASURE_KEY[path as MeasurePath]}` as never);
      if (path === "neckline") return t("zones.neckline");
      if (path === "closure") return t("zones.closure");
      if (path === "hem") return t("zones.hem");
      if (path === "sleeve.cuff") return t("regions.cuffs");
      if (path === "pockets.chest") return tw("changes.chestPocket");
      if (path === "pockets.hip") return tw("changes.hipPocket");
      if (path.startsWith("panels.")) return t(`panels.${path.slice(7)}` as never);
      return path;
    },
    [t, tw],
  );

  /** A value at a path in words. Measures read "68 cm · Hip" when on a named stop. */
  const valueText = useCallback(
    (path: string, value: unknown): string => {
      if (value === null || value === undefined) return "—";
      if (path === "") return t(`types.${(value as GarmentSpec).type}` as never);
      if (path === "type") return t(`types.${String(value)}` as never);
      if (path in MEASURE_KEY && typeof value === "number") {
        const key = MEASURE_KEY[path as MeasurePath];
        const stop = STOPS[path as MeasurePath].find((s) => Math.abs(s.value - value) < 0.26);
        return stop ? `${cm(value)} · ${t(`stops.${key}.${stop.key}` as never)}` : cm(value);
      }
      if (path in CHOICE_NS) return option(path, String(value));
      if (path.startsWith("panels.")) return value ? tw("changes.on") : tw("changes.off");
      return String(value);
    },
    [t, tw, cm, option],
  );

  return useMemo(() => ({ pathLabel, valueText, cm, option }), [pathLabel, valueText, cm, option]);
}
