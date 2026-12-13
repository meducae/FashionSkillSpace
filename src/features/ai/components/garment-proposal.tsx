"use client";
/**
 * AI garment proposal in /create's "Create a design" (D-023 · FDS brief §13). The designer describes a garment in one
 * line; a real run proposes a configuration of ATELIER's parametric engine (type and options as chips) and a library
 * fabric/colour per region (swatches), with short notes on what was mapped and what is not supported. Preview shows
 * it in the builder, Keep applies it, Discard puts the builder back. Nothing is saved until the piece is created.
 * The server has already made the spec buildable (normalised, every repair counted here). OWNER: atelier-ai.
 */
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { FileTrigger } from "react-aria-components";
import type { GarmentProposal as Proposal } from "@/contracts/ai";
import type { PartOverride } from "@/contracts/design-state";
import { PANELS, type GarmentRegion, type GarmentSpec } from "@/contracts/garment";
import { Icon } from "@/icons";
import { Button, IconButton, TextField, cx, toast } from "@/ui";
import type { AiContextSummary, AiRunDetail } from "../api-types";
import { UNAVAILABLE_CODES, useAiHealth, useAiRun } from "../hooks";
import { isTerminal } from "../run-update";
import { AiRequestError, useAiSource } from "../source";
import { LookTile } from "./cd-suggestions";
import { SignInLine } from "./colour-story";
import { AiMark, AiUnavailable, DroppedItems, LiveRunStatus, RunErrorLine, RunMeta, TestDoubleBanner } from "./parts";

/** Materials and colours by region name (the builder's GarmentLook.parts shape). */
export type GarmentLookParts = Partial<Record<GarmentRegion, PartOverride>>;

export interface GarmentProposalProps {
  /** Started from a brief: its palette leads the colours. */
  briefId?: string | null;
  signedIn: boolean;
  /** Show the proposal in the builder (spec + look); reversible until Keep. */
  onPreview: (spec: GarmentSpec, look: GarmentLookParts) => void;
  /** Apply the proposal to the builder. */
  onKeep: (spec: GarmentSpec, look: GarmentLookParts) => void;
  /** Put the builder back as it was before the preview. */
  onDiscard: () => void;
  /** Show this run (specimen, restored work). */
  initialRunId?: string | null;
  className?: string;
}

type Summary = Extract<AiContextSummary, { kind: "garment_proposal" }>;

/** The proposal as the builder's types: a GarmentSpec and a region → override map. */
export function proposalToBuilder(p: Proposal): { spec: GarmentSpec; look: GarmentLookParts } {
  const look: GarmentLookParts = {};
  for (const entry of p.look) {
    const override: PartOverride = {};
    if (entry.fabricId) override.material = entry.fabricId;
    if (entry.colour) override.color = entry.colour;
    look[entry.region] = override;
  }
  return { spec: { v: 1, ...p.spec }, look };
}

/** Fit word from ease (cm): between the anchors fitted ≈ 6, regular ≈ 12, relaxed ≈ 20, oversized ≈ 32. */
function fitWord(ease: number): "fitted" | "regular" | "relaxed" | "oversized" {
  return ease <= 9 ? "fitted" : ease <= 16 ? "regular" : ease <= 26 ? "relaxed" : "oversized";
}

export function GarmentProposal(props: GarmentProposalProps) {
  // Signed out: one quiet line, and no AI hook mounts (no /api/ai/health probe for visitors).
  return props.signedIn ? <ProposalPanel {...props} /> : <SignInLine className={props.className} />;
}

function ProposalPanel({ briefId, onPreview, onKeep, onDiscard, initialRunId, className }: GarmentProposalProps) {
  const t = useTranslations("ai.proposal");
  const tg = useTranslations("garment");
  const tStatus = useTranslations("ai.status");
  const tk = useTranslations("ai.kinds");
  const source = useAiSource();
  const health = useAiHealth();

  const [description, setDescription] = useState("");
  // The designer's sketch or photo: uploaded person-scoped (re-encoded, no metadata), sent with the next proposal.
  const [reference, setReference] = useState<{ hash: string; url: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  useEffect(() => () => {
    if (reference) URL.revokeObjectURL(reference.url);
  }, [reference]);
  const addReference = useCallback(
    async (files: FileList | null) => {
      const file = files?.[0];
      if (!file) return;
      setUploadError(null);
      if (file.size > 8 * 1024 * 1024) return void setUploadError("payload_too_large");
      setUploading(true);
      try {
        const { hash } = await source.uploadReference(file);
        setReference({ hash, url: URL.createObjectURL(file) });
      } catch (err) {
        setUploadError(err instanceof AiRequestError ? err.code : "unknown");
      } finally {
        setUploading(false);
      }
    },
    [source],
  );
  const [run, setRun] = useState<{ id: string; seed: AiRunDetail | null } | null>(initialRunId ? { id: initialRunId, seed: null } : null);
  const { detail, refresh } = useAiRun(run?.id ?? null, run?.seed ?? null);
  const dto = detail?.run ?? null;
  const active = !!dto && !isTerminal(dto.status);
  const summary = detail?.context?.kind === "garment_proposal" ? (detail.context as Summary) : null;
  const proposal = dto?.status === "succeeded" ? (dto.output as Proposal | null) : null;

  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "previewing" | "kept" | "discarded">("idle");

  const start = useCallback(
    async (e?: FormEvent) => {
      e?.preventDefault();
      const text = description.trim();
      if (text.length < 3) return;
      setStarting(true);
      setStartError(null);
      if (state === "previewing") onDiscard();
      setState("idle");
      try {
        const started = await source.start({ kind: "garment_proposal", description: text, briefId: briefId ?? undefined, referenceHash: reference?.hash });
        setRun({ id: started.run.id, seed: started });
      } catch (err) {
        const ae = err instanceof AiRequestError ? err : null;
        if (ae && UNAVAILABLE_CODES.has(ae.code)) health.markUnavailable(ae.code, ae.retryAt);
        else setStartError(ae?.code ?? "unknown");
      } finally {
        setStarting(false);
      }
    },
    [description, state, onDiscard, source, briefId, reference, health],
  );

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

  const label = (group: string, value: string) => (tg.has(`${group}.${value}` as never) ? tg(`${group}.${value}` as never) : value);
  const unavailable = health.status === "unavailable" || health.status === "error";
  const repaired = dto ? dto.dropped.filter((d) => d.reason.startsWith("spec_repaired:")).length : 0;

  const chips: string[] = [];
  if (proposal) {
    const s = proposal.spec;
    chips.push(label("types", s.type), label("stops.ease", fitWord(s.body.ease)), label("necklines", s.neckline));
    chips.push(s.sleeve.length === 0 ? label("stops.sleeveLength", "sleeveless") : `${tg("measures.sleeveLength")} · ${tg("unit", { value: s.sleeve.length })}`);
    chips.push(label("closures", s.closure), `${tg("zones.hem")}: ${label("hems", s.hem)}`);
    if (s.pockets.chest !== "none") chips.push(label("chestPockets", s.pockets.chest));
    if (s.pockets.hip !== "none") chips.push(label("hipPockets", s.pockets.hip));
    for (const key of PANELS) if (s.panels[key]) chips.push(label("panels", key));
  }

  return (
    <section aria-label={t("label")} className={cx("flex min-w-0 flex-col gap-3", className)}>
      <form onSubmit={start} className="flex flex-col gap-2">
        <div className="flex items-end gap-2">
          <TextField
            label={t("label")}
            value={description}
            onChange={setDescription}
            placeholder={t("placeholder")}
            maxLength={600}
            isDisabled={active || unavailable}
            className="min-w-0 flex-1"
            prefix={<AiMark />}
          />
          <Button type="submit" variant={proposal ? "secondary" : "primary"} isPending={starting} isDisabled={active || unavailable || description.trim().length < 3}>
            {proposal ? t("again") : t("submit")}
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {reference ? (
            <span className="inline-flex h-8 items-center gap-2 rounded-control bg-surface-2 py-0.5 pr-0.5 pl-1 text-ui-sm text-ink">
              {/* The designer's own picture, shown from this device. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={reference.url} alt="" width={24} height={24} className="size-6 rounded-mark object-cover" />
              <span>{t("referenceAttached")}</span>
              <IconButton
                size="xs"
                label={t("removeReference")}
                icon={<Icon name="close" size={12} />}
                onPress={() => setReference(null)}
                isDisabled={active}
              />
            </span>
          ) : (
            <FileTrigger acceptedFileTypes={["image/png", "image/jpeg", "image/webp"]} onSelect={(files) => void addReference(files)}>
              <Button size="sm" variant="quiet" icon={<Icon name="image" />} isPending={uploading} isDisabled={active || unavailable}>
                {uploading ? t("uploading") : t("addReference")}
              </Button>
            </FileTrigger>
          )}
          {uploadError ? <RunErrorLine code={uploadError} /> : null}
        </div>
      </form>

      {unavailable ? <AiUnavailable reason={health.reason} retryAt={health.retryAt} onCheck={() => void health.refresh()} checking={health.checking} /> : null}
      {startError ? <RunErrorLine code={startError} /> : null}
      {dto && active ? <LiveRunStatus run={dto} label={t("live")} onCancel={cancel} cancelling={cancelling} /> : null}
      {dto && dto.status === "failed" && dto.error ? <RunErrorLine code={dto.error.code} retryAt={detail?.retryAt} /> : null}
      {dto && dto.status === "cancelled" ? <p className="m-0 text-ui-sm text-ink-3">{tStatus("cancelled")}</p> : null}

      {proposal && dto && summary && state !== "discarded" ? (
        <article aria-label={label("types", proposal.spec.type)} className={cx("@container flex flex-col gap-3 rounded-surface bg-surface-2 p-3", state === "previewing" && "ring-1 ring-ai")}>
          <TestDoubleBanner model={dto.model} />
          <ul aria-label={tk("garment_proposal")} className="m-0 flex list-none flex-wrap gap-1 p-0">
            {chips.map((c, i) => (
              <li key={i} className={cx("rounded-control px-2 py-0.5 text-ui-sm", i === 0 ? "bg-surface-inverse text-ink-inverse" : "bg-surface text-ink")}>
                {c}
              </li>
            ))}
          </ul>
          {proposal.look.length ? (
            <ul className="m-0 grid list-none grid-cols-1 gap-1.5 p-0 @lg:grid-cols-2">
              {proposal.look.map((entry) => {
                const fabric = entry.fabricId ? summary.fabricInfo[entry.fabricId] : undefined;
                const words = [fabric?.name ?? t("original"), entry.colour?.toUpperCase()].filter(Boolean).join(" · ");
                return (
                  <li key={entry.region} className="flex min-w-0 items-center gap-2">
                    <LookTile look={{ fabricId: entry.fabricId, color: entry.colour }} fabrics={summary.fabricInfo} size={32} />
                    <span className="min-w-0 truncate text-ui-sm text-ink-2">{t("region", { region: label("regions", entry.region), look: words })}</span>
                  </li>
                );
              })}
            </ul>
          ) : null}
          {proposal.notes.length ? (
            <ul className="m-0 flex list-none flex-col gap-1 p-0">
              {proposal.notes.map((n, i) => (
                <li key={i} className="flex items-start gap-1.5 text-ui-sm leading-snug text-ink-2">
                  <Icon name="info" size={12} className="mt-1 shrink-0 text-ink-3" />
                  <span>{n}</span>
                </li>
              ))}
            </ul>
          ) : null}
          {repaired > 0 ? <p className="m-0 text-ui-sm text-ink-3">{t("repaired", { count: repaired })}</p> : null}
          <div className="flex flex-wrap items-center gap-1">
            {state === "kept" ? (
              <span className="inline-flex items-center gap-1 text-ui-sm text-ink-2">
                <Icon name="check" size={12} className="text-success" />
                {t("kept")}
              </span>
            ) : (
              <>
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<Icon name="views" />}
                  isDisabled={state === "previewing"}
                  onPress={() => {
                    const { spec, look } = proposalToBuilder(proposal);
                    onPreview(spec, look);
                    setState("previewing");
                  }}
                >
                  {state === "previewing" ? t("previewing") : t("preview")}
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  icon={<Icon name="check" />}
                  onPress={() => {
                    const { spec, look } = proposalToBuilder(proposal);
                    onKeep(spec, look);
                    setState("kept");
                    toast.success(t("keptToast"));
                  }}
                >
                  {t("keep")}
                </Button>
                <Button
                  size="sm"
                  variant="quiet"
                  onPress={() => {
                    if (state === "previewing") onDiscard();
                    setState("discarded");
                  }}
                >
                  {t("discard")}
                </Button>
              </>
            )}
          </div>
          <p className="m-0 text-ui-xs text-ink-3">{t("honesty")}</p>
          <RunMeta run={dto} />
          <DroppedItems dropped={dto.dropped} />
        </article>
      ) : null}
    </section>
  );
}
