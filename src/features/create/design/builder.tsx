"use client";
/**
 * "Create a design" (FDS, D-023, /create): pick a garment type, shape it on its flat or on its live 3D garment, dress
 * each region in a fabric and colour, then create it. The 3D you see is the real engine rendering the GLB that
 * src/garment builds from the spec in this browser; on create, the server builds the same garment from the same spec
 * as a project asset and the studio opens on it as V1. The work survives a refresh and a sign-in (sessionStorage).
 */
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { GARMENT_TYPES, type GarmentRegion, type GarmentSpec, type GarmentType } from "@/contracts/garment";
import type { CreatedGarmentDesign } from "@/contracts/garment-api";
import type { AtelierViewportProps, ViewportError } from "@/contracts/viewport";
import { GarmentProposal } from "@/features/ai";
import { FlatSvg, type RegionLook } from "@/features/garment-editor/FlatSvg";
import { GarmentOptions } from "@/features/garment-editor/GarmentOptions";
import { useSpecHistory } from "@/features/garment-editor/useSpecHistory";
import { requestJson } from "@/features/shell/api-client";
import { newProjectBody } from "@/features/studio/new-project-body";
import { buildGarmentGlb, drawFlat } from "@/garment";
import { Icon } from "@/icons";
import { Wordmark as WordmarkMark } from "@/icons/wordmark";
import { ActionBar, Button, buttonStyles, ColorSwatchButton, cx, IconButton, Select, SelectItem, Stepper, SwatchRail, TextField, ViewSwitch } from "@/ui";
import { BUILDER_COLOURS, NATURAL_COLOURS } from "../colours";
import type { BuilderData } from "../types";
import {
  applyFabricToLook,
  changeType,
  createInput,
  fabricRegions,
  lookFor,
  newDraft,
  partIdFor,
  previewState,
  regionOfPart,
  setRegions,
  sha256Hex,
  sharedField,
  withSpec,
  type DesignDraft,
  type Look,
} from "./logic";

const Viewport = dynamic<AtelierViewportProps>(() => import("@/three/viewport").then((m) => m.AtelierViewport), {
  ssr: false,
  loading: () => <CanvasNote text={null} />,
});

const STORE = "atelier.create.design.v1";
type Stage = 1 | 2 | 3;
type View = "3d" | "front" | "back";
type Tab = "shape" | "fabric";
interface Saved {
  draft: DesignDraft;
  title: string;
  stage: Stage;
}

/* sessionStorage as an external store: read during render, never in an effect (no flash of the wrong design). */
const noop = () => () => undefined;
const readSaved = () => (typeof window === "undefined" ? null : window.sessionStorage.getItem(STORE));

export function DesignBuilder({ data }: { data: BuilderData }) {
  const saved = useSyncExternalStore(noop, readSaved, () => null);
  return <Builder key={saved ? "restored" : "fresh"} data={data} saved={saved} />;
}

function parseSaved(raw: string | null): Saved | null {
  if (!raw) return null;
  try {
    const s = JSON.parse(raw) as Saved;
    return s?.draft?.spec && GARMENT_TYPES.includes(s.draft.spec.type) ? { ...s, draft: withSpec(s.draft, s.draft.spec) } : null;
  } catch {
    return null;
  }
}

function CanvasNote({ text }: { text: string | null }) {
  return (
    <div className="grid h-full place-items-center px-6 text-center">
      {text ? (
        <p role="status" className="max-w-sm text-ui-md text-ink-2">
          {text}
        </p>
      ) : null}
    </div>
  );
}

/**
 * The 3D base for a spec, built here with the same generator the server uses: GLB bytes → content hash → object URL,
 * so the engine loads it like any stored garment. Rebuilt (debounced) when the spec changes; URLs are kept for the
 * last few designs (undo is instant) and revoked after that.
 */
function useGeneratedBase(spec: GarmentSpec) {
  const urls = useRef(new Map<string, string>());
  const [base, setBase] = useState<{ blobHash: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const key = JSON.stringify(spec);
  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const bytes = buildGarmentGlb(JSON.parse(key) as GarmentSpec);
        const blobHash = await sha256Hex(bytes);
        if (cancelled) return;
        const map = urls.current;
        if (!map.has(blobHash)) {
          map.set(blobHash, URL.createObjectURL(new Blob([bytes as BlobPart], { type: "model/gltf-binary" })));
          while (map.size > 8) {
            const [oldest, url] = map.entries().next().value as [string, string];
            map.delete(oldest);
            URL.revokeObjectURL(url);
          }
        }
        setFailed(false);
        setBase({ blobHash });
      } catch {
        if (!cancelled) setFailed(true);
      }
    }, 60);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [key]);
  useEffect(() => {
    const map = urls.current;
    return () => {
      for (const url of map.values()) URL.revokeObjectURL(url);
      map.clear();
    };
  }, []);
  const resolve = (hash: string) => urls.current.get(hash) ?? `/api/blobs/${hash}`;
  return { base, failed, resolve };
}

/** Below lg the options sit under the sticky canvas: sections scroll sideways ("sheet" layout), as in the phone studio. */
const NARROW = "(max-width: 1023.98px)";
function useNarrow() {
  return useSyncExternalStore(
    (notify) => {
      const mq = window.matchMedia(NARROW);
      mq.addEventListener("change", notify);
      return () => mq.removeEventListener("change", notify);
    },
    () => window.matchMedia(NARROW).matches,
    () => false,
  );
}

/** drawFlat is pure: cache drawings per spec + view so option thumbnails don't redraw on every render. */
const flatCache = new Map<string, ReturnType<typeof drawFlat>>();
function flatOf(spec: GarmentSpec, view: "front" | "back") {
  const key = `${view}:${JSON.stringify(spec)}`;
  let drawing = flatCache.get(key);
  if (!drawing) {
    drawing = drawFlat(spec, view);
    flatCache.set(key, drawing);
    if (flatCache.size > 400) flatCache.delete(flatCache.keys().next().value as string);
  }
  return drawing;
}

function Builder({ data, saved: raw }: { data: BuilderData; saved: string | null }) {
  const t = useTranslations("create");
  const tg = useTranslations("garment");
  const locale = useLocale() as "en" | "ru" | "uz";
  const router = useRouter();
  const restored = useMemo(() => parseSaved(raw), [raw]);

  const [draft, setDraft] = useState<DesignDraft>(() => restored?.draft ?? newDraft("jacket"));
  /** An AI proposal shown on the canvas before the designer keeps or discards it. */
  const [proposal, setProposal] = useState<DesignDraft | null>(null);
  const [stage, setStage] = useState<Stage>(restored?.stage ?? 1);
  const [region, setRegion] = useState<GarmentRegion | null>(null);
  const [view, setView] = useState<View>("3d");
  const [tab, setTab] = useState<Tab>("shape");
  const [title, setTitle] = useState(restored?.title ?? "");
  const [projectId, setProjectId] = useState<string>(data.projectId ?? data.projects[0]?.id ?? "new");
  const [projectTitle, setProjectTitle] = useState(data.brief?.open ? data.brief.title : t("defaults.project"));
  const [phase, setPhase] = useState<"idle" | "project" | "garment" | "open">("idle");
  const [error, setError] = useState<string | null>(null);
  const [viewerError, setViewerError] = useState<ViewportError | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const movedStage = useRef(false);

  const narrow = useNarrow();
  const history = useSpecHistory(draft.spec, (spec) => setDraft((d) => withSpec(d, spec)));
  const shown = proposal ?? draft;
  const { base, failed, resolve } = useGeneratedBase(shown.spec);

  useEffect(() => {
    if (movedStage.current) {
      window.scrollTo({ top: 0 });
      heading.current?.focus({ preventScroll: true });
    }
    movedStage.current = true;
  }, [stage]);

  useEffect(() => {
    if (phase === "open") return;
    const value: Saved = { draft, title, stage };
    window.sessionStorage.setItem(STORE, JSON.stringify(value));
  }, [draft, title, stage, phase]);

  const spec = draft.spec;
  const typeName = (type: GarmentType) => tg(`types.${type}`);
  const regionName = (r: GarmentRegion) => tg(`regions.${r}`);
  const pieceTitle = title.trim() || typeName(spec.type);
  const busy = phase !== "idle";

  // Fabric tab: the regions a fabric or colour goes on (the selected one, or the whole garment).
  const allFabric = fabricRegions(spec);
  // "Whole garment" is the outer shell. The lining and the edge trim (a chapan's jiyak, a contrast binding) keep their
  // own cloth unless picked by themselves.
  const shell = allFabric.filter((r) => r !== "lining" && r !== "trim");
  const targets: GarmentRegion[] = region && allFabric.includes(region) ? [region] : shell;
  const fabricId = sharedField(draft.look, targets, "material");
  const colour = sharedField(draft.look, targets, "color");
  const fabricNow = fabricId ? data.fabrics.find((f) => f.id === fabricId) : null;
  const tintable = targets.every((r) => {
    const id = draft.look[r]?.material;
    return !id || (data.fabrics.find((f) => f.id === id)?.tintable ?? true);
  });
  const colourName = (hex: string | null) => {
    if (!hex) return null;
    const known = BUILDER_COLOURS.find(([, h]) => h === hex);
    if (known) return t(`colours.${known[0]}`);
    return data.brief?.palette.find((p) => p.color.toLowerCase() === hex)?.name ?? hex.toUpperCase();
  };
  const setLook = (fn: (look: Look) => Look) => setDraft((d) => ({ ...d, look: lookFor(d.spec, fn(d.look)) }));

  /**
   * Region looks for the flats: the fabric's real albedo at its real size (tinted when it takes dye), or the chosen
   * colour; the option tiles use the colour only (uiws's mini flats).
   */
  const regionLook = useMemo(() => {
    const out: Partial<Record<GarmentRegion, RegionLook>> = {};
    for (const [r, o] of Object.entries(shown.look) as [GarmentRegion, Look[GarmentRegion]][]) {
      const fabric = o?.material ? data.fabrics.find((f) => f.id === o.material) : null;
      const color = o?.color ?? fabric?.defaults.color ?? null;
      // Library fabrics keep their albedo next to their thumbnail (public/library/materials/<id>/), as the engine loads it.
      const albedo = fabric?.thumbnail.endsWith("/thumbnail.webp") ? fabric.thumbnail.replace(/thumbnail\.webp$/, "baseColor.webp") : null;
      out[r] = {
        color,
        pattern: fabric && albedo ? { href: albedo, sizeCm: fabric.tileSizeCm, tint: fabric.tintable ? (o?.color ?? null) : null } : null,
      };
    }
    return out;
  }, [shown.look, data.fabrics]);

  function chooseType(type: GarmentType) {
    setProposal(null);
    setRegion(null);
    setDraft((d) => changeType(d, type));
    history.reset();
  }

  async function create() {
    if (busy) return;
    setError(null);
    let pid = projectId;
    if (pid === "new") {
      setPhase("project");
      const r = await requestJson<{ id: string }>("/api/projects", {
        method: "POST",
        body: {
          ...newProjectBody(projectTitle.trim() || t("defaults.project"), "", ["designer"]),
          ...(data.brief?.open ? { briefId: data.brief.id, visibility: "brief" as const } : {}),
        },
      });
      if (!r.ok || !r.data?.id) return fail(r.ok ? "unknown" : r.code);
      pid = r.data.id;
      setProjectId(pid);
    }
    setPhase("garment");
    const res = await requestJson<CreatedGarmentDesign>(`/api/projects/${encodeURIComponent(pid)}/garments`, {
      method: "POST",
      body: createInput(draft, pieceTitle),
    });
    if (!res.ok || !res.data?.designId) return fail(res.ok ? "unknown" : res.code);
    setPhase("open");
    window.sessionStorage.removeItem(STORE);
    router.push(`/projects/${encodeURIComponent(pid)}/atelier/${encodeURIComponent(res.data.designId)}`);
  }

  function fail(code: string) {
    setPhase("idle");
    setError(
      code === "network"
        ? "errors.network"
        : code === "garment_incompatible"
          ? "design.errors.incompatible"
          : code === "garment_build_failed"
            ? "design.errors.build"
            : ["forbidden", "capability_field", "not_found"].includes(code)
              ? "errors.forbidden"
              : ["state_invalid", "reference_invalid", "state_too_large", "invalid_input"].includes(code)
                ? "errors.invalid"
                : "errors.unknown",
    );
  }

  const stages: [Stage, string][] = [
    [1, t("design.steps.garment")],
    [2, t("design.steps.design")],
    [3, t("design.steps.save")],
  ];
  const next = stage < 3 ? stages[stage][1] : null;
  const signinHref = `/signin?next=${encodeURIComponent("/create")}`;
  const primary =
    stage < 3 ? (
      <Button variant="primary" size="lg" className="flex-1 lg:flex-none" onPress={() => setStage((s) => (s + 1) as Stage)} isDisabled={!!proposal}>
        {t("next", { step: next ?? "" })}
      </Button>
    ) : data.signedIn ? (
      <Button variant="primary" size="lg" className="flex-1 lg:flex-none" onPress={() => void create()} isPending={busy}>
        {t("design.save.create")}
      </Button>
    ) : (
      <Link href={signinHref} className={buttonStyles({ variant: "primary", size: "lg", className: "flex-1 lg:flex-none" })}>
        {t("save.signin")}
      </Link>
    );

  const selectedPart = region && stage === 2 ? partIdFor(shown.spec, region) : null;

  return (
    <main className="flex min-h-dvh flex-col bg-bg text-ink">
      <header className="sticky top-0 z-20 flex h-14 items-center gap-4 border-b border-line bg-bg/95 px-(--a-page-margin) backdrop-blur-sm">
        <Link href="/" className="hidden shrink-0 text-ink sm:inline-flex" aria-label="ATELIER 3D">
          <WordmarkMark height={14} decorative />
        </Link>
        <h1 className="sr-only text-ui-lg text-ink-2 sm:not-sr-only">{t("design.title")}</h1>
        <Stepper
          aria-label={t("design.steps.label")}
          steps={stages.map(([n, label]) => ({ id: String(n), label }))}
          current={String(stage)}
          onStepChange={(id) => setStage(Number(id) as Stage)}
          isDisabled={busy}
          className="mx-auto w-full max-w-md min-w-0"
        />
        <Link href={data.signedIn ? "/studio" : "/"} className="grid size-11 shrink-0 place-items-center rounded-pill text-ink-2 hover:bg-surface-2 hover:text-ink" aria-label={t("close")}>
          <Icon name="close" size={20} />
        </Link>
      </header>

      <div className="grid flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[auto_1fr] lg:grid-cols-[minmax(0,1.4fr)_minmax(400px,1fr)] lg:grid-rows-1">
        {/* The canvas: the live 3D garment or its flats; selecting a region opens its tools. */}
        <section className="sticky top-14 z-10 h-[42svh] min-h-[280px] min-w-0 bg-viewport shadow-[0_1px_0_var(--a-line)] lg:h-[calc(100dvh-3.5rem)] lg:shadow-none">
          <div className="pointer-events-none absolute inset-0 [background:radial-gradient(ellipse_50%_55%_at_50%_45%,var(--a-viewport-lift),transparent_75%)]" aria-hidden="true" />
          {view === "3d" ? (
            failed || viewerError ? (
              <CanvasNote text={t("design.viewer.failed")} />
            ) : base ? (
              <Viewport
                state={previewState(shown, base)}
                resolveBlobUrl={resolve}
                mode="navigate"
                selectedPartId={selectedPart}
                onSelectPart={(id) => {
                  const r = id ? regionOfPart(shown.spec, id) : null;
                  setRegion(r);
                  if (r && stage === 1) setStage(2);
                }}
                onError={setViewerError}
                className="absolute inset-0"
              />
            ) : (
              <CanvasNote text={null} />
            )
          ) : (
            <div className="absolute inset-0 grid place-items-center p-8 pt-16 lg:p-16">
              <FlatSvg
                drawing={flatOf(shown.spec, view)}
                selected={stage === 2 ? region : null}
                onSelect={(r) => {
                  setRegion(r);
                  if (stage === 1) setStage(2);
                }}
                look={regionLook}
                label={tg(`view.${view}`)}
                className="max-h-full max-w-[min(100%,560px)]"
              />
            </div>
          )}
          <div className="absolute top-3 left-3 z-10 flex items-center gap-2">
            <ViewSwitch
              aria-label={t("design.views")}
              items={(["3d", "front", "back"] as const).map((v) => ({ id: v, label: tg(`view.${v}`) }))}
              selectedKey={view}
              onSelectionChange={(v) => setView(v as View)}
            />
          </div>
          {stage === 2 ? (
            <div className="absolute top-3 right-3 z-10 flex gap-1">
              <IconButton label={tg("undo")} icon={<Icon name="undo" size={20} />} size="md" shortcut="mod+z" onPress={history.undo} isDisabled={!history.canUndo} />
              <IconButton label={tg("redo")} icon={<Icon name="redo" size={20} />} size="md" shortcut="mod+shift+z" onPress={history.redo} isDisabled={!history.canRedo} />
            </div>
          ) : null}
          {view === "3d" ? (
            <p className="pointer-events-none absolute inset-x-0 bottom-3 text-center text-ui-sm text-ink-3">{t("design.viewer.hint")}</p>
          ) : null}
        </section>

        <section className="flex min-w-0 flex-col gap-8 px-(--a-page-margin) pt-6 [--options-bleed:var(--a-page-margin)]">
          {stage === 1 ? (
            <div className="flex flex-col gap-6">
              <div className="flex flex-col gap-2">
                <h2 ref={heading} tabIndex={-1} className="font-display text-display-xs text-ink outline-none">{t("design.type.title")}</h2>
                <p className="text-ui-md text-ink-2">{t("design.type.hint")}</p>
              </div>
              <GarmentProposal
                briefId={data.brief?.id ?? null}
                signedIn={data.signedIn}
                onPreview={(s, look) => setProposal(withSpec({ ...draft, look }, s))}
                onKeep={(s, look) => {
                  const kept = withSpec({ ...draft, look }, s);
                  setProposal(null);
                  history.reset();
                  setDraft(kept);
                  setStage(2);
                }}
                onDiscard={() => setProposal(null)}
              />
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3">
                {GARMENT_TYPES.map((type) => {
                  const on = spec.type === type && !proposal;
                  return (
                    <button
                      key={type}
                      type="button"
                      aria-pressed={on}
                      onClick={() => chooseType(type)}
                      className={cx(
                        "group flex flex-col overflow-hidden rounded-sm border text-left outline-offset-2 focus-visible:outline-2 focus-visible:outline-focus",
                        on ? "border-ink" : "border-line hover:border-line-strong",
                      )}
                    >
                      <span className="block aspect-[4/5] bg-viewport p-4">
                        <FlatSvg drawing={flatOf(type === spec.type ? spec : newDraft(type).spec, "front")} className="h-full w-full" />
                      </span>
                      <span className="flex flex-col gap-0.5 p-3">
                        <span className="text-ui-lg text-ink">{typeName(type)}</span>
                        <span className="hidden text-ui-sm text-ink-3 sm:block">{tg(`typeHints.${type}`)}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="flex flex-wrap gap-x-5 gap-y-2 text-ui-sm">
                <Link href="/create?template=1" className="text-ink-2 underline underline-offset-4 hover:text-ink">
                  {t("design.type.template")}
                </Link>
                <Link
                  href={data.projectId ? `/projects/${encodeURIComponent(data.projectId)}?upload=1` : "/studio"}
                  className="text-ink-2 underline underline-offset-4 hover:text-ink"
                >
                  {t("design.type.import")}
                </Link>
              </p>
            </div>
          ) : null}

          {stage === 2 ? (
            <div className="flex flex-col gap-6">
              <div className="flex items-center justify-between gap-4">
                <h2 ref={heading} tabIndex={-1} className="font-display text-display-xs text-ink outline-none">{typeName(spec.type)}</h2>
                <ViewSwitch
                  aria-label={t("design.tabs")}
                  appearance="inline"
                  items={[
                    { id: "shape", label: t("design.shape") },
                    { id: "fabric", label: t("design.fabric") },
                  ]}
                  selectedKey={tab}
                  onSelectionChange={(v) => setTab(v as Tab)}
                />
              </div>

              {tab === "shape" ? (
                <GarmentOptions
                  spec={spec}
                  onChange={history.commit}
                  onPreview={history.preview}
                  region={region}
                  onRegionChange={setRegion}
                  layout={narrow ? "sheet" : "panel"}
                  draw={(s) => flatOf(s, "front")}
                  look={regionLook}
                />
              ) : (
                <div className="flex flex-col gap-7">
                  <fieldset className="flex min-w-0 flex-col gap-3">
                    <legend className="mb-3 text-ui-md font-medium text-ink-2">{t("design.regionsLabel")}</legend>
                    <p className="-mt-1 text-ui-sm text-ink-3">{t("design.regionHint")}</p>
                    <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 lg:flex-wrap lg:overflow-visible">
                      {([null, ...allFabric] as (GarmentRegion | null)[]).map((r) => (
                        <button
                          key={r ?? "all"}
                          type="button"
                          aria-pressed={(region && allFabric.includes(region) ? region : null) === r}
                          onClick={() => setRegion(r)}
                          className={cx(
                            "min-h-11 shrink-0 rounded-pill border px-4 text-ui-md whitespace-nowrap outline-offset-2 focus-visible:outline-2 focus-visible:outline-focus",
                            (region && allFabric.includes(region) ? region : null) === r ? "border-ink bg-ink text-ink-inverse" : "border-line text-ink-2 hover:border-line-strong",
                          )}
                        >
                          {r ? regionName(r) : t("design.whole")}
                        </button>
                      ))}
                    </div>
                  </fieldset>

                  <fieldset className="flex min-w-0 flex-col gap-3">
                    <legend className="mb-3 text-ui-md font-medium text-ink-2">
                      {t("style.fabric")}
                      {fabricNow ? <span className="font-normal text-ink"> · {fabricNow.name[locale] ?? fabricNow.name.en}</span> : null}
                    </legend>
                    <SwatchRail
                      label={t("style.fabric")}
                      labelHidden
                      showNames
                      nameLines={3}
                      size="md"
                      items={data.fabrics.map((f) => ({ id: f.id, name: f.name[locale] ?? f.name.en, src: f.thumbnail, color: f.defaults.color, tint: f.tintable ? (NATURAL_COLOURS[f.id] ?? null) : null }))}
                      selectedKey={fabricId}
                      onSelectionChange={(id) => {
                        const f = data.fabrics.find((x) => x.id === id);
                        if (f) setLook((look) => applyFabricToLook(look, targets, f, NATURAL_COLOURS[f.id]));
                      }}
                    />
                  </fieldset>

                  <fieldset className="flex min-w-0 flex-col gap-3" disabled={!tintable}>
                    <legend className="mb-3 text-ui-md font-medium text-ink-2">
                      {t("style.colour")}
                      {colour ? <span className="font-normal text-ink"> · {colourName(colour)}</span> : null}
                    </legend>
                    {!tintable ? <p className="text-ui-sm text-ink-3">{t("design.printed")}</p> : null}
                    {data.brief && data.brief.palette.length > 0 ? (
                      <div className="flex flex-col gap-2">
                        <p className="text-ui-sm text-ink-2">{t("style.palette", { house: data.brief.house })}</p>
                        <SwatchRail
                          label={t("style.palette", { house: data.brief.house })}
                          labelHidden
                          items={data.brief.palette.map((p) => ({ id: p.color.toLowerCase(), name: p.name ?? p.color, color: p.color, isDisabled: !tintable }))}
                          selectedKey={colour}
                          onSelectionChange={(hex) => setLook((look) => setRegions(look, targets, { color: hex.toLowerCase() }))}
                        />
                      </div>
                    ) : null}
                    <SwatchRail
                      label={t("style.colour")}
                      labelHidden
                      items={BUILDER_COLOURS.map(([key, hex]) => ({ id: hex, name: t(`colours.${key}`), color: hex, isDisabled: !tintable }))}
                      selectedKey={colour}
                      onSelectionChange={(hex) => setLook((look) => setRegions(look, targets, { color: hex.toLowerCase() }))}
                    />
                    <ColorSwatchButton
                      label={t("style.custom")}
                      labelPosition="side"
                      value={colour ?? "#c9bba4"}
                      isDisabled={!tintable}
                      onChangeEnd={(hex) => setLook((look) => setRegions(look, targets, { color: hex.toLowerCase() }))}
                    />
                  </fieldset>
                </div>
              )}
            </div>
          ) : null}

          {stage === 3 ? (
            <div className="flex flex-col gap-6">
              <h2 ref={heading} tabIndex={-1} className="font-display text-display-xs text-ink outline-none">{t("design.save.title")}</h2>
              <TextField label={t("save.name")} value={title} onChange={setTitle} placeholder={t("save.namePlaceholder")} maxLength={120} isDisabled={busy} />
              {data.signedIn ? (
                <>
                  <Select label={t("save.project")} selectedKey={projectId} onSelectionChange={(k) => setProjectId(String(k))} isDisabled={busy}>
                    {[
                      ...data.projects.map((p) => (
                        <SelectItem key={p.id} id={p.id}>
                          {p.title}
                        </SelectItem>
                      )),
                      <SelectItem key="new" id="new">
                        {t("save.newProject")}
                      </SelectItem>,
                    ]}
                  </Select>
                  {projectId === "new" ? (
                    <TextField label={t("save.projectName")} value={projectTitle} onChange={setProjectTitle} maxLength={120} isDisabled={busy} />
                  ) : null}
                </>
              ) : (
                <p className="text-ui-md text-ink-2">{t("save.signinHint")}</p>
              )}
              <p className="text-ui-sm text-ink-3">{t("design.save.honesty")}</p>
              <p role="status" aria-live="polite" className="min-h-5 text-ui-md text-ink-2">
                {phase !== "idle" ? t(`design.phase.${phase}`) : ""}
              </p>
              {error ? (
                <p role="alert" className="text-ui-md text-danger">
                  {t(error)}
                </p>
              ) : null}
            </div>
          ) : null}

          <ActionBar className="mt-auto -mx-(--a-page-margin) lg:mx-0">
            {stage > 1 ? (
              <Button variant="secondary" size="lg" onPress={() => setStage((s) => (s - 1) as Stage)} isDisabled={busy}>
                {t("back")}
              </Button>
            ) : null}
            {primary}
          </ActionBar>
        </section>
      </div>
    </main>
  );
}
