"use client";
/**
 * The look's stage: light, exposure, background, dress form — and, progressively disclosed, the saved camera.
 * Shared by the inspector (nothing selected) and the toolbar's lighting popover.
 */
import { useTranslations } from "next-intl";
import { ENVIRONMENT_PRESETS, type EnvironmentPreset } from "@/contracts/design-state";
import { Button, ColorSwatchButton, Disclosure, Slider, Switch, ToggleButton, ToggleButtonGroup } from "@/ui";
import { cx } from "@/ui/cx";
import { canEditScope } from "../controller";
import { DRESS_FORM_AVAILABLE } from "../viewport/display";
import { setPresentation } from "../state/edits";
import { useStore } from "../state/store";
import { useWorkspace } from "../WorkspaceContext";

/** Neutral studio backgrounds (design data stored in the version, not UI colour). */
const STAGE_BACKGROUNDS = ["#2a2a2a", "#3a3d42", "#5f5b55", "#bdb8ae", "#d8d5cf", "#efece6"];
const num = (v: number | number[]) => (Array.isArray(v) ? v[0]! : v);

export function PresentationControls({ compact = false }: { compact?: boolean }) {
  const t = useTranslations("workspace");
  const { actions, caps, store, viewportApiRef } = useWorkspace();
  const shown = useStore(store, (s) => s.viewing?.state ?? s.history.present);
  const viewing = useStore(store, (s) => !!s.viewing);
  const p = shown.presentation;
  const editable = canEditScope(caps, "presentation") && !viewing;
  const set = (patch: Parameters<typeof setPresentation>[1], key?: string) =>
    actions.edit((s) => setPresentation(s, patch), key, "presentation");

  return (
    <div className="flex flex-col gap-4">
      <ToggleButtonGroup
        aria-label={t("inspector.environment")}
        selectionMode="single"
        disallowEmptySelection
        isDisabled={!editable}
        selectedKeys={[p.environment]}
        onSelectionChange={(keys) => {
          const e = [...keys][0] as EnvironmentPreset | undefined;
          if (e) set({ environment: e });
        }}
      >
        {ENVIRONMENT_PRESETS.map((e) => (
          <ToggleButton key={e} id={e} size="xs">
            {t(`environment.${e}`)}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      <Slider
        label={t("inspector.exposure")}
        labelPosition="side"
        minValue={0.1}
        maxValue={4}
        step={0.05}
        value={p.exposure}
        formatOptions={{ maximumFractionDigits: 2 }}
        isDisabled={!editable}
        onChange={(v) => set({ exposure: num(v) }, "presentation:exposure")}
      />
      <div className="flex items-center gap-1.5" role="group" aria-label={t("inspector.background")}>
        {STAGE_BACKGROUNDS.map((hex) => (
          <button
            key={hex}
            type="button"
            aria-label={hex.toUpperCase()}
            aria-pressed={p.background.toLowerCase() === hex}
            disabled={!editable}
            onClick={() => set({ background: hex })}
            className={cx(
              "size-6 rounded-pill ring-offset-2 ring-offset-surface outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:opacity-40",
              p.background.toLowerCase() === hex ? "ring-2 ring-selection" : "ring-1 ring-line-strong",
            )}
            style={{ backgroundColor: hex }}
          />
        ))}
        <ColorSwatchButton
          aria-label={`${t("inspector.background")} ${p.background.toLowerCase()}`}
          value={p.background}
          isDisabled={!editable}
          size="sm"
          className="ml-1 min-w-0 flex-1"
          onChange={(hex: string) => set({ background: hex }, "presentation:background")}
        />
      </div>
      {DRESS_FORM_AVAILABLE && (
        <Switch isSelected={p.mannequin} isDisabled={!editable} onChange={(on: boolean) => set({ mannequin: on })}>
          {t("inspector.dressForm")}
        </Switch>
      )}
      {!compact && (
        <Disclosure title={t("inspector.camera")}>
          <div className="flex flex-col gap-2 pt-1">
            <p className="text-ui-xs text-ink-3">{p.camera ? t("inspector.cameraSaved") : t("inspector.cameraNone")}</p>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                size="xs"
                isDisabled={!editable}
                onPress={() => {
                  const pose = viewportApiRef.current?.getCameraPose();
                  if (pose) set({ camera: pose });
                }}
              >
                {t("inspector.cameraKeep")}
              </Button>
              {p.camera && (
                <>
                  <Button variant="quiet" size="xs" onPress={() => p.camera && viewportApiRef.current?.setView(p.camera, { animate: true })}>
                    {t("inspector.cameraGo")}
                  </Button>
                  <Button variant="quiet" size="xs" isDisabled={!editable} onPress={() => set({ camera: undefined })}>
                    {t("inspector.reset")}
                  </Button>
                </>
              )}
            </div>
          </div>
        </Disclosure>
      )}
    </div>
  );
}
