"use client";
/**
 * The Creative Director's suggestions, shown visually: a fabric change as fabric thumbnails, a colour change as
 * swatches, before → after. Options for the same part form one pickable strip (an interactive palette / material
 * strip). Compare in 3D renders the selected option in the viewport with a Before / After switch. Apply creates
 * a version authored by the person (the AI is credited as a tool); Undo restores the reviewed version as a new
 * version, while the applied one is still the head of its line. Nothing changes without a click. OWNER: atelier-ai.
 */
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Radio, RadioGroup } from "react-aria-components";
import type { VersionSummary } from "@/contracts/domain";
import { Icon } from "@/icons";
import {
  Button,
  IconButton,
  ToggleButton,
  ToggleButtonGroup,
  cx,
  swatchRing,
  toast,
} from "@/ui";
import type { AiProposalView } from "../api-types";
import { describePatch, groupEntries, type ChangeEntry } from "../format";
import {
  partChanges,
  type FabricInfo,
  type LookField,
  type PartLook,
  type PartLookInput,
  type SuggestionGroup,
} from "../logic/looks";
import { AiRequestError, useAiSource } from "../source";
import { RunErrorLine } from "./parts";

export interface NameLookup {
  part: (id: string) => string;
  fabric: (id: string) => string;
  accessory: (id: string) => string;
}

function Swatch({ hex }: { hex: string }) {
  // Garment colours are design data, not UI styling: rendered as-is so people judge the real colour.
  return (
    <span
      aria-hidden
      className={cx("inline-block size-3 shrink-0 rounded-pill", swatchRing)}
      style={{ backgroundColor: hex }}
    />
  );
}

export function ChangeLine({
  entry,
  names,
}: {
  entry: ChangeEntry;
  names: NameLookup;
}) {
  const t = useTranslations("ai.cd");
  let text: string;
  let swatch: string | null = null;
  switch (entry.kind) {
    case "part":
      if (entry.field === "fabric")
        text = t("change.fabric", { value: entry.value });
      else if (entry.field === "color" || entry.field === "sheenColor") {
        text = t(`change.${entry.field}`, { value: entry.value });
        swatch = entry.swatch;
      } else if (entry.field === "pattern")
        text = t("change.pattern", {
          scale: entry.scale,
          rotation: entry.rotation,
        });
      else if (entry.field === "visible")
        text = t("change.visible", { value: entry.value });
      else text = t(`change.${entry.field}`, { value: entry.value });
      break;
    case "clear":
      text = t("change.clear", {
        fields: entry.fields.map((f) => t(`field.${f}`)).join(", "),
      });
      break;
    case "presentation":
      if (entry.field === "environment")
        text = t("change.environment", {
          value: t(`environment.${entry.value}`),
        });
      else if (entry.field === "background") {
        text = t("change.background", { value: entry.value });
        swatch = entry.swatch;
      } else if (entry.field === "mannequin")
        text = t("change.mannequin", { value: entry.value });
      else text = t("change.exposure", { value: entry.value });
      break;
    case "accessory":
      text = t("change.accessory", {
        name: names.accessory(entry.accessoryId),
        value: entry.value,
      });
      break;
  }
  return (
    <li className="flex items-center gap-1.5 text-(length:--ui-fs-sm) text-ink-2">
      {swatch ? (
        <Swatch hex={swatch} />
      ) : (
        <span aria-hidden className="size-3 shrink-0" />
      )}
      <span className="min-w-0 truncate">{text}</span>
    </li>
  );
}

export type CompareSide = "before" | "after";

export interface SuggestionCardProps {
  group: SuggestionGroup<AiProposalView>;
  names: NameLookup;
  looks: Record<string, PartLookInput>;
  fabrics: Record<string, FabricInfo>;
  /** The proposal shown in the viewport and which side, or null. */
  comparing: { proposalId: string; side: CompareSide } | null;
  onCompare: (proposal: AiProposalView | null, side?: CompareSide) => void;
  canAccept: boolean;
  canReject: boolean;
  onApplied: (proposal: AiProposalView, version: VersionSummary) => void;
  onUndone: (proposal: AiProposalView, version: VersionSummary) => void;
  onDecided: () => void;
  /** Compact panels (UX v3): smaller title, the decision first, no expected-effect line. */
  dense?: boolean;
}

/** A garment look as a tile: the fabric's swatch render (tinted like the engine tints it) or the plain colour. */
export function LookTile({
  look,
  fabrics,
  size = 40,
  className,
}: {
  look: PartLook;
  fabrics: Record<string, FabricInfo>;
  size?: number;
  className?: string;
}) {
  const fabric = look.fabricId ? fabrics[look.fabricId] : undefined;
  // The engine multiplies a tintable fabric's neutral base map by the colour; library thumbnails are coloured demo renders,
  // so a tintable fabric shows its texture in greyscale × the colour (or its default). Fabrics with their own colours
  // (non-tintable: adras/atlas ikat) show as they are.
  const tint = fabric?.tintable ? (look.color ?? fabric.color) : null;
  // Garment colours are design data, not UI styling: rendered as-is so people judge the real colour.
  return (
    <span
      aria-hidden
      className={cx(
        "relative inline-flex shrink-0 overflow-hidden rounded-media bg-surface-2",
        swatchRing,
        className,
      )}
      style={{
        width: size,
        height: size,
        backgroundColor:
          tint ?? (fabric ? undefined : (look.color ?? undefined)),
      }}
    >
      {fabric ? (
        // Library swatch renders are content, not decoration.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={fabric.thumbnail}
          alt=""
          width={size}
          height={size}
          loading="lazy"
          className={cx(
            "size-full object-cover",
            tint && "mix-blend-multiply grayscale",
          )}
        />
      ) : null}
    </span>
  );
}

/** Caption only what this change varies — the fabric, the colour, or both — one line each. */
function lookCaption(
  look: PartLook,
  fields: readonly LookField[],
  names: NameLookup,
  original: string,
  fabrics: Record<string, FabricInfo>,
): string[] {
  const out: string[] = [];
  if (fields.includes("material"))
    out.push(look.fabricId ? names.fabric(look.fabricId) : original);
  // A fabric with its own colours (adras/atlas ikat) takes no colour: its default value would mislead.
  const ownColours = !!look.fabricId && fabrics[look.fabricId]?.tintable === false;
  if (fields.includes("color") && look.color && !ownColours)
    out.push(look.color.toUpperCase());
  // A textured part with no colour set shows the garment file's own look.
  if (!out.length) out.push(original);
  return out;
}

function BeforeAfter({
  proposal,
  names,
  looks,
  fabrics,
}: Pick<SuggestionCardProps, "names" | "looks" | "fabrics"> & {
  proposal: AiProposalView;
}) {
  const t = useTranslations("ai.cd.suggestions");
  const changes = partChanges(proposal.patch, looks, fabrics).filter(
    (c) => c.fields.length > 0,
  );
  const visualParts = new Set(changes.map((c) => c.partId));
  // Everything that is not a visible colour/fabric change (finish, pattern, light, accessories) stays as text.
  const shownAsTiles = (e: ChangeEntry) =>
    (e.kind === "part" &&
      visualParts.has(e.partId) &&
      (e.field === "fabric" || e.field === "color")) ||
    (e.kind === "clear" &&
      visualParts.has(e.partId) &&
      e.fields.every((f) => f === "color" || f === "material"));
  const rest = groupEntries(describePatch(proposal.patch, names.fabric))
    .map((g) => ({ ...g, entries: g.entries.filter((e) => !shownAsTiles(e)) }))
    .filter((g) => g.entries.length > 0);
  return (
    <div className="flex flex-col gap-2">
      {changes.map((c) => (
        <div key={c.partId} className="flex flex-col gap-1">
          {changes.length > 1 ? (
            <span className="text-(length:--ui-fs-xs) font-medium text-ink-2">
              {names.part(c.partId)}
            </span>
          ) : null}
          <div className="flex items-center gap-2">
            <figure className="m-0 flex min-w-0 flex-1 items-center gap-2">
              <LookTile look={c.before} fabrics={fabrics} size={32} />
              <figcaption className="flex min-w-0 flex-col">
                <span className="text-(length:--ui-fs-xs) text-ink-3">
                  {t("now")}
                </span>
                {lookCaption(c.before, c.fields, names, t("original"), fabrics).map(
                  (line) => (
                    <span
                      key={line}
                      className="truncate text-(length:--ui-fs-xs) text-ink-2"
                    >
                      {line}
                    </span>
                  ),
                )}
              </figcaption>
            </figure>
            <Icon
              name="arrow-right"
              size={12}
              className="shrink-0 text-ink-3"
            />
            <figure className="m-0 flex min-w-0 flex-1 items-center gap-2">
              <LookTile look={c.after} fabrics={fabrics} size={32} />
              <figcaption className="flex min-w-0 flex-col">
                <span className="text-(length:--ui-fs-xs) text-ai">
                  {t("suggested")}
                </span>
                {lookCaption(c.after, c.fields, names, t("original"), fabrics).map(
                  (line) => (
                    <span
                      key={line}
                      className="truncate text-(length:--ui-fs-xs) text-ink"
                    >
                      {line}
                    </span>
                  ),
                )}
              </figcaption>
            </figure>
          </div>
        </div>
      ))}
      {rest.map((g) => (
        <div key={g.key} className="flex flex-col gap-0.5">
          {g.target.kind === "part" && g.target.id ? (
            <span className="text-(length:--ui-fs-xs) font-medium text-ink-2">
              {names.part(g.target.id)}
            </span>
          ) : null}
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {g.entries.map((entry, i) => (
              <ChangeLine key={i} entry={entry} names={names} />
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function SuggestionCard(props: SuggestionCardProps) {
  const {
    group,
    names,
    looks,
    fabrics,
    comparing,
    onCompare,
    canAccept,
    canReject,
    dense = false,
  } = props;
  const t = useTranslations("ai.cd.suggestions");
  const source = useAiSource();
  const firstOpen =
    group.proposals.find((p) => p.status === "pending") ?? group.proposals[0];
  const [selectedId, setSelectedId] = useState(firstOpen.id);
  const proposal =
    group.proposals.find((p) => p.id === selectedId) ?? firstOpen;
  const [pending, setPending] = useState<"apply" | "reject" | "undo" | null>(
    null,
  );
  const [error, setError] = useState<{ code: string; message?: string } | null>(
    null,
  );

  const isComparing = comparing?.proposalId === proposal.id;
  const groupComparing = group.proposals.some(
    (p) => p.id === comparing?.proposalId,
  );

  function select(id: string) {
    setSelectedId(id);
    setError(null);
    const next = group.proposals.find((p) => p.id === id);
    // An interactive palette: while comparing, picking another option shows it in the viewport right away.
    if (groupComparing && next?.previewState) onCompare(next, "after");
  }

  async function apply() {
    setPending("apply");
    setError(null);
    try {
      const { proposal: decided, version } = await source.accept(proposal.id);
      toast.success(t("appliedToast", { number: version.number }));
      props.onApplied(decided, version);
      props.onDecided();
    } catch (err) {
      setError({ code: err instanceof AiRequestError ? err.code : "unknown" });
    } finally {
      setPending(null);
    }
  }

  async function reject() {
    setPending("reject");
    setError(null);
    try {
      await source.reject(proposal.id);
      if (isComparing) onCompare(null);
      props.onDecided();
    } catch (err) {
      setError({ code: err instanceof AiRequestError ? err.code : "unknown" });
    } finally {
      setPending(null);
    }
  }

  async function undo() {
    setPending("undo");
    setError(null);
    try {
      const { proposal: undone, version } = await source.undo(
        proposal.id,
        t("undoNote", { title: proposal.title }),
      );
      toast.success(t("undoneToast", { number: version.number }));
      props.onUndone(undone, version);
      props.onDecided();
    } catch (err) {
      const code = err instanceof AiRequestError ? err.code : "unknown";
      setError(
        code === "proposal_stale" && proposal.resultingVersionNumber !== null
          ? {
              code,
              message: t("lineMoved", {
                number: proposal.resultingVersionNumber,
              }),
            }
          : { code },
      );
    } finally {
      setPending(null);
    }
  }

  const actions = (
    <>
      {proposal.status === "pending" ? (
        <div className="flex flex-col gap-2">
          {proposal.previewState ? (
            isComparing ? (
              <div className="flex items-center gap-2">
                <ToggleButtonGroup
                  aria-label={t("compareLabel")}
                  selectionMode="single"
                  disallowEmptySelection
                  selectedKeys={[comparing!.side]}
                  onSelectionChange={(keys) => {
                    const side = [...keys][0] as CompareSide | undefined;
                    if (side) onCompare(proposal, side);
                  }}
                >
                  <ToggleButton id="before" size="sm">
                    {t("before")}
                  </ToggleButton>
                  <ToggleButton id="after" size="sm">
                    {t("after")}
                  </ToggleButton>
                </ToggleButtonGroup>
                <IconButton
                  size="sm"
                  label={t("stopCompare")}
                  icon={<Icon name="close" />}
                  onPress={() => onCompare(null)}
                />
              </div>
            ) : (
              <Button
                size="sm"
                variant="secondary"
                icon={<Icon name="compare" />}
                onPress={() => onCompare(proposal, "after")}
                className="self-start"
              >
                {t("compare")}
              </Button>
            )
          ) : null}
          {canAccept || canReject ? (
            <div className="flex items-center gap-1">
              {canAccept ? (
                <Button
                  variant="primary"
                  size="sm"
                  icon={<Icon name="check" />}
                  onPress={apply}
                  isPending={pending === "apply"}
                  isDisabled={pending !== null}
                >
                  {t("apply")}
                </Button>
              ) : null}
              {canReject ? (
                <Button
                  variant="quiet"
                  size="sm"
                  onPress={reject}
                  isPending={pending === "reject"}
                  isDisabled={pending !== null}
                >
                  {t("reject")}
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : proposal.status === "accepted" ? (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-(length:--ui-fs-xs) text-ink-2">
          <Icon name="check" size={12} className="text-success" />
          <span>
            {proposal.resultingVersionNumber !== null
              ? t("applied", {
                  number: proposal.resultingVersionNumber,
                  name: proposal.decidedBy?.name ?? "",
                })
              : t("appliedNoNumber", { name: proposal.decidedBy?.name ?? "" })}
          </span>
          {proposal.undoneVersionNumber !== null ? (
            <span className="text-ink-3">
              · {t("undone", { number: proposal.undoneVersionNumber })}
            </span>
          ) : proposal.resultingIsHead && canAccept ? (
            <Button
              size="xs"
              variant="secondary"
              icon={<Icon name="undo" size={12} />}
              onPress={undo}
              isPending={pending === "undo"}
            >
              {t("undo")}
            </Button>
          ) : proposal.resultingVersionNumber !== null ? (
            <span className="text-ink-3">
              · {t("lineMoved", { number: proposal.resultingVersionNumber })}
            </span>
          ) : null}
        </div>
      ) : (
        <p className="m-0 text-(length:--ui-fs-xs) text-ink-3">
          {t("rejected", { name: proposal.decidedBy?.name ?? "" })}
        </p>
      )}
      {error ? (
        error.message ? (
          <p className="m-0 text-(length:--ui-fs-xs) text-danger">
            {error.message}
          </p>
        ) : (
          <RunErrorLine code={error.code} />
        )
      ) : null}
    </>
  );

  const strip = group.proposals.length > 1 && group.partId;
  const partName = group.partId ? names.part(group.partId) : null;

  return (
    <article
      aria-label={
        strip
          ? t("options", {
              part: partName ?? "",
              count: group.proposals.length,
            })
          : proposal.title
      }
      className={cx(
        "flex flex-col gap-3 rounded-surface bg-surface-2 p-3 transition-shadow duration-(--a-dur-2) ease-atelier-out",
        groupComparing && "ring-1 ring-ai",
      )}
    >
      {strip ? (
        <div className="flex flex-col gap-2">
          <p className="m-0 flex items-center gap-1.5 text-(length:--ui-fs-xs) text-ink-3">
            <Icon
              name={group.varies === "color" ? "color" : "fabric"}
              size={12}
            />
            <span className="truncate">
              {t("options", {
                part: partName ?? "",
                count: group.proposals.length,
              })}
            </span>
          </p>
          <RadioGroup
            aria-label={t("pick", { part: partName ?? "" })}
            orientation="horizontal"
            value={proposal.id}
            onChange={select}
            className="flex flex-wrap gap-1.5"
          >
            {group.proposals.map((p) => {
              const after = partChanges(p.patch, looks, fabrics)[0]?.after ?? {
                color: null,
                fabricId: null,
              };
              return (
                <Radio
                  key={p.id}
                  value={p.id}
                  aria-label={
                    p.status === "pending"
                      ? p.title
                      : `${p.title} (${t(`status.${p.status}`)})`
                  }
                  className={({ isSelected, isFocusVisible }) =>
                    cx(
                      "flex w-[78px] cursor-pointer flex-col items-center gap-2 rounded-control p-1 outline-none transition-colors duration-(--a-dur-1)",
                      isSelected ? "bg-surface" : "hover:bg-surface/60",
                      isFocusVisible && "ring-2 ring-focus",
                    )
                  }
                >
                  {({ isSelected }) => (
                    <>
                      {/* The chosen option is marked by a ring; captions always keep full text contrast (QA-026). */}
                      <span
                        className={cx(
                          "relative rounded-media",
                          isSelected &&
                            "ring-2 ring-ink ring-offset-2 ring-offset-surface",
                        )}
                      >
                        <LookTile
                          look={after}
                          fabrics={fabrics}
                          size={44}
                          className={cx(
                            p.status === "rejected" && "opacity-40",
                          )}
                        />
                        {p.status !== "pending" ? (
                          <span className="absolute -right-1 -bottom-1 inline-flex size-4 items-center justify-center rounded-pill bg-surface-inverse text-ink-inverse">
                            <Icon
                              name={p.status === "accepted" ? "check" : "close"}
                              size={12}
                            />
                          </span>
                        ) : null}
                      </span>
                      <span className="line-clamp-2 w-full text-center text-(length:--ui-fs-xs) leading-tight text-ink-2">
                        {p.title}
                      </span>
                    </>
                  )}
                </Radio>
              );
            })}
          </RadioGroup>
        </div>
      ) : null}

      {dense ? (
        <>
          <h4 className="m-0 text-(length:--ui-fs-md) leading-snug font-semibold text-ink">
            {proposal.title}
          </h4>
          {/* Phones show this card in a ~280 px "peek" sheet: the decision comes right after the title. */}
          {actions}
          <p className="m-0 text-(length:--ui-fs-sm) leading-snug text-ink-2">
            {proposal.rationale}
          </p>
          <BeforeAfter
            proposal={proposal}
            names={names}
            looks={looks}
            fabrics={fabrics}
          />
        </>
      ) : (
        <>
          <div className="flex flex-col gap-1.5">
            <h4 className="m-0 font-display text-display-xs leading-tight font-semibold text-ink">
              {proposal.title}
            </h4>
            <p className="m-0 text-(length:--ui-fs-sm) leading-snug text-ink-2">
              {proposal.rationale}
            </p>
            {proposal.expectedEffect ? (
              <p className="m-0 flex items-start gap-1.5 text-(length:--ui-fs-xs) leading-snug text-ink-3">
                <Icon
                  name="arrow-right"
                  size={12}
                  className="mt-0.5 shrink-0"
                />
                <span>{proposal.expectedEffect}</span>
              </p>
            ) : null}
          </div>

          <BeforeAfter
            proposal={proposal}
            names={names}
            looks={looks}
            fabrics={fabrics}
          />
        </>
      )}

      {dense ? null : actions}
    </article>
  );
}
