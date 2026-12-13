"use client";
/**
 * Edit design — the anatomy editor's options for a garment created in ATELIER 3D (D-023): the selected region's shape
 * options (the same region as on the flat and the 3D garment); changes wait as a pending design until "Apply to the
 * 3D garment" builds the new base. The working copy then takes it as one undoable change and the person saves a
 * version as usual. Desktop: a left-panel tab while the flat takes the stage (DesignStage). Phones: a sheet that
 * carries the flat above the options.
 */
import { useTranslations } from "next-intl";
import { Button, FloatingToolbar, IconButton } from "@/ui";
import { cx } from "@/ui/cx";
import { Icon } from "@/icons";
import { GarmentFlat } from "@/features/garment-editor/GarmentFlat";
import { GarmentOptions } from "@/features/garment-editor/GarmentOptions";
import { frontFlat } from "@/features/garment-editor/draw";
import { useDesignSession } from "../design/session";

/** Undo / redo over the design, floating on the flat (flats.md §7). */
export function DesignHistoryBar() {
  const t = useTranslations("garment");
  const { history, editable } = useDesignSession();
  if (!editable || (!history.canUndo && !history.canRedo)) return null;
  return (
    <FloatingToolbar aria-label={t("undo")}>
      <IconButton label={t("undo")} icon={<Icon name="undo" size={16} />} isDisabled={!history.canUndo} onPress={() => history.undo()} />
      <IconButton label={t("redo")} icon={<Icon name="redo" size={16} />} isDisabled={!history.canRedo} onPress={() => history.redo()} />
    </FloatingToolbar>
  );
}

export function DesignPanel({ layout = "panel" }: { layout?: "panel" | "sheet" }) {
  const t = useTranslations("garment");
  const s = useDesignSession();
  if (!s.hasDesign || !s.spec) return null;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className={cx("flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto", layout === "panel" ? "px-4 pt-3 pb-6" : "pb-6")}>
        {layout === "sheet" && (
          <GarmentFlat
            spec={s.spec}
            view={s.view === "back" ? "back" : "front"}
            onViewChange={(v) => s.setView(v === "back" ? "back" : "front")}
            region={s.region}
            onRegionChange={s.editable ? s.selectRegion : undefined}
            look={s.look}
            measure={s.measure}
            toolbar={<DesignHistoryBar />}
            className="h-[38svh] shrink-0 rounded-surface"
          />
        )}
        <GarmentOptions
          spec={s.spec}
          onChange={s.history.commit}
          onPreview={s.history.preview}
          region={s.region}
          onRegionChange={s.selectRegion}
          layout={layout}
          draw={frontFlat}
          look={s.look}
          isDisabled={!s.editable}
          onMeasure={s.onMeasure}
        />
        <p className="text-ui-xs text-ink-3">{t("limits")}</p>
      </div>
      {s.editable && (
        <div className={cx("flex shrink-0 flex-col gap-2 border-t border-line py-3", layout === "panel" ? "px-4" : "")}>
          {s.error && (
            <p role="alert" className="text-ui-sm text-danger">
              {s.error}
            </p>
          )}
          <div className="flex items-center justify-end gap-1">
            {s.pending && (
              <Button variant="quiet" size="sm" isDisabled={s.applying} onPress={() => s.cancel()}>
                {t("cancel")}
              </Button>
            )}
            <Button variant="primary" size="sm" isDisabled={!s.pending} isPending={s.applying} onPress={() => void s.apply()}>
              {s.applying ? t("applying") : t("apply")}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
