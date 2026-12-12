"use client";
/**
 * One Creative Director proposal: what would change (per part, with colour swatches and fabric names),
 * Preview in 3D (the viewport renders base + patch, changed parts highlighted), and the human decision:
 * Accept → a new version authored by the person (origin "ai_proposal"), or Reject with an optional reason.
 * After a decision the card shows its receipt. OWNER: atelier-ai.
 */
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import type { VersionSummary } from "@/contracts/domain";
import { Icon } from "@/icons";
import { AlertDialog, Button, Dialog, Modal, TextArea, cx, toast } from "@/ui";
import type { AiProposalView } from "../api-types";
import { describePatch, groupEntries, type ChangeEntry } from "../format";
import { AiRequestError, useAiSource } from "../source";
import { RunErrorLine } from "./parts";

export interface NameLookup {
  part: (id: string) => string;
  fabric: (id: string) => string;
  accessory: (id: string) => string;
}

function Swatch({ hex }: { hex: string }) {
  // Garment colours are design data, not UI styling: rendered as-is so people judge the real colour.
  return <span aria-hidden className="inline-block size-3 shrink-0 rounded-xs border border-line-strong" style={{ backgroundColor: hex }} />;
}

function ChangeLine({ entry, names }: { entry: ChangeEntry; names: NameLookup }) {
  const t = useTranslations("ai.cd");
  let text: string;
  let swatch: string | null = null;
  switch (entry.kind) {
    case "part":
      if (entry.field === "fabric") text = t("change.fabric", { value: entry.value });
      else if (entry.field === "color" || entry.field === "sheenColor") {
        text = t(`change.${entry.field}`, { value: entry.value });
        swatch = entry.swatch;
      } else if (entry.field === "pattern") text = t("change.pattern", { scale: entry.scale, rotation: entry.rotation });
      else if (entry.field === "visible") text = t("change.visible", { value: entry.value });
      else text = t(`change.${entry.field}`, { value: entry.value });
      break;
    case "clear":
      text = t("change.clear", { fields: entry.fields.map((f) => t(`field.${f}`)).join(", ") });
      break;
    case "presentation":
      if (entry.field === "environment") text = t("change.environment", { value: t(`environment.${entry.value}`) });
      else if (entry.field === "background") {
        text = t("change.background", { value: entry.value });
        swatch = entry.swatch;
      } else if (entry.field === "mannequin") text = t("change.mannequin", { value: entry.value });
      else text = t("change.exposure", { value: entry.value });
      break;
    case "accessory":
      text = t("change.accessory", { name: names.accessory(entry.accessoryId), value: entry.value });
      break;
  }
  return (
    <li className="flex items-center gap-1.5 text-(length:--ui-fs-sm) text-ink-2">
      {swatch ? <Swatch hex={swatch} /> : <span aria-hidden className="size-3 shrink-0" />}
      <span className="min-w-0 truncate">{text}</span>
    </li>
  );
}

export function ProposalCard({
  proposal,
  names,
  isPreviewing,
  onTogglePreview,
  canAccept,
  canReject,
  onAccepted,
  onDecided,
}: {
  proposal: AiProposalView;
  names: NameLookup;
  isPreviewing: boolean;
  onTogglePreview: () => void;
  canAccept: boolean;
  canReject: boolean;
  onAccepted: (version: VersionSummary) => void;
  onDecided: () => void;
}) {
  const t = useTranslations("ai.cd");
  const ta = useTranslations("ai.actions");
  const format = useFormatter();
  const source = useAiSource();
  const [acceptOpen, setAcceptOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [note, setNote] = useState(() => `${proposal.title}. ${proposal.rationale}`.slice(0, 600));
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);

  const groups = groupEntries(describePatch(proposal.patch, names.fabric));
  const decided = proposal.status !== "pending";

  async function accept() {
    setPending(true);
    setErrorCode(null);
    try {
      const { version } = await source.accept(proposal.id, note.trim() || undefined);
      setAcceptOpen(false);
      toast.success(t("acceptedToast", { number: version.number }));
      onAccepted(version);
      onDecided();
    } catch (err) {
      setErrorCode(err instanceof AiRequestError ? err.code : "unknown");
      setAcceptOpen(false);
    } finally {
      setPending(false);
    }
  }

  async function reject() {
    setErrorCode(null);
    try {
      await source.reject(proposal.id, reason.trim() || undefined);
      onDecided();
    } catch (err) {
      setErrorCode(err instanceof AiRequestError ? err.code : "unknown");
    }
  }

  return (
    <article
      aria-label={proposal.title}
      className={cx(
        "flex flex-col gap-2 border-l-2 py-1 pl-3 transition-colors duration-(--a-dur-2)",
        isPreviewing ? "border-ai" : decided ? "border-line" : "border-line-strong",
      )}
    >
      <header className="flex items-start gap-2">
        <h4 className="m-0 min-w-0 flex-1 text-(length:--ui-fs-md) font-medium text-ink">{proposal.title}</h4>
        <span className="shrink-0 text-(length:--ui-fs-xs) text-ink-3">{t("changes", { count: proposal.patch.length })}</span>
      </header>
      <p className="m-0 text-(length:--ui-fs-sm) leading-snug text-ink-2">{proposal.rationale}</p>
      <p className="m-0 flex items-start gap-1.5 text-(length:--ui-fs-sm) leading-snug text-ink-3">
        <Icon name="arrow-right" size={12} className="mt-0.5 shrink-0" />
        <span>{proposal.expectedEffect}</span>
      </p>

      <div className="flex flex-col gap-1.5">
        {groups.map((group) => (
          <div key={group.key}>
            <p className="m-0 text-(length:--ui-fs-xs) font-medium tracking-[0.02em] text-ink-3">
              {group.target.kind === "part" && group.target.id
                ? names.part(group.target.id)
                : group.target.kind === "accessory" && group.target.id
                  ? names.accessory(group.target.id)
                  : t("change.presentation")}
            </p>
            <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
              {group.entries.map((entry, i) => (
                <ChangeLine key={i} entry={entry} names={names} />
              ))}
            </ul>
          </div>
        ))}
      </div>

      {decided ? (
        <p className="m-0 flex items-center gap-1.5 text-(length:--ui-fs-sm) text-ink-2" role="status">
          <Icon name={proposal.status === "accepted" ? "approve" : "close"} size={12} className={proposal.status === "accepted" ? "text-success" : "text-ink-3"} />
          <span>
            {proposal.status === "accepted"
              ? proposal.resultingVersionNumber !== null
                ? t("accepted", { number: proposal.resultingVersionNumber, name: proposal.decidedBy?.name ?? "" })
                : t("acceptedNoNumber", { name: proposal.decidedBy?.name ?? "" })
              : t("rejected", { name: proposal.decidedBy?.name ?? "" })}
            {proposal.decidedAt ? ` · ${format.dateTime(new Date(proposal.decidedAt), { hour: "2-digit", minute: "2-digit" })}` : ""}
          </span>
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <Button
            size="sm"
            variant={isPreviewing ? "primary" : "secondary"}
            icon={<Icon name={isPreviewing ? "visible" : "views"} />}
            onPress={onTogglePreview}
            isDisabled={!proposal.previewState}
            aria-pressed={isPreviewing}
          >
            {isPreviewing ? t("stopPreview") : t("preview")}
          </Button>
          {canAccept ? (
            <Button size="sm" variant="secondary" icon={<Icon name="approve" />} onPress={() => setAcceptOpen(true)}>
              {t("accept")}
            </Button>
          ) : null}
          {canReject ? (
            <Button size="sm" variant="quiet" onPress={() => setRejectOpen(true)}>
              {t("reject")}
            </Button>
          ) : null}
        </div>
      )}
      {errorCode ? <RunErrorLine code={errorCode} /> : null}

      <Modal isOpen={acceptOpen} onOpenChange={setAcceptOpen} isDismissable={!pending} size="sm">
        <Dialog
          title={t("acceptTitle")}
          description={proposal.title}
          footer={
            <>
              <Button variant="quiet" onPress={() => setAcceptOpen(false)} isDisabled={pending}>
                {ta("cancel")}
              </Button>
              <Button variant="primary" onPress={accept} isPending={pending} isDisabled={!note.trim()}>
                {t("acceptConfirm")}
              </Button>
            </>
          }
        >
          <div className="flex flex-col gap-3">
            <p className="m-0">{t("acceptBody", { number: proposal.baseVersionNumber ?? 0 })}</p>
            <TextArea label={t("noteLabel")} value={note} onChange={setNote} rows={3} maxLength={600} />
          </div>
        </Dialog>
      </Modal>

      <AlertDialog
        isOpen={rejectOpen}
        onOpenChange={setRejectOpen}
        title={t("rejectTitle")}
        description={proposal.title}
        confirmLabel={t("rejectConfirm")}
        tone="neutral"
        onConfirm={reject}
      >
        <div className="mt-3">
          <TextArea label={t("reasonLabel")} value={reason} onChange={setReason} rows={2} maxLength={400} />
        </div>
      </AlertDialog>
    </article>
  );
}
