"use client";
/**
 * Change note draft inside the save-version dialog: the server computes the exact diff (diffStates) between the
 * base version and the working state and the AI narrates it, optionally with the author's one-line "why" and the
 * notes this version answers. A pure suggestion: it never blocks saving, and the author edits it. OWNER: atelier-ai.
 */
import { useTranslations } from "next-intl";
import { useCallback, useState } from "react";
import type { ChangeNote } from "@/contracts/ai";
import type { DesignState } from "@/contracts/design-state";
import { Icon } from "@/icons";
import { Button, IconButton, Spinner, cx } from "@/ui";
import type { AiRunDetail } from "../api-types";
import { UNAVAILABLE_CODES, useAiHealth, useAiRun } from "../hooks";
import { isTerminal } from "../run-update";
import { AiRequestError, useAiSource } from "../source";
import { AiMark, AiUnavailable, RunErrorLine, TestDoubleBanner } from "./parts";

export interface ChangeNoteSuggestionProps {
  designId: string;
  /** The version the working state started from (null for the first version → narrated vs the import). */
  baseVersionId: string | null;
  /** The working state about to be saved. */
  state: DesignState;
  /** The author's one-line "why", if the dialog has one. */
  intent?: string;
  /** Notes this version answers ("answers note #N"), so the draft can say so. */
  addressesNoteIds?: readonly string[];
  /** Fill the dialog's design-note field with the draft (the author can still edit it). */
  onUse: (text: string) => void;
  /** Show an existing change-note run (e.g. after the dialog was reopened). */
  initialRunId?: string | null;
  className?: string;
}

export function ChangeNoteSuggestion({
  designId,
  baseVersionId,
  state,
  intent,
  addressesNoteIds,
  onUse,
  initialRunId,
  className,
}: ChangeNoteSuggestionProps) {
  const t = useTranslations("ai.note");
  const ta = useTranslations("ai.actions");
  const te = useTranslations("ai.errors");
  const source = useAiSource();
  const health = useAiHealth();
  const [started, setStarted] = useState<AiRunDetail | null>(null);
  const { detail } = useAiRun(started?.run.id ?? initialRunId ?? null, started);
  const run = detail?.run ?? null;
  const active = !!run && !isTerminal(run.status);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  const draft = useCallback(async () => {
    setStarting(true);
    setStartError(null);
    try {
      const detail = await source.start({
        kind: "change_note",
        designId,
        baseVersionId,
        state,
        intent: intent?.trim() || undefined,
        addressesNoteIds: addressesNoteIds?.length ? [...addressesNoteIds] : undefined,
      });
      setStarted(detail);
    } catch (err) {
      const e = err instanceof AiRequestError ? err : null;
      if (e && UNAVAILABLE_CODES.has(e.code)) health.markUnavailable(e.code, e.retryAt);
      else setStartError(e?.code ?? "unknown");
    } finally {
      setStarting(false);
    }
  }, [source, designId, baseVersionId, state, intent, addressesNoteIds, health]);

  const cancel = useCallback(async () => {
    if (run) await source.cancel(run.id).catch(() => undefined);
  }, [run, source]);

  if (health.status === "unavailable" || health.status === "error") {
    return <AiUnavailable compact reason={health.reason} retryAt={health.retryAt} className={className} />;
  }

  const note = run?.status === "succeeded" ? (run.output as ChangeNote | null)?.note : null;

  return (
    <div className={cx("flex flex-col gap-2", className)}>
      {active ? (
        <p className="m-0 flex items-center gap-2 text-(length:--ui-fs-sm) text-ink-2" role="status">
          <Spinner size={12} className="text-ai" />
          <span className="flex-1">{t("drafting")}</span>
          <IconButton size="xs" variant="quiet" label={ta("cancel")} icon={<Icon name="close" size={12} />} onPress={() => void cancel()} />
        </p>
      ) : note ? (
        <div className="flex flex-col gap-2">
          <TestDoubleBanner model={run!.model} />
          <figure className="m-0 flex flex-col gap-1 border-l-2 border-ai pl-3">
            <figcaption>
              <AiMark>{t("suggestion")}</AiMark>
            </figcaption>
            <blockquote className="m-0 text-(length:--ui-fs-sm) leading-snug text-ink">{note}</blockquote>
          </figure>
          <div className="flex flex-wrap items-center gap-1.5">
            <Button size="sm" variant="secondary" icon={<Icon name="check" />} onPress={() => onUse(note)}>
              {t("use")}
            </Button>
            <Button size="sm" variant="quiet" onPress={() => void draft()} isPending={starting}>
              {t("again")}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="quiet"
            icon={<Icon name="ai" className="text-ai" />}
            onPress={() => void draft()}
            isPending={starting}
            isDisabled={health.status !== "available"}
          >
            {run && run.status !== "succeeded" ? ta("retry") : t("draft")}
          </Button>
          {run?.error && run.status === "failed" ? (
            <span className="text-(length:--ui-fs-xs) text-ink-3">{t("failed", { reason: te.has(run.error.code) ? te(run.error.code) : te("unknown") })}</span>
          ) : null}
          {startError ? <RunErrorLine code={startError} /> : null}
        </div>
      )}
    </div>
  );
}
