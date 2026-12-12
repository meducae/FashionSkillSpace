"use client";
/**
 * Inspector — properties of the selection: a garment part (fabric, colour, finish, pattern placement, visibility),
 * an accessory (placement), or, with nothing selected, the presentation (light, exposure, background, dress form).
 * Continuous controls coalesce into one undo step per gesture.
 */
import { useTranslations } from "next-intl";
import type { DesignState, PatternTransform } from "@/contracts/design-state";
import { ENVIRONMENT_PRESETS } from "@/contracts/design-state";
import {
  Button,
  ColorSwatchButton,
  NumberField,
  PanelHeader,
  PanelSection,
  PropertyList,
  PropertyRow,
  Select,
  SelectItem,
  Slider,
  Switch,
} from "@/ui";
import { resolvePart } from "../data/parts";
import { applyFabric, clearPartFields, resetPart, setPartFields, setPresentation, updateAccessory } from "../state/edits";
import { shallowEqual, useStore } from "../state/store";
import { Swatch } from "../ui/Swatch";
import { WsIcon } from "../ui/icons";
import { useWorkspace } from "../WorkspaceContext";

const DEFAULT_PATTERN: PatternTransform = { scale: 1, rotation: 0, offset: [0, 0] };
const STUDIO_BACKGROUNDS = ["#d8d5cf", "#efece6", "#bdb8ae", "#5f5b55", "#2b2a28", "#121212"];
const num = (v: number | number[]) => (Array.isArray(v) ? v[0]! : v);

function useShown(): DesignState {
  const { store } = useWorkspace();
  return useStore(store, (s) => s.viewing?.state ?? s.history.present);
}

function ReadOnlyNote({ text }: { text: string }) {
  return (
    <p className="flex items-start gap-2 px-3 py-2 text-ui-xs text-ink-3">
      <WsIcon name="lock" className="mt-0.5 shrink-0" />
      {text}
    </p>
  );
}

/**
 * A finish slider that is honest about unknown values: when neither an override nor a library fabric defines the
 * value, the asset's authored material does — the slider says "as authored" until the person moves it.
 */
function FinishSlider({
  field,
  partId,
  value,
  overridden,
  editable,
}: {
  field: "roughness" | "sheen" | "metalness";
  partId: string;
  value: number | null;
  overridden: boolean;
  editable: boolean;
}) {
  const t = useTranslations("workspace");
  const { actions } = useWorkspace();
  return (
    <div className="flex flex-col gap-1">
      <Slider
        label={t(`inspector.${field}`)}
        labelPosition="side"
        minValue={0}
        maxValue={1}
        step={0.01}
        formatOptions={{ style: "percent" }}
        value={value ?? 0.5}
        aria-valuetext={value === null ? t("inspector.asAuthored") : undefined}
        isDisabled={!editable}
        onChange={(v) => actions.edit((s) => setPartFields(s, partId, { [field]: num(v) }), `part:${partId}:${field}`, "design.edit")}
        onChangeEnd={() => actions.endGesture()}
      />
      {value === null && <p className="text-ui-xs text-ink-3">{t("inspector.asAuthoredHint")}</p>}
      {overridden && editable && (
        <Button
          variant="link"
          size="xs"
          className="self-end"
          onPress={() => actions.edit((s) => clearPartFields(s, partId, [field]), undefined, "design.edit")}
        >
          {t("inspector.reset")}
        </Button>
      )}
    </div>
  );
}

function PartInspector({ partId }: { partId: string }) {
  const t = useTranslations("workspace");
  const { lookups, actions, boot, caps, store } = useWorkspace();
  const shown = useShown();
  const viewing = useStore(store, (s) => !!s.viewing);
  const part = lookups.part(partId);
  if (!part) return null;
  const r = resolvePart(part, shown, lookups);
  const editable = caps.has("design.edit") && !viewing;
  const palette = boot.brief?.identity.palette ?? [];
  const pattern = r.override.pattern ?? DEFAULT_PATTERN;
  const showMetal = r.fabric?.category === "metal" || r.override.metalness !== undefined || !r.fabric;
  const set = (patch: Parameters<typeof setPartFields>[2], key?: string) =>
    actions.edit((s) => setPartFields(s, partId, patch), key, "design.edit");
  const end = () => actions.endGesture();
  const setPattern = (patch: Partial<PatternTransform>, key: string) =>
    set({ pattern: { ...pattern, ...patch } }, key);

  return (
    <div className="flex flex-col">
      <PanelHeader
        title={part.name || part.id}
        meta={r.fabric ? lookups.localized(r.fabric.name) : t("parts.authored")}
        actions={
          editable && Object.keys(r.override).length > 0 ? (
            <Button variant="quiet" size="xs" onPress={() => actions.edit((s) => resetPart(s, partId), undefined, "design.edit")}>
              {t("inspector.resetPart")}
            </Button>
          ) : null
        }
      />
      {!editable && !viewing && <ReadOnlyNote text={t("inspector.readOnlyPart")} />}

      <PanelSection title={t("inspector.fabric")}>
        <div className="flex items-center gap-2 px-3 pb-2">
          <Swatch color={r.color} thumbnail={r.fabric?.thumbnail} tint={r.fabric?.tintable ?? true} size={40} />
          <Select
            aria-label={t("inspector.fabric")}
            className="min-w-0 flex-1"
            isDisabled={!editable || boot.library.fabrics.length === 0}
            selectedKey={r.override.material ?? "__authored"}
            onSelectionChange={(key) => {
              const id = String(key);
              if (id === "__authored") actions.edit((s) => clearPartFields(s, partId, ["material"]), undefined, "design.edit");
              else {
                const fabric = lookups.fabric(id);
                if (fabric) actions.edit((s) => applyFabric(s, [partId], fabric), undefined, "design.edit");
              }
            }}
          >
            <SelectItem id="__authored" textValue={t("parts.authored")}>
              {t("parts.authored")}
            </SelectItem>
            {boot.library.fabrics.map((f) => (
              <SelectItem key={f.id} id={f.id} textValue={lookups.localized(f.name)}>
                <span className="flex items-center gap-2">
                  <Swatch thumbnail={f.thumbnail} size={16} />
                  {lookups.localized(f.name)}
                </span>
              </SelectItem>
            ))}
          </Select>
        </div>
        {r.missingFabricId && <p className="px-3 pb-2 text-ui-xs text-warning">{t("inspector.missingFabric", { id: r.missingFabricId })}</p>}
      </PanelSection>

      <PanelSection
        title={t("inspector.colour")}
        actions={
          editable && r.override.color ? (
            <Button variant="link" size="xs" onPress={() => actions.edit((s) => clearPartFields(s, partId, ["color"]), undefined, "design.edit")}>
              {r.fabric ? t("inspector.resetToFabric") : t("inspector.resetToAuthored")}
            </Button>
          ) : null
        }
      >
        <div className="flex flex-col gap-2 px-3 pb-2">
          {r.color ? (
            <ColorSwatchButton
              label={t("inspector.colour")}
              value={r.color}
              palette={palette}
              isDisabled={!editable || (r.fabric ? !r.fabric.tintable : false)}
              onChange={(hex: string) => set({ color: hex }, `part:${partId}:color`)}
              onChangeEnd={end}
            />
          ) : (
            <div className="flex items-center gap-2 text-ui-sm text-ink-2">
              <Swatch size={20} />
              <span className="flex-1">{t("inspector.authoredColour")}</span>
              {editable && (
                <Button variant="secondary" size="xs" onPress={() => set({ color: "#ffffff" })}>
                  {t("inspector.addTint")}
                </Button>
              )}
            </div>
          )}
          {palette.length > 0 && r.color && (
            <p className="text-ui-xs text-ink-3">{t("inspector.palette", { brand: boot.brief?.brand.name ?? "" })}</p>
          )}
          {r.fabric && !r.fabric.tintable && <p className="text-ui-xs text-ink-3">{t("inspector.notTintable")}</p>}
        </div>
      </PanelSection>

      <PanelSection title={t("inspector.finish")}>
        <div className="flex flex-col gap-3 px-3 pb-3">
          <FinishSlider field="roughness" partId={partId} value={r.roughness} overridden={r.override.roughness !== undefined} editable={editable} />
          <FinishSlider field="sheen" partId={partId} value={r.sheen} overridden={r.override.sheen !== undefined} editable={editable} />
          {(r.sheen ?? 0) > 0 &&
            (r.sheenColor ? (
              <ColorSwatchButton
                label={t("inspector.sheenColour")}
                value={r.sheenColor}
                isDisabled={!editable}
                onChange={(hex: string) => set({ sheenColor: hex }, `part:${partId}:sheenColor`)}
                onChangeEnd={end}
              />
            ) : (
              <p className="text-ui-xs text-ink-3">{t("inspector.authoredSheenColour")}</p>
            ))}
          {showMetal && (
            <FinishSlider field="metalness" partId={partId} value={r.metalness} overridden={r.override.metalness !== undefined} editable={editable} />
          )}
        </div>
      </PanelSection>

      {part.hasUVs && (
        <PanelSection
          title={t("inspector.pattern")}
          defaultExpanded={!!r.override.pattern}
          actions={
            editable && r.override.pattern ? (
              <Button variant="link" size="xs" onPress={() => actions.edit((s) => clearPartFields(s, partId, ["pattern"]), undefined, "design.edit")}>
                {t("inspector.reset")}
              </Button>
            ) : null
          }
        >
          <div className="flex flex-col gap-3 px-3 pb-3">
            <NumberField
              label={t("inspector.patternScale")}
              labelPosition="side"
              minValue={0.05}
              maxValue={20}
              step={0.05}
              value={pattern.scale}
              isDisabled={!editable}
              formatOptions={{ maximumFractionDigits: 2 }}
              onChange={(v: number) => Number.isFinite(v) && setPattern({ scale: v }, `part:${partId}:pattern`)}
              onScrubEnd={end}
            />
            <Slider
              label={t("inspector.patternRotation")}
              labelPosition="side"
              minValue={-180}
              maxValue={180}
              step={1}
              formatOptions={{ style: "unit", unit: "degree" }}
              value={pattern.rotation}
              isDisabled={!editable}
              onChange={(v) => setPattern({ rotation: num(v) }, `part:${partId}:pattern`)}
              onChangeEnd={end}
            />
            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label={t("inspector.offsetU")}
                minValue={-1}
                maxValue={1}
                step={0.01}
                value={pattern.offset[0]}
                isDisabled={!editable}
                onChange={(v: number) => Number.isFinite(v) && setPattern({ offset: [v, pattern.offset[1]] }, `part:${partId}:pattern`)}
                onScrubEnd={end}
              />
              <NumberField
                label={t("inspector.offsetV")}
                minValue={-1}
                maxValue={1}
                step={0.01}
                value={pattern.offset[1]}
                isDisabled={!editable}
                onChange={(v: number) => Number.isFinite(v) && setPattern({ offset: [pattern.offset[0], v] }, `part:${partId}:pattern`)}
                onScrubEnd={end}
              />
            </div>
            {r.fabric && <p className="text-ui-xs text-ink-3">{t("inspector.patternHint", { cm: r.fabric.tileSizeCm })}</p>}
          </div>
        </PanelSection>
      )}

      <PanelSection title={t("inspector.visibility")}>
        <div className="px-3 pb-3">
          <Switch
            isSelected={r.visible}
            isDisabled={!editable}
            onChange={(on: boolean) => set({ visible: on ? undefined : false })}
          >
            {t("inspector.visible")}
          </Switch>
        </div>
      </PanelSection>

      <PanelSection title={t("inspector.partFacts")} defaultExpanded={false}>
        <PropertyList>
          <PropertyRow label={t("inspector.partId")} value={<span className="font-mono">{part.id}</span>} />
          <PropertyRow label={t("parts.triangles")} value={part.triangles.toLocaleString()} />
          <PropertyRow label={t("parts.uv")} value={part.hasUVs ? t("common.yes") : t("common.no")} />
          <PropertyRow label={t("inspector.textures")} value={part.textures.length ? part.textures.join(", ") : "—"} />
        </PropertyList>
      </PanelSection>
    </div>
  );
}

function AccessoryInspector({ accessoryId }: { accessoryId: string }) {
  const t = useTranslations("workspace");
  const { lookups, actions, caps, store } = useWorkspace();
  const shown = useShown();
  const viewing = useStore(store, (s) => !!s.viewing);
  const acc = shown.accessories.find((a) => a.id === accessoryId);
  if (!acc) return null;
  const editable = caps.has("look.compose") && !viewing;
  const name = lookups.assetName(acc.assetId) ?? t("look.unknown");
  const tr = acc.transform;
  const setTransform = (patch: Partial<typeof tr>, key: string) =>
    actions.edit((s) => updateAccessory(s, accessoryId, { transform: { ...tr, ...patch } }), key, "look.compose");
  const cm = (m: number) => Math.round(m * 1000) / 10;

  return (
    <div className="flex flex-col">
      <PanelHeader title={name} meta={t("inspector.accessory")} />
      {!editable && !viewing && <ReadOnlyNote text={t("inspector.readOnlyLook")} />}
      <PanelSection title={t("inspector.placement")}>
        <div className="flex flex-col gap-2 px-3 pb-3">
          {(["x", "y", "z"] as const).map((axis, i) => (
            <NumberField
              key={axis}
              label={t(`inspector.position.${axis}`)}
              labelPosition="side"
              step={0.5}
              value={cm(tr.position[i]!)}
              isDisabled={!editable}
              formatOptions={{ style: "unit", unit: "centimeter", maximumFractionDigits: 1 }}
              onChange={(v: number) => {
                if (!Number.isFinite(v)) return;
                const position = [...tr.position] as [number, number, number];
                position[i] = v / 100;
                setTransform({ position }, `acc:${accessoryId}:position`);
              }}
              onScrubEnd={() => actions.endGesture()}
            />
          ))}
          <Slider
            label={t("inspector.rotationY")}
            labelPosition="side"
            minValue={-180}
            maxValue={180}
            step={1}
            formatOptions={{ style: "unit", unit: "degree" }}
            value={tr.rotation[1]}
            isDisabled={!editable}
            onChange={(v) => setTransform({ rotation: [tr.rotation[0], num(v), tr.rotation[2]] }, `acc:${accessoryId}:rotation`)}
            onChangeEnd={() => actions.endGesture()}
          />
          <NumberField
            label={t("inspector.scale")}
            labelPosition="side"
            minValue={0.1}
            maxValue={10}
            step={0.05}
            value={tr.scale}
            isDisabled={!editable}
            formatOptions={{ maximumFractionDigits: 2 }}
            onChange={(v: number) => Number.isFinite(v) && setTransform({ scale: v }, `acc:${accessoryId}:scale`)}
            onScrubEnd={() => actions.endGesture()}
          />
          <Switch
            isSelected={acc.visible}
            isDisabled={!editable}
            onChange={(on: boolean) => actions.edit((s) => updateAccessory(s, accessoryId, { visible: on }), undefined, "look.compose")}
          >
            {t("inspector.visible")}
          </Switch>
        </div>
      </PanelSection>
    </div>
  );
}

function PresentationInspector() {
  const t = useTranslations("workspace");
  const { actions, caps, store, viewportApi } = useWorkspace();
  const shown = useShown();
  const viewing = useStore(store, (s) => !!s.viewing);
  const p = shown.presentation;
  const editable = caps.has("scene.present") && !viewing;
  const set = (patch: Parameters<typeof setPresentation>[1], key?: string) =>
    actions.edit((s) => setPresentation(s, patch), key, "scene.present");

  return (
    <div className="flex flex-col">
      <PanelHeader title={t("inspector.presentation")} meta={t("inspector.nothingSelected")} />
      <p className="px-3 pb-2 text-ui-xs text-ink-3">{t("inspector.selectHint")}</p>
      {!editable && !viewing && <ReadOnlyNote text={t("inspector.readOnlyPresentation")} />}
      <PanelSection title={t("inspector.light")}>
        <div className="flex flex-col gap-3 px-3 pb-3">
          <Select
            label={t("inspector.environment")}
            labelPosition="side"
            isDisabled={!editable}
            selectedKey={p.environment}
            onSelectionChange={(k) => set({ environment: String(k) as (typeof ENVIRONMENT_PRESETS)[number] })}
          >
            {ENVIRONMENT_PRESETS.map((e) => (
              <SelectItem key={e} id={e}>
                {t(`environment.${e}`)}
              </SelectItem>
            ))}
          </Select>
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
            onChangeEnd={() => actions.endGesture()}
          />
        </div>
      </PanelSection>
      <PanelSection title={t("inspector.set")}>
        <div className="flex flex-col gap-3 px-3 pb-3">
          <ColorSwatchButton
            label={t("inspector.background")}
            value={p.background}
            palette={STUDIO_BACKGROUNDS}
            isDisabled={!editable}
            onChange={(hex: string) => set({ background: hex }, "presentation:background")}
            onChangeEnd={() => actions.endGesture()}
          />
          <Switch isSelected={p.mannequin} isDisabled={!editable} onChange={(on: boolean) => set({ mannequin: on })}>
            {t("inspector.dressForm")}
          </Switch>
        </div>
      </PanelSection>
      <PanelSection title={t("inspector.camera")}>
        <div className="flex flex-col gap-2 px-3 pb-3">
          <p className="text-ui-xs text-ink-3">{p.camera ? t("inspector.cameraSaved") : t("inspector.cameraNone")}</p>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="xs"
              isDisabled={!editable}
              onPress={() => {
                const pose = viewportApi.current?.getCameraPose();
                if (pose) set({ camera: pose });
              }}
            >
              {t("inspector.cameraKeep")}
            </Button>
            {p.camera && (
              <>
                <Button variant="quiet" size="xs" onPress={() => p.camera && viewportApi.current?.setView(p.camera, { animate: true })}>
                  {t("inspector.cameraGo")}
                </Button>
                <Button variant="quiet" size="xs" isDisabled={!editable} onPress={() => set({ camera: undefined })}>
                  {t("inspector.reset")}
                </Button>
              </>
            )}
          </div>
        </div>
      </PanelSection>
    </div>
  );
}

export function Inspector() {
  const { store } = useWorkspace();
  const { partId, accessoryId } = useStore(store, (s) => ({ partId: s.selectedPartId, accessoryId: s.selectedAccessoryId }), shallowEqual);
  if (accessoryId) return <AccessoryInspector accessoryId={accessoryId} />;
  if (partId) return <PartInspector key={partId} partId={partId} />;
  return <PresentationInspector />;
}
