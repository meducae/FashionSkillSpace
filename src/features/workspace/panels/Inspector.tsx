"use client";
/**
 * Inspector — properties of the selection (UX v3: basics first).
 * A part: fabric and colour; under More, the finish (matte, sheen, metallic), print placement, visibility, the fabric's
 * source. An accessory: placement. Nothing selected: pick a part (chips with their colours); the scene (light,
 * background, dress form) waits under its own disclosure. Continuous controls coalesce into one undo step per gesture.
 */
import { useTranslations } from "next-intl";
import type { DesignState, PatternTransform } from "@/contracts/design-state";
import { Button, ColorSwatchButton, Disclosure, NumberField, PanelHeader, PanelSection, PropertyList, PropertyRow, Slider, Switch } from "@/ui";
import { resolvePart } from "../data/parts";
import { clearPartFields, resetPart, setPartFields, updateAccessory } from "../state/edits";
import { shallowEqual, useStore } from "../state/store";
import { WsIcon } from "../ui/icons";
import { canEditScope } from "../controller";
import { MaterialGrid } from "./MaterialQuickPick";
import { PresentationControls } from "./PresentationControls";
import { PartChips } from "./PartChips";
import { ColourRail } from "./Rails";
import { useWorkspace } from "../WorkspaceContext";

const DEFAULT_PATTERN: PatternTransform = { scale: 1, rotation: 0, offset: [0, 0] };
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
        onChange={(v) => actions.edit((s) => setPartFields(s, partId, { [field]: num(v) }), `part:${partId}:${field}`, "part")}
      />
      {field === "roughness" && (
        <div aria-hidden className="flex justify-between text-ui-xs text-ink-3">
          <span>{t("inspector.finishGlossy")}</span>
          <span>{t("inspector.finishMatte")}</span>
        </div>
      )}
      {value === null && <p className="text-ui-xs text-ink-3">{t("inspector.asAuthoredHint")}</p>}
      {overridden && editable && (
        <Button
          variant="quiet"
          size="xs"
          className="self-end"
          onPress={() => actions.edit((s) => clearPartFields(s, partId, [field]), undefined, "part")}
        >
          {t("inspector.reset")}
        </Button>
      )}
    </div>
  );
}

function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2.5 px-4 py-3">
      <div className="flex min-h-6 items-center justify-between gap-2">
        <h3 className="text-ui-sm font-medium text-ink-2">{title}</h3>
        {action}
      </div>
      {children}
    </section>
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
  const editable = canEditScope(caps, "part") && !viewing;
  const identity = boot.brief?.identity;
  const palette = (identity?.palette ?? []).map((color, i) => {
    const name = identity?.paletteNames?.[i];
    return name ? { color, name } : color;
  });
  const pattern = r.override.pattern ?? DEFAULT_PATTERN;
  const showMetal = r.fabric?.category === "metal" || r.override.metalness !== undefined || !r.fabric;
  const set = (patch: Parameters<typeof setPartFields>[2], key?: string) =>
    actions.edit((s) => setPartFields(s, partId, patch), key, "part");
  const setPattern = (patch: Partial<PatternTransform>, key: string) =>
    set({ pattern: { ...pattern, ...patch } }, key);
  const tintBlocked = r.fabric ? !r.fabric.tintable : false;

  return (
    <div className="flex flex-col">
      <div className="flex items-start justify-between gap-2 px-4 pt-4 pb-1">
        <div className="flex min-w-0 flex-col">
          <h2 className="truncate font-display text-ui-lg font-semibold text-ink">{part.name || part.id}</h2>
          <p className="truncate text-ui-sm text-ink-3">{r.fabric ? lookups.localized(r.fabric.name) : t("parts.authored")}</p>
        </div>
        {editable && Object.keys(r.override).length > 0 && (
          <Button variant="quiet" size="xs" onPress={() => actions.edit((s) => resetPart(s, partId), undefined, "part")}>
            {t("inspector.resetPart")}
          </Button>
        )}
      </div>
      {!editable && !viewing && <ReadOnlyNote text={t("inspector.readOnlyPart")} />}

      {boot.library.fabrics.length > 0 && (
        <Section title={t("inspector.fabric")}>
          <MaterialGrid partId={partId} editable={editable} limit={6} />
          {r.missingFabricId && <p className="text-ui-xs text-warning">{t("inspector.missingFabric", { id: r.missingFabricId })}</p>}
        </Section>
      )}

      <Section
        title={t("inspector.colour")}
        action={
          editable && r.override.color ? (
            <Button variant="quiet" size="xs" onPress={() => actions.edit((s) => clearPartFields(s, partId, ["color"]), undefined, "part")}>
              {r.fabric ? t("inspector.resetToFabric") : t("inspector.resetToAuthored")}
            </Button>
          ) : null
        }
      >
        {/* A fabric with its own colours (an ikat) takes no dye: the hint alone, no colours that would do nothing. */}
        {tintBlocked ? (
          <p className="text-ui-xs text-ink-3">{t("inspector.notTintable")}</p>
        ) : (
          <>
            <ColourRail partId={partId} editable={editable} />
            <ColorSwatchButton
              label={t("mobile.anyColour")}
              labelPosition="side"
              value={r.color ?? "#ffffff"}
              palette={palette}
              size="sm"
              isDisabled={!editable}
              onChange={(hex: string) => set({ color: hex }, `part:${partId}:color`)}
            />
          </>
        )}
      </Section>

      <div className="px-4 pb-4">
        <Disclosure title={t("inspector.more")}>
          <div className="flex flex-col gap-4 pt-2">
            <FinishSlider field="roughness" partId={partId} value={r.roughness} overridden={r.override.roughness !== undefined} editable={editable} />
            <FinishSlider field="sheen" partId={partId} value={r.sheen} overridden={r.override.sheen !== undefined} editable={editable} />
            {(r.sheen ?? 0) > 0 &&
              (r.sheenColor ? (
                <ColorSwatchButton
                  label={t("inspector.sheenColour")}
                  value={r.sheenColor}
                  size="sm"
                  isDisabled={!editable}
                  onChange={(hex: string) => set({ sheenColor: hex }, `part:${partId}:sheenColor`)}
                />
              ) : (
                <p className="text-ui-xs text-ink-3">{t("inspector.authoredSheenColour")}</p>
              ))}
            {showMetal && (
              <FinishSlider field="metalness" partId={partId} value={r.metalness} overridden={r.override.metalness !== undefined} editable={editable} />
            )}
            {part.hasUVs && (
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-ui-sm text-ink-2">{t("inspector.pattern")}</span>
                  {editable && r.override.pattern && (
                    <Button variant="quiet" size="xs" onPress={() => actions.edit((s) => clearPartFields(s, partId, ["pattern"]), undefined, "part")}>
                      {t("inspector.reset")}
                    </Button>
                  )}
                </div>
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
                  />
                  <NumberField
                    label={t("inspector.offsetV")}
                    minValue={-1}
                    maxValue={1}
                    step={0.01}
                    value={pattern.offset[1]}
                    isDisabled={!editable}
                    onChange={(v: number) => Number.isFinite(v) && setPattern({ offset: [pattern.offset[0], v] }, `part:${partId}:pattern`)}
                  />
                </div>
                {r.fabric && <p className="text-ui-xs text-ink-3">{t("inspector.patternHint", { cm: r.fabric.tileSizeCm })}</p>}
              </div>
            )}
            <Switch isSelected={r.visible} isDisabled={!editable} onChange={(on: boolean) => set({ visible: on ? undefined : false })}>
              {t("inspector.visible")}
            </Switch>
            {r.fabric && (
              <dl className="flex flex-col gap-1 text-ui-xs">
                <dt className="text-ink-3">{t("library.source")}</dt>
                <dd className="text-ink-2 [overflow-wrap:anywhere]">
                  {r.fabric.license.title} · {r.fabric.license.author} · {r.fabric.license.license}
                  {r.fabric.license.attribution ? ` · ${r.fabric.license.attribution}` : ""}
                </dd>
              </dl>
            )}
            <PropertyList>
              <PropertyRow label={t("parts.triangles")} value={part.triangles.toLocaleString()} />
              <PropertyRow label={t("parts.uv")} value={part.hasUVs ? t("common.yes") : t("common.no")} />
              <PropertyRow label={t("inspector.partId")} value={<span className="font-mono">{part.id}</span>} />
            </PropertyList>
          </div>
        </Disclosure>
      </div>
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
  const editable = canEditScope(caps, "accessory") && !viewing;
  const name = lookups.assetName(acc.assetId) ?? t("look.unknown");
  const tr = acc.transform;
  const setTransform = (patch: Partial<typeof tr>, key: string) =>
    actions.edit((s) => updateAccessory(s, accessoryId, { transform: { ...tr, ...patch } }), key, "accessory");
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
          />
          <Switch
            isSelected={acc.visible}
            isDisabled={!editable}
            onChange={(on: boolean) => actions.edit((s) => updateAccessory(s, accessoryId, { visible: on }), undefined, "accessory")}
          >
            {t("inspector.visible")}
          </Switch>
        </div>
      </PanelSection>
    </div>
  );
}

function StartInspector() {
  const t = useTranslations("workspace");
  const { caps, store } = useWorkspace();
  const viewing = useStore(store, (s) => !!s.viewing);
  const editable = canEditScope(caps, "presentation") && !viewing;
  return (
    <div className="flex flex-col">
      <div className="flex flex-col gap-1 px-4 pt-4 pb-3">
        <h2 className="font-display text-ui-lg font-semibold text-ink">{t("mobile.editTitle")}</h2>
        <p className="text-ui-sm text-ink-2">{t("inspector.pickPart")}</p>
      </div>
      <PartChips layout="wrap" className="px-4 pb-4" />
      <div className="border-t border-line px-4 py-3">
        <Disclosure title={t("inspector.scene")}>
          <div className="flex flex-col gap-3 pt-2">
            {!editable && !viewing && <ReadOnlyNote text={t("inspector.readOnlyPresentation")} />}
            <PresentationControls />
          </div>
        </Disclosure>
      </div>
    </div>
  );
}

export function Inspector() {
  const { store } = useWorkspace();
  const { partId, accessoryId } = useStore(store, (s) => ({ partId: s.selectedPartId, accessoryId: s.selectedAccessoryId }), shallowEqual);
  if (accessoryId) return <AccessoryInspector accessoryId={accessoryId} />;
  if (partId) return <PartInspector key={partId} partId={partId} />;
  return <StartInspector />;
}
