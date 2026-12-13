"use client";
/**
 * Edit design, shared state (D-023): the spec being designed (pending changes over the working copy's), its undo
 * history, the selected region, the flat's look and view, the measure line, and Apply. One session per studio, so
 * the flat on the stage, the options in the side panel (desktop) and the phone's Design sheet stay in step.
 */
import { createContext, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { toast } from "@/ui";
import type { GarmentRegion, GarmentSpec } from "@/contracts/garment";
import type { RegionLook } from "@/features/garment-editor/FlatSvg";
import type { MeasurePath } from "@/features/garment-editor/model";
import { regionOfPart, regionPartsOf } from "@/features/garment-editor/regions";
import { useSpecHistory, type SpecHistoryApi } from "@/features/garment-editor/useSpecHistory";
import { canEditScope } from "../controller";
import { ApiRequestError } from "../data/api";
import { resolvePart } from "../data/parts";
import { shallowEqual, useStore } from "../state/store";
import { useWorkspace } from "../WorkspaceContext";

export type DesignView = "front" | "back" | "3d";

export interface DesignSession {
  /** The piece was created in ATELIER 3D and carries its design spec. */
  hasDesign: boolean;
  /** What the flat and the options show: the pending design, else the working copy's (or the version on stage). */
  spec: GarmentSpec | null;
  pending: boolean;
  editable: boolean;
  history: SpecHistoryApi;
  region: GarmentRegion | null;
  selectRegion(region: GarmentRegion | null): void;
  look: Partial<Record<GarmentRegion, RegionLook>>;
  view: DesignView;
  setView(view: DesignView): void;
  measure: { path: MeasurePath; fading: boolean } | null;
  onMeasure(path: MeasurePath, phase: "drag" | "end"): void;
  applying: boolean;
  error: string | null;
  apply(): Promise<void>;
  cancel(): void;
}

const Ctx = createContext<DesignSession | null>(null);

export function useDesignSession(): DesignSession {
  const s = useContext(Ctx);
  if (!s) throw new Error("useDesignSession outside DesignSessionProvider");
  return s;
}

const same = (a: GarmentSpec, b: GarmentSpec) => JSON.stringify(a) === JSON.stringify(b);

export function DesignSessionProvider({ children }: { children: ReactNode }) {
  const t = useTranslations("garment");
  const { store, actions, caps, boot, lookups } = useWorkspace();
  const { working, draft, viewing, selectedPartId, shownState, view } = useStore(
    store,
    (s) => ({
      shownState: s.viewing?.state ?? s.history.present,
      working: (s.viewing?.state ?? s.history.present).garment ?? null,
      draft: s.garmentDraft,
      viewing: !!s.viewing,
      selectedPartId: s.selectedPartId,
      view: s.designView,
    }),
    shallowEqual,
  );
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ownRegion, setOwnRegion] = useState<GarmentRegion | null>(null);
  const [measure, setMeasure] = useState<{ path: MeasurePath; fading: boolean } | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const spec = (!viewing && draft) || working;
  const history = useSpecHistory(spec ?? (working as GarmentSpec), (next) => {
    setError(null);
    actions.setGarmentDraft(working && same(next, working) ? null : next);
  });

  const manifest = boot.baseAsset.manifest;
  // The flat wears the piece's look: each region's fabric (albedo map, dyed when it takes colour) or colour. Region
  // names are the base's raw part names (lookups carry display names).
  const look = useMemo(() => {
    const out: Partial<Record<GarmentRegion, RegionLook>> = {};
    for (const raw of manifest.parts) {
      const part = lookups.part(raw.id);
      if (!part) continue;
      const r = resolvePart(part, shownState, lookups);
      const map = r.fabric?.baseColorMap;
      out[raw.name as GarmentRegion] = map
        ? { pattern: { href: map, sizeCm: r.fabric!.tileSizeCm, tint: r.fabric!.tintable ? r.color : null }, color: r.color }
        : { color: r.color };
    }
    return out;
  }, [manifest.parts, lookups, shownState]);

  const value = useMemo<DesignSession>(() => {
    // The region follows the 3D selection; a region only the pending design has (pockets just added) has no 3D part
    // yet, so the session keeps it until it is applied.
    const region = regionOfPart(manifest, selectedPartId) ?? ownRegion;
    return {
      hasDesign: !!working,
      spec,
      pending: !viewing && !!draft,
      editable: canEditScope(caps, "design") && !viewing,
      history,
      region,
      selectRegion(r) {
        setOwnRegion(r);
        actions.selectPart(r ? (regionPartsOf(manifest)[r] ?? null) : null);
      },
      look,
      view,
      setView: (v) => store.set({ designView: v }),
      measure,
      onMeasure(path, phase) {
        timers.current.forEach(clearTimeout);
        timers.current = [];
        setMeasure({ path, fading: false });
        if (phase === "end") {
          timers.current.push(setTimeout(() => setMeasure((m) => (m ? { ...m, fading: true } : m)), 250));
          timers.current.push(setTimeout(() => setMeasure(null), 900));
        }
      },
      applying,
      error,
      async apply() {
        if (!draft) return;
        setApplying(true);
        setError(null);
        try {
          await actions.applyGarmentSpec(draft);
          history.reset();
          toast({ title: t("applied"), tone: "success" });
        } catch (e) {
          const issues =
            e instanceof ApiRequestError && e.code === "garment_incompatible" ? (e.details as { issues?: { code: string }[] } | undefined)?.issues : undefined;
          setError(issues?.[0] ? t(`issues.${issues[0].code}` as never) : t("applyFailed"));
        } finally {
          setApplying(false);
        }
      },
      cancel() {
        actions.setGarmentDraft(null);
        history.reset();
        setError(null);
      },
    };
  }, [manifest, selectedPartId, ownRegion, working, spec, viewing, draft, caps, history, look, view, store, measure, applying, error, actions, t]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
