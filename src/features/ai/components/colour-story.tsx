"use client";
/**
 * AI colour stories inside the garment builder (/create, D-022 · UX brief §11). One click asks for 2–3 short options of
 * library fabrics and colours for the garment being styled. Each option is shown as swatches with one line of reasoning:
 * Preview puts it on the live 3D garment (nothing changes until Keep), Keep applies it (Undo puts the previous look back).
 * Nothing is saved until the person creates the piece. Signed-out visitors get one quiet line to sign in. OWNER: atelier-ai.
 */
import { usePathname, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ColourStory } from "@/contracts/ai";
import type { DesignState } from "@/contracts/design-state";
import { applyFabric, setPartFields } from "@/features/workspace/state/edits";
import { Icon } from "@/icons";
import { Button, Link, cx, toast } from "@/ui";
import type { AiContextSummary, AiRunDetail } from "../api-types";
import { UNAVAILABLE_CODES, useAiHealth, useAiRun } from "../hooks";
import { effectiveLook } from "../logic/looks";
import { isTerminal } from "../run-update";
import { AiRequestError, useAiSource } from "../source";
import { LookTile } from "./cd-suggestions";
import { AiMark, AiUnavailable, DroppedItems, LiveRunStatus, RunErrorLine, RunMeta, TestDoubleBanner } from "./parts";

export interface ColourStorySuggestionsProps {
  /** The base garment being styled: its library id and its parts (the manifest's). */
  garment: { id: string; parts: readonly { id: string; name?: string | null; baseColor?: string | null }[] };
  /** The current, unsaved look. */
  state: DesignState;
  /** Started from a brief: its palette leads the stories. */
  briefId?: string | null;
  /** The builder's localized part names ("Front panel"); default: the garment's own part names. */
  partLabel?: (partId: string) => string;
  signedIn: boolean;
  /** Show this look on the live garment (null = the current look again). */
  onPreview: (state: DesignState | null) => void;
  /** Apply this look to the builder (Keep, or Undo with the previous look). */
  onKeep: (state: DesignState) => void;
  /** Show this run for the current garment until the person asks for new stories (specimen, restored work). */
  initialRunId?: string | null;
  className?: string;
}

type Option = ColourStory["options"][number];
type StorySummary = Extract<AiContextSummary, { kind: "colour_story" }>;

/** The look an option produces on top of the current one (the builder's own edit functions). */
export function applyOption(state: DesignState, option: Option, info: Pick<StorySummary, "fabricInfo" | "colourInfo">): DesignState {
  let next = state;
  for (const p of option.parts) {
    const fabric = p.fabricId ? info.fabricInfo[p.fabricId] : undefined;
    if (p.fabricId && fabric) next = applyFabric(next, [p.partId], { id: p.fabricId, tintable: fabric.tintable });
    const colour = p.colourId ? info.colourInfo[p.colourId] : undefined;
    if (colour) next = setPartFields(next, p.partId, { color: colour.hex.toLowerCase() });
  }
  return next;
}

export function ColourStorySuggestions(props: ColourStorySuggestionsProps) {
  // Signed out: one quiet line, and no AI hook mounts, so the page never probes /api/ai/health (401 for visitors).
  return props.signedIn ? <StoryPanel {...props} /> : <SignInLine className={props.className} />;
}

export function SignInLine({ className }: { className?: string }) {
  const t = useTranslations("ai.story");
  const pathname = usePathname();
  const search = useSearchParams();
  const query = search.toString();
  const next = `${pathname}${query ? `?${query}` : ""}`;
  return (
    <p className={cx("m-0 flex items-center gap-2 text-ui-sm text-ink-3", className)}>
      <AiMark />
      <Link href={`/signin?next=${encodeURIComponent(next)}`} variant="quiet">
        {t("signin")}
      </Link>
    </p>
  );
}

function StoryPanel({ garment, state, briefId, partLabel, onPreview, onKeep, initialRunId, className }: ColourStorySuggestionsProps) {
  const t = useTranslations("ai.story");
  const tc = useTranslations("create.colours");
  const tStatus = useTranslations("ai.status");
  const source = useAiSource();
  const health = useAiHealth();

  // The run belongs to the garment it was asked for; another garment starts fresh.
  const [run, setRun] = useState<{ garmentId: string; id: string; seed: AiRunDetail | null } | null>(null);
  const current = run ? (run.garmentId === garment.id ? run : null) : initialRunId ? { garmentId: garment.id, id: initialRunId, seed: null } : null;
  const { detail, refresh } = useAiRun(current?.id ?? null, current?.seed ?? null);
  const dto = detail?.run ?? null;
  const active = !!dto && !isTerminal(dto.status);
  const summary = detail?.context?.kind === "colour_story" ? (detail.context as StorySummary) : null;
  const story = dto?.status === "succeeded" ? (dto.output as ColourStory | null) : null;

  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const [previewing, setPreviewing] = useState<string | null>(null);
  const [kept, setKept] = useState<{ optionId: string; before: DesignState } | null>(null);

  // Preview follows the look: if the person keeps styling while previewing, the preview is recomputed on top of it.
  const onPreviewRef = useRef(onPreview);
  useEffect(() => {
    onPreviewRef.current = onPreview;
  }, [onPreview]);
  const option = (id: string | null) => story?.options.find((o) => o.id === id) ?? null;
  useEffect(() => {
    const o = previewing && story && summary ? story.options.find((x) => x.id === previewing) : null;
    onPreviewRef.current(o && summary ? applyOption(state, o, summary) : null);
  }, [previewing, story, summary, state]);
  useEffect(() => () => onPreviewRef.current(null), []);

  const start = useCallback(async () => {
    setStarting(true);
    setStartError(null);
    setPreviewing(null);
    setKept(null);
    try {
      const started = await source.start({ kind: "colour_story", garmentId: garment.id, state, briefId: briefId ?? undefined });
      setRun({ garmentId: garment.id, id: started.run.id, seed: started });
    } catch (err) {
      const e = err instanceof AiRequestError ? err : null;
      if (e && UNAVAILABLE_CODES.has(e.code)) health.markUnavailable(e.code, e.retryAt);
      else setStartError(e?.code ?? "unknown");
    } finally {
      setStarting(false);
    }
  }, [source, garment.id, state, briefId, health]);

  const [cancelling, setCancelling] = useState(false);
  const cancel = useCallback(async () => {
    if (!dto) return;
    setCancelling(true);
    try {
      await source.cancel(dto.id);
      await refresh();
    } finally {
      setCancelling(false);
    }
  }, [dto, source, refresh]);

  const partName = useMemo(() => {
    const names = new Map(garment.parts.map((p) => [p.id, p.name || p.id]));
    return (id: string) => partLabel?.(id) ?? summary?.partNames[id] ?? names.get(id) ?? id;
  }, [garment.parts, summary, partLabel]);
  const colourName = (id: string | null) => {
    if (!id || !summary) return null;
    const c = summary.colourInfo[id];
    if (!c) return null;
    return c.source === "builder" ? tc(id as never) : (c.name ?? c.hex.toUpperCase());
  };

  const unavailable = health.status === "unavailable" || health.status === "error";

  return (
    <section aria-label={t("title")} className={cx("flex min-w-0 flex-col gap-3", className)}>
      <div className="flex flex-wrap items-center gap-2">
        <AiMark />
        <span className="text-ui-md text-ink">{t("title")}</span>
        {!active && !unavailable ? (
          <Button size="sm" variant={story ? "quiet" : "secondary"} icon={<Icon name="ai" className={story ? "text-ai" : undefined} />} onPress={start} isPending={starting} className="ml-auto">
            {story ? t("again") : t("suggest")}
          </Button>
        ) : null}
      </div>

      {unavailable ? <AiUnavailable reason={health.reason} retryAt={health.retryAt} onCheck={() => void health.refresh()} checking={health.checking} /> : null}
      {startError ? <RunErrorLine code={startError} /> : null}
      {dto && active ? <LiveRunStatus run={dto} label={t("live")} onCancel={cancel} cancelling={cancelling} /> : null}
      {dto && dto.status === "failed" && dto.error ? <RunErrorLine code={dto.error.code} retryAt={detail?.retryAt} /> : null}

      {story && dto && summary ? (
        <div className="flex flex-col gap-2.5">
          <TestDoubleBanner model={dto.model} />
          {summary.brief ? <p className="m-0 text-ui-sm text-ink-3">{t("fromBrief", { house: summary.brief.house })}</p> : null}
          {story.options.length === 0 ? <p className="m-0 text-ui-sm text-ink-3">{t("none")}</p> : null}
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {story.options.map((o) => {
              const isPreviewing = previewing === o.id;
              const isKept = kept?.optionId === o.id;
              return (
                <li
                  key={o.id}
                  className={cx(
                    "flex flex-col gap-2 rounded-surface bg-surface-2 p-3 transition-shadow duration-(--a-dur-2) ease-atelier-out",
                    isPreviewing && "ring-1 ring-ai",
                  )}
                >
                  <div className="flex items-start gap-3">
                    <span className="flex shrink-0 -space-x-2">
                      {o.parts.map((p) => {
                        const now = state.parts[p.partId] ?? null;
                        const part = garment.parts.find((x) => x.id === p.partId);
                        const after = effectiveLook(
                          {
                            ...(now ?? {}),
                            ...(p.fabricId ? { material: p.fabricId } : {}),
                            ...(p.colourId && summary.colourInfo[p.colourId] ? { color: summary.colourInfo[p.colourId].hex } : {}),
                          },
                          part?.baseColor ?? null,
                          summary.fabricInfo,
                        );
                        const look = [p.fabricId ? summary.fabricInfo[p.fabricId]?.name : null, colourName(p.colourId)].filter(Boolean).join(" · ");
                        return (
                          <span key={p.partId} title={t("part", { part: partName(p.partId), look })} className="rounded-media ring-2 ring-surface-2">
                            <LookTile look={after} fabrics={summary.fabricInfo} size={36} />
                          </span>
                        );
                      })}
                    </span>
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="text-ui-md font-medium text-ink">{o.name}</span>
                      <span className="text-ui-sm leading-snug text-ink-2">{o.reason}</span>
                      {/* The same facts as the swatches, for screen readers and for anyone who wants the words. */}
                      <span className="sr-only">
                        {o.parts
                          .map((p) => t("part", { part: partName(p.partId), look: [p.fabricId ? summary.fabricInfo[p.fabricId]?.name : null, colourName(p.colourId)].filter(Boolean).join(" · ") }))
                          .join("; ")}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button size="sm" variant="secondary" icon={<Icon name={isPreviewing ? "close" : "views"} />} onPress={() => setPreviewing(isPreviewing ? null : o.id)}>
                      {isPreviewing ? t("stopPreview") : t("preview")}
                    </Button>
                    {isKept ? (
                      <>
                        <span className="ml-1 inline-flex items-center gap-1 text-ui-sm text-ink-2">
                          <Icon name="check" size={12} className="text-success" />
                          {t("kept")}
                        </span>
                        <Button
                          size="sm"
                          variant="quiet"
                          icon={<Icon name="undo" />}
                          onPress={() => {
                            onKeep(kept.before);
                            setKept(null);
                          }}
                        >
                          {t("undo")}
                        </Button>
                      </>
                    ) : (
                      <Button
                        size="sm"
                        variant="primary"
                        icon={<Icon name="check" />}
                        onPress={() => {
                          const chosen = option(o.id);
                          if (!chosen) return;
                          setPreviewing(null);
                          setKept({ optionId: o.id, before: state });
                          onKeep(applyOption(state, chosen, summary));
                          toast.success(t("keptToast", { name: o.name }));
                        }}
                      >
                        {t("keep")}
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          <RunMeta run={dto} />
          <DroppedItems dropped={dto.dropped} />
        </div>
      ) : null}
      {dto && dto.status === "cancelled" ? <p className="m-0 text-ui-sm text-ink-3">{tStatus("cancelled")}</p> : null}
    </section>
  );
}
