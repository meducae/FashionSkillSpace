"use client";
/**
 * The garment builder (D-022, /create): choose a library pattern, style it part by part on the live 3D garment, then
 * create it as a piece whose first version is exactly what was built, and continue in the studio. The work survives a
 * refresh and a sign-in round trip (sessionStorage), so nothing a person styled is ever lost before it is saved.
 */
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { AssetManifest } from "@/contracts/asset";
import type { DesignState } from "@/contracts/design-state";
import type { AtelierViewportProps, ViewportError } from "@/contracts/viewport";
import { Icon } from "@/icons";
import { Wordmark as WordmarkMark } from "@/icons/wordmark";
import { requestJson } from "@/features/shell/api-client";
import { newProjectBody } from "@/features/studio/new-project-body";
import { displayPartName } from "@/features/workspace/data/part-name";
import { usePartNames } from "@/features/workspace/data/usePartNames";
import { ActionBar, Button, buttonStyles, ColorSwatchButton, cx, Select, SelectItem, Stepper, SwatchRail, TextField } from "@/ui";
import {
  canTint,
  currentColour,
  currentFabric,
  hasAccessory,
  initialStateFor,
  PLAIN_FABRIC_ID,
  printedOriginals,
  targetParts,
  withLinked,
  toggleAccessory,
  withColour,
  withFabric,
  type PartTarget,
} from "./logic";
import { ColourStorySuggestions } from "@/features/ai/components/colour-story";
import { BUILDER_COLOURS, NATURAL_COLOURS } from "./colours";
import type { BuilderData, BuilderGarment } from "./types";

const Viewport = dynamic<AtelierViewportProps>(() => import("@/three/viewport").then((m) => m.AtelierViewport), {
  ssr: false,
  loading: () => <StageNote kind="loading" />,
});

const STORE = "atelier.create.v1";
type Stage = 1 | 2 | 3;
interface Saved {
  garmentId: string;
  state: DesignState;
  title: string;
  stage: Stage;
}

function StageNote({ kind }: { kind: "loading" | "unavailable" }) {
  const t = useTranslations("create.viewer");
  return (
    <div className="grid h-full place-items-center px-6 text-center">
      <p role="status" className="text-ui-md text-ink-2">
        {t(kind)}
      </p>
    </div>
  );
}

/* sessionStorage as an external store: read during render, never in an effect (no flash of the wrong garment). */
const noop = () => () => undefined;
const readSaved = () => (typeof window === "undefined" ? null : window.sessionStorage.getItem(STORE));

export function GarmentBuilder({ data }: { data: BuilderData }) {
  const saved = useSyncExternalStore(noop, readSaved, () => null);
  // Remount once the saved work is known, so the builder starts from it instead of from the defaults.
  return <Builder key={saved ? "restored" : "fresh"} data={data} saved={saved} />;
}

function parseSaved(raw: string | null, data: BuilderData): Saved | null {
  if (!raw) return null;
  try {
    const s = JSON.parse(raw) as Saved;
    const g = data.garments.find((x) => x.id === s.garmentId);
    return g && s.state?.base?.assetId === g.assetId ? s : null;
  } catch {
    return null;
  }
}

/** The garment's starting state, with the fabric and colour handed over from the landing preview, if any. */
function handedOff(g: BuilderGarment, data: BuilderData): DesignState {
  let state = initialStateFor(g);
  const all = g.manifest.parts.map((p) => p.id);
  const fabric = data.fabricId ? data.fabrics.find((f) => f.id === data.fabricId) : null;
  if (fabric && g.id === data.garmentId) state = withFabric(state, all, fabric);
  if (data.colour && g.id === data.garmentId && canTint(state, all, data.fabrics)) state = withColour(state, all, data.colour);
  return state;
}

function Builder({ data, saved: raw }: { data: BuilderData; saved: string | null }) {
  const t = useTranslations("create");
  const locale = useLocale() as "en" | "ru" | "uz";
  const router = useRouter();
  const partNames = usePartNames();
  const restored = useMemo(() => parseSaved(raw, data), [raw, data]);

  const first = data.garments.find((g) => g.id === (restored?.garmentId ?? data.garmentId)) ?? data.garments[0] ?? null;
  const [garmentId, setGarmentId] = useState<string | null>(first?.id ?? null);
  const [state, setState] = useState<DesignState | null>(() => restored?.state ?? (first ? handedOff(first, data) : null));
  const [stage, setStage] = useState<Stage>(restored?.stage ?? (data.garmentId ? 2 : 1));
  const [target, setTarget] = useState<PartTarget>("all");
  /** Parts styled on their own: a linked part (the shirt's front panel) stops following its lead part. */
  const [own, setOwn] = useState<ReadonlySet<string>>(() => new Set());
  /** A colour just put a plain fabric on a printed original part: say so, once. */
  const [plainNote, setPlainNote] = useState(false);
  const [title, setTitle] = useState(restored?.title ?? "");
  const [projectId, setProjectId] = useState<string>(data.projectId ?? data.projects[0]?.id ?? "new");
  // Started from a brief: a new project is that brief's project and carries its name by default.
  const [projectTitle, setProjectTitle] = useState(data.brief?.open ? data.brief.title : t("defaults.project"));
  const [phase, setPhase] = useState<"idle" | "project" | "piece" | "open">("idle");
  const [error, setError] = useState<string | null>(null);
  const [viewerError, setViewerError] = useState<ViewportError | null>(null);
  /** A look being previewed on the live garment (AI colour story): shown, never saved until it is kept. */
  const [preview, setPreview] = useState<DesignState | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const movedStage = useRef(false);

  const garment = data.garments.find((g) => g.id === garmentId) ?? null;
  const name = (g: BuilderGarment) => g.name[locale] ?? g.name.en;

  // A new stage takes keyboard and screen-reader focus to its heading (not on first render).
  useEffect(() => {
    if (movedStage.current) {
      window.scrollTo({ top: 0 });
      heading.current?.focus({ preventScroll: true });
    }
    movedStage.current = true;
  }, [stage]);

  // Keep the work across a refresh or a sign-in round trip (cleared once the piece exists).
  useEffect(() => {
    if (!garment || !state || phase === "open") return;
    const value: Saved = { garmentId: garment.id, state, title, stage };
    window.sessionStorage.setItem(STORE, JSON.stringify(value));
  }, [garment, state, title, stage, phase]);

  if (!garment || !state) {
    return (
      <main className="grid min-h-dvh place-items-center bg-bg px-6 text-center">
        <p className="text-body-lg text-ink-2">{t("garment.empty")}</p>
      </main>
    );
  }

  const parts = target === "all" ? targetParts(garment, "all") : withLinked(garment, [target], own);
  const markOwn = () => {
    if (target !== "all" && !own.has(target)) setOwn(new Set([...own, target]));
  };
  const plain = data.fabrics.find((f) => f.id === PLAIN_FABRIC_ID) ?? null;
  /** A colour on a printed original part would tint its print: put the plain fabric on first, and say so. */
  const applyColour = (hex: string) => {
    markOwn();
    const printed = plain ? printedOriginals(garment, state, parts) : [];
    setPlainNote(printed.length > 0);
    setState((s) => {
      if (!s) return s;
      const withPlain = printed.length > 0 && plain ? withFabric(s, printed, plain) : s;
      return withColour(withPlain, parts, hex);
    });
  };
  const colourName = (hex: string | null) => {
    if (!hex) return null;
    const known = BUILDER_COLOURS.find(([, h]) => h === hex);
    if (known) return t(`colours.${known[0]}`);
    return data.brief?.palette.find((p) => p.color.toLowerCase() === hex)?.name ?? hex.toUpperCase();
  };
  const fabricId = currentFabric(state, parts);
  const colour = currentColour(state, parts);
  const tintable = canTint(state, parts, data.fabrics);
  const fabricNow = fabricId ? data.fabrics.find((f) => f.id === fabricId) : null;
  const fabricLabel = fabricNow ? (fabricNow.name[locale] ?? fabricNow.name.en) : null;
  const partLabel = (id: string) => {
    const p = garment.manifest.parts.find((x) => x.id === id);
    return displayPartName(p?.name, id, partNames);
  };
  const typeName = t.has(`types.${garment.category}`) ? t(`types.${garment.category}`) : name(garment);
  const pieceTitle = title.trim() || typeName;
  const busy = phase !== "idle";

  function chooseGarment(g: BuilderGarment) {
    if (g.id === garmentId) return;
    setGarmentId(g.id);
    setState(initialStateFor(g));
    setPreview(null);
    setTarget("all");
    setOwn(new Set());
    setPlainNote(false);
  }

  async function create() {
    if (!garment || !state || busy) return;
    setError(null);
    let pid = projectId;
    if (pid === "new") {
      setPhase("project");
      const r = await requestJson<{ id: string }>("/api/projects", {
        method: "POST",
        body: { ...newProjectBody(projectTitle.trim() || t("defaults.project"), "", ["designer"]), ...(data.brief?.open ? { briefId: data.brief.id, visibility: "brief" as const } : {}) },
      });
      if (!r.ok || !r.data?.id) return fail(r.ok ? "unknown" : r.code);
      pid = r.data.id;
      setProjectId(pid);
    }
    setPhase("piece");
    const res = await requestJson<{ id: string }>(`/api/projects/${encodeURIComponent(pid)}/designs`, {
      method: "POST",
      body: { title: pieceTitle, category: garment.category, assetId: garment.assetId, state },
    });
    if (!res.ok || !res.data?.id) return fail(res.ok ? "unknown" : res.code);
    setPhase("open");
    window.sessionStorage.removeItem(STORE);
    router.push(`/projects/${encodeURIComponent(pid)}/atelier/${encodeURIComponent(res.data.id)}`);
  }

  function fail(code: string) {
    setPhase("idle");
    setError(
      code === "network"
        ? "network"
        : ["forbidden", "capability_field", "not_found"].includes(code)
          ? "forbidden"
          : ["state_invalid", "reference_invalid", "state_too_large", "invalid_input"].includes(code)
            ? "invalid"
            : "unknown",
    );
  }

  const stages: [Stage, string][] = [
    [1, t("steps.garment")],
    [2, t("steps.style")],
    [3, t("steps.save")],
  ];
  const next = stage < 3 ? stages[stage][1] : null;
  // /create is the design builder; the template flow lives at /create?template=1 (come back to it after signing in).
  const signinHref = `/signin?next=${encodeURIComponent("/create?template=1")}`;

  const primary =
    stage < 3 ? (
      <Button variant="primary" size="lg" className="flex-1 lg:flex-none" onPress={() => setStage((s) => (s + 1) as Stage)}>
        {t("next", { step: next ?? "" })}
      </Button>
    ) : data.signedIn ? (
      <Button variant="primary" size="lg" className="flex-1 lg:flex-none" onPress={() => void create()} isPending={busy}>
        {t("save.create")}
      </Button>
    ) : (
      <Link href={signinHref} className={buttonStyles({ variant: "primary", size: "lg", className: "flex-1 lg:flex-none" })}>
        {t("save.signin")}
      </Link>
    );

  return (
    <main className="flex min-h-dvh flex-col bg-bg text-ink">
      {/* Top bar: where you are, the three stages, a way out. */}
      <header className="sticky top-0 z-20 flex h-14 items-center gap-4 border-b border-line bg-bg/95 px-(--a-page-margin) backdrop-blur-sm">
        <Link href="/" className="hidden shrink-0 text-ink sm:inline-flex" aria-label="ATELIER 3D">
          <WordmarkMark height={14} decorative />
        </Link>
        <h1 className="sr-only text-ui-lg text-ink-2 sm:not-sr-only">{t("title")}</h1>
        <Stepper
          aria-label={t("steps.label")}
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

      <div className="grid flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[auto_1fr] lg:grid-cols-[minmax(0,1.4fr)_minmax(380px,1fr)] lg:grid-rows-1">
        {/* The live garment: the real engine on the configured state; tap a part to style it. */}
        <section className="sticky top-14 z-10 h-[40svh] min-h-[260px] min-w-0 bg-viewport shadow-[0_1px_0_var(--a-line)] lg:h-[calc(100dvh-3.5rem)] lg:shadow-none">
          <div className="pointer-events-none absolute inset-0 [background:radial-gradient(ellipse_50%_55%_at_50%_45%,var(--a-viewport-lift),transparent_75%)]" aria-hidden="true" />
          {viewerError ? (
            <StageNote kind="unavailable" />
          ) : (
            <Viewport
              state={preview ?? state}
              manifest={garment.manifest as AssetManifest}
              resolveBlobUrl={(h) => `/api/blobs/${h}`}
              mode="navigate"
              selectedPartId={target === "all" || stage === 3 ? null : target}
              onSelectPart={(id) => {
                setTarget(id ?? "all");
                if (id && stage === 1) setStage(2);
              }}
              onError={setViewerError}
              className="absolute inset-0"
            />
          )}
          <p className="pointer-events-none absolute inset-x-0 bottom-3 text-center text-ui-sm text-ink-3">{t("viewer.hint")}</p>
        </section>

        {/* The stages: one decision at a time. */}
        <section className="flex min-w-0 flex-col gap-8 px-(--a-page-margin) pt-6">
          {stage === 1 ? (
            <div className="flex flex-col gap-5">
              <h2 ref={heading} tabIndex={-1} className="font-display text-display-xs text-ink outline-none">{t("garment.title")}</h2>
              <div className="grid grid-cols-3 gap-3">
                {data.garments.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    aria-pressed={g.id === garmentId}
                    onClick={() => chooseGarment(g)}
                    className={cx(
                      "group flex flex-col overflow-hidden rounded-sm border text-left outline-offset-2 focus-visible:outline-2 focus-visible:outline-focus",
                      g.id === garmentId ? "border-ink" : "border-line hover:border-line-strong",
                    )}
                  >
                    <span className="block aspect-square overflow-hidden bg-viewport">
                      {g.thumbnail ? (
                        // eslint-disable-next-line @next/next/no-img-element -- library render, already sized
                        <img src={g.thumbnail} alt="" className="h-full w-full object-cover transition-transform duration-(--a-dur-3) group-hover:scale-[1.03]" />
                      ) : null}
                    </span>
                    <span className="flex flex-col gap-0.5 p-3">
                      <span className="text-ui-lg text-ink">{name(g)}</span>
                      <span className="hidden text-ui-sm text-ink-3 sm:block">{t("garment.parts", { count: g.manifest.parts.length })}</span>
                    </span>
                  </button>
                ))}
              </div>
              <p className="text-ui-sm text-ink-3">
                {t("garment.own")}{" "}
                {(() => {
                  const project = data.projects.find((p) => p.id === data.projectId);
                  return (
                    <Link
                      href={project ? `/projects/${encodeURIComponent(project.id)}?upload=1` : "/studio"}
                      className="text-ink-2 underline underline-offset-4 hover:text-ink"
                    >
                      {project ? t("garment.ownLinkProject", { project: project.title }) : t("garment.ownLink")}
                    </Link>
                  );
                })()}
              </p>
            </div>
          ) : null}

          {stage === 2 ? (
            <div className="flex flex-col gap-7">
              <div className="flex items-baseline justify-between gap-4">
                <h2 ref={heading} tabIndex={-1} className="font-display text-display-xs text-ink outline-none">{t("style.title")}</h2>
                <button
                  type="button"
                  className="min-h-11 text-ui-md text-ink-3 underline-offset-4 hover:text-ink hover:underline"
                  onClick={() => {
                    setState(initialStateFor(garment));
                    setTarget("all");
                  }}
                >
                  {t("style.startOver")}
                </button>
              </div>

              <fieldset className="flex min-w-0 flex-col gap-3">
                <legend className="mb-3 text-ui-md font-medium text-ink-2">{t("style.parts")}</legend>
                <p className="-mt-1 text-ui-sm text-ink-3">{t("style.hint")}</p>
                <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 lg:flex-wrap lg:overflow-visible">
                  {(["all", ...garment.manifest.parts.map((p) => p.id)] as PartTarget[]).map((id) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={target === id}
                      onClick={() => setTarget(id)}
                      className={cx(
                        "min-h-11 shrink-0 rounded-pill border px-4 text-ui-md whitespace-nowrap outline-offset-2 focus-visible:outline-2 focus-visible:outline-focus",
                        target === id ? "border-ink bg-ink text-ink-inverse" : "border-line text-ink-2 hover:border-line-strong",
                      )}
                    >
                      {id === "all" ? t("style.whole") : partLabel(id)}
                    </button>
                  ))}
                </div>
              </fieldset>

              <ColourStorySuggestions
                garment={{ id: garment.id, parts: garment.manifest.parts }}
                state={state}
                briefId={data.brief?.id ?? null}
                partLabel={partLabel}
                signedIn={data.signedIn}
                onPreview={setPreview}
                onKeep={(s) => {
                  setPreview(null);
                  setState(s);
                }}
              />

              <fieldset className="flex min-w-0 flex-col gap-3">
                <legend className="mb-3 text-ui-md font-medium text-ink-2">
                  {t("style.fabric")}
                  {fabricLabel ? <span className="font-normal text-ink"> · {fabricLabel}</span> : null}
                </legend>
                <SwatchRail
                  label={t("style.fabric")}
                  labelHidden
                  showNames
                  nameLines={3}
                  size="md"
                  items={data.fabrics.map((f) => ({
                    id: f.id,
                    name: f.name[locale] ?? f.name.en,
                    src: f.thumbnail,
                    color: f.defaults.color,
                    // Each fabric in its own look (a "Blue linen" swatch stays blue); the colour row sets the colour.
                    tint: f.tintable ? (NATURAL_COLOURS[f.id] ?? null) : null,
                  }))}
                  selectedKey={fabricId}
                  onSelectionChange={(id) => {
                    const f = data.fabrics.find((x) => x.id === id);
                    if (!f) return;
                    markOwn();
                    setPlainNote(false);
                    setState((s) => {
                      if (!s) return s;
                      const next = withFabric(s, parts, f);
                      const natural = f.tintable ? NATURAL_COLOURS[f.id] : undefined;
                      const bare = natural ? parts.filter((id) => !next.parts[id]?.color) : [];
                      return bare.length && natural ? withColour(next, bare, natural) : next;
                    });
                  }}
                />
              </fieldset>

              <fieldset className="flex min-w-0 flex-col gap-3" disabled={!tintable}>
                <legend className="mb-3 text-ui-md font-medium text-ink-2">
                  {t("style.colour")}
                  {colour ? <span className="font-normal text-ink"> · {colourName(colour)}</span> : null}
                </legend>
                {plainNote && tintable ? <p className="text-ui-sm text-ink-2">{t("style.plain")}</p> : null}
                {!tintable ? <p className="text-ui-sm text-ink-3">{t("style.printed")}</p> : null}
                {data.brief && data.brief.palette.length > 0 ? (
                  <div className="flex flex-col gap-2">
                    <p className="text-ui-sm text-ink-2">{t("style.palette", { house: data.brief.house })}</p>
                    <SwatchRail
                      label={t("style.palette", { house: data.brief.house })}
                      labelHidden
                      items={data.brief.palette.map((p) => ({ id: p.color.toLowerCase(), name: p.name ?? p.color, color: p.color, isDisabled: !tintable }))}
                      selectedKey={colour}
                      onSelectionChange={applyColour}
                    />
                  </div>
                ) : null}
                <SwatchRail
                  label={t("style.colour")}
                  labelHidden
                  items={BUILDER_COLOURS.map(([key, hex]) => ({ id: hex, name: t(`colours.${key}`), color: hex, isDisabled: !tintable }))}
                  selectedKey={colour}
                  onSelectionChange={applyColour}
                />
                <ColorSwatchButton
                  label={t("style.custom")}
                  labelPosition="side"
                  value={colour ?? "#c9bba4"}
                  isDisabled={!tintable}
                  onChangeEnd={applyColour}
                />
              </fieldset>

              {data.accessories.length > 0 ? (
                <fieldset className="flex min-w-0 flex-col gap-3">
                  <legend className="mb-3 text-ui-md font-medium text-ink-2">{t("style.accessories")}</legend>
                  <div className="grid grid-cols-3 gap-3">
                    {data.accessories.map((a) => {
                      const on = hasAccessory(state, a);
                      const label = a.name[locale] ?? a.name.en;
                      return (
                        <button
                          key={a.id}
                          type="button"
                          aria-pressed={on}
                          aria-label={on ? t("style.remove", { name: label }) : t("style.add", { name: label })}
                          onClick={() => setState((s) => (s ? toggleAccessory(s, garment, a, data.accessories) : s))}
                          className={cx(
                            "flex min-h-11 flex-col items-center gap-1 rounded-sm border p-2 outline-offset-2 focus-visible:outline-2 focus-visible:outline-focus",
                            on ? "border-ink" : "border-line hover:border-line-strong",
                          )}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element -- accessory render from the library */}
                          <img src={a.thumbnail} alt="" className="aspect-square w-full object-contain" />
                          <span className="text-ui-sm text-ink-2">{label}</span>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              ) : null}
            </div>
          ) : null}

          {stage === 3 ? (
            <div className="flex flex-col gap-6">
              <h2 ref={heading} tabIndex={-1} className="font-display text-display-xs text-ink outline-none">{t("save.title")}</h2>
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
              <p className="text-ui-sm text-ink-3">{t("save.honesty")}</p>
              <p role="status" aria-live="polite" className="min-h-5 text-ui-md text-ink-2">
                {phase !== "idle" ? t(`phase.${phase}`) : ""}
              </p>
              {error ? (
                <p role="alert" className="text-ui-md text-danger">
                  {t(`errors.${error}`)}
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
