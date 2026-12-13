"use client";
/**
 * Edit design — the studio's anatomy editor for a garment created in ATELIER 3D (D-023). The shape options for the
 * selected region (the same region as on the 3D garment); changes wait as a pending design until "Apply to the 3D
 * garment" builds the new base. The working copy then takes it as one undoable change, the looks carried by region,
 * and the person saves a version as usual. Desktop: a left-panel tab. Phones: a sheet.
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button, IconButton, toast } from "@/ui";
import { cx } from "@/ui/cx";
import type { GarmentSpec } from "@/contracts/garment";
import { GarmentOptions } from "@/features/garment-editor/GarmentOptions";
import { useSpecHistory } from "@/features/garment-editor/useSpecHistory";
import { regionOfPart, regionPartsOf } from "@/features/garment-editor/regions";
import { canEditScope } from "../controller";
import { ApiRequestError } from "../data/api";
import { shallowEqual, useStore } from "../state/store";
import { WsIcon } from "../ui/icons";
import { useWorkspace } from "../WorkspaceContext";

const same = (a: GarmentSpec, b: GarmentSpec) => JSON.stringify(a) === JSON.stringify(b);

export function DesignPanel({ layout = "panel" }: { layout?: "panel" | "sheet" }) {
  const t = useTranslations("garment");
  const { store, actions, caps, boot } = useWorkspace();
  const { working, draft, viewing, selectedPartId } = useStore(
    store,
    (s) => ({
      working: (s.viewing?.state ?? s.history.present).garment ?? null,
      draft: s.garmentDraft,
      viewing: !!s.viewing,
      selectedPartId: s.selectedPartId,
    }),
    shallowEqual,
  );
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const spec = (!viewing && draft) || working;
  const history = useSpecHistory(spec ?? working!, (next) => {
    setError(null);
    actions.setGarmentDraft(working && same(next, working) ? null : next);
  });
  if (!spec || !working) return null;

  const manifest = boot.baseAsset.manifest;
  const region = regionOfPart(manifest, selectedPartId);
  const editable = canEditScope(caps, "design") && !viewing;
  const pending = !viewing && !!draft;

  const selectRegion = (r: string | null) => {
    const id = r ? (regionPartsOf(manifest)[r as keyof ReturnType<typeof regionPartsOf>] ?? null) : null;
    actions.selectPart(id);
  };

  async function apply() {
    if (!draft) return;
    setApplying(true);
    setError(null);
    try {
      await actions.applyGarmentSpec(draft);
      history.reset();
      toast({ title: t("applied"), tone: "success" });
    } catch (e) {
      const issues = e instanceof ApiRequestError && e.code === "garment_incompatible" ? (e.details as { issues?: { code: string }[] } | undefined)?.issues : undefined;
      setError(issues?.[0] ? t(`issues.${issues[0].code}` as never) : t("applyFailed"));
    } finally {
      setApplying(false);
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className={cx("flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto", layout === "panel" ? "px-4 py-3" : "pb-3")}>
        <GarmentOptions
          spec={spec}
          onChange={history.commit}
          onPreview={history.preview}
          region={region}
          onRegionChange={selectRegion}
          layout={layout}
          isDisabled={!editable}
        />
        <p className="text-ui-xs text-ink-3">{t("limits")}</p>
      </div>
      {editable && (
        <div className={cx("flex shrink-0 flex-col gap-2 border-t border-line py-3", layout === "panel" ? "px-4" : "")}>
          {error && (
            <p role="alert" className="text-ui-sm text-danger">
              {error}
            </p>
          )}
          <div className="flex items-center gap-1">
            <IconButton label={t("undo")} icon={<WsIcon name="undo" />} variant="quiet" isDisabled={!history.canUndo || applying} onPress={() => history.undo()} />
            <IconButton label={t("redo")} icon={<WsIcon name="redo" />} variant="quiet" isDisabled={!history.canRedo || applying} onPress={() => history.redo()} />
            <span className="flex-1" />
            {pending && (
              <Button
                variant="quiet"
                size="sm"
                isDisabled={applying}
                onPress={() => {
                  actions.setGarmentDraft(null);
                  history.reset();
                  setError(null);
                }}
              >
                {t("cancel")}
              </Button>
            )}
            <Button variant="primary" size="sm" isDisabled={!pending} isPending={applying} onPress={() => void apply()}>
              {applying ? t("applying") : t("apply")}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
