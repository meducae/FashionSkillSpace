"use client";
/**
 * Short structured feedback of a Creative Director review: one line per observation (a tone dot, a short title),
 * tied to the garment — the part (flies the viewport to it) and the view it is visible in — with the one-sentence
 * evidence on demand and "Pin as note". Scores are compact (dots), rationale on demand. OWNER: atelier-ai.
 */
import { useTranslations } from "next-intl";
import { useState } from "react";
import { CREATIVE_CRITERIA, type CreativeReview } from "@/contracts/ai";
import type { StandardView } from "@/contracts/design-state";
import { Icon } from "@/icons";
import { Button, cx, nativeFocusRing } from "@/ui";

type Observation = CreativeReview["observations"][number];

function toneOf(o: Observation): string {
  if (o.kind === "strength") return "bg-success";
  if (o.kind === "question") return "bg-info";
  return o.severity === "high" ? "bg-danger" : "bg-warning";
}

export interface FeedbackListProps {
  observations: Observation[];
  partName: (id: string) => string;
  /** observation id → number of the note it was pinned as. */
  pinned: Map<string, number>;
  canPin: boolean;
  pinningId: string | null;
  onPin: (o: Observation) => void;
  onFocusPart: (partId: string) => void;
  /** Turn the viewport to a standard view (optional; without it the view is shown as text). */
  onShowView?: (view: StandardView) => void;
}

export function FeedbackList({ observations, partName, pinned, canPin, pinningId, onPin, onFocusPart, onShowView }: FeedbackListProps) {
  const t = useTranslations("ai.cd");
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  if (!observations.length) return <p className="m-0 text-(length:--ui-fs-sm) text-ink-3">{t("observationsEmpty")}</p>;
  return (
    <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
      {observations.map((o) => {
        const isOpen = open.has(o.id);
        const noteNumber = pinned.get(o.id);
        const kindLabel = o.severity && o.kind === "issue" ? `${t(`kind.${o.kind}`)}, ${t(`severity.${o.severity}`)}` : t(`kind.${o.kind}`);
        return (
          <li key={o.id} className="flex gap-2.5">
            <span aria-hidden className={cx("mt-[7px] size-2 shrink-0 rounded-pill", toneOf(o))} />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => toggle(o.id)}
                className={cx("-mx-1 flex min-h-6 items-start gap-1 rounded-control px-1 py-[3px] text-left", nativeFocusRing)}
              >
                <span className="min-w-0 flex-1 text-(length:--ui-fs-sm) leading-snug font-medium text-ink">
                  <span className="sr-only">{kindLabel}: </span>
                  {o.title}
                </span>
                <Icon name={isOpen ? "chevron-up" : "chevron-down"} size={12} className="mt-1 shrink-0 text-ink-3" label={isOpen ? t("feedback.less") : t("feedback.more")} />
              </button>
              {isOpen ? <p className="m-0 text-(length:--ui-fs-sm) leading-snug text-ink-2">{o.detail}</p> : null}
              {o.partId || o.view || canPin || noteNumber !== undefined ? (
                <div className="flex flex-wrap items-center gap-1">
                  {o.partId ? (
                    <Button size="sm"
                      variant="secondary"
                      icon={<Icon name="frame" size={12} />}
                      onPress={() => onFocusPart(o.partId!)}
                      aria-label={t("showPart", { part: partName(o.partId) })}
                    >
                      {partName(o.partId)}
                    </Button>
                  ) : null}
                  {o.view ? (
                    onShowView ? (
                      <Button size="sm" variant="secondary" icon={<Icon name="views" size={12} />} onPress={() => onShowView(o.view!)}>
                        {t(`view.${o.view}`)}
                      </Button>
                    ) : (
                      <span className="inline-flex h-(--ui-h-sm) items-center gap-1 px-1.5 text-(length:--ui-fs-xs) text-ink-3">
                        <Icon name="views" size={12} />
                        {t(`view.${o.view}`)}
                      </span>
                    )
                  ) : null}
                  {noteNumber !== undefined ? (
                    <span className="inline-flex h-(--ui-h-sm) items-center gap-1 px-1.5 text-(length:--ui-fs-xs) text-ink-2">
                      <Icon name="pin" size={12} />
                      {t("pinned", { number: noteNumber })}
                    </span>
                  ) : canPin ? (
                    <Button size="sm" variant="quiet" icon={<Icon name="pin" size={12} />} onPress={() => onPin(o)} isPending={pinningId === o.id}>
                      {t("pin")}
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function ScoreDots({ score }: { score: number }) {
  return (
    <span aria-hidden className="flex shrink-0 items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={cx("size-1.5 rounded-pill", n <= score ? "bg-ink-2" : "bg-line-strong")} />
      ))}
    </span>
  );
}

export function ScoreList({ scores }: { scores: CreativeReview["scores"] }) {
  const t = useTranslations("ai.cd");
  const [open, setOpen] = useState<string | null>(null);
  const sorted = [...scores].sort(
    (a, b) => Number(CREATIVE_CRITERIA.includes(a.criterionId as never)) - Number(CREATIVE_CRITERIA.includes(b.criterionId as never)),
  );
  return (
    <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
      {sorted.map((s) => {
        const isOpen = open === s.criterionId;
        const fromBrief = !CREATIVE_CRITERIA.includes(s.criterionId as never);
        return (
          <li key={s.criterionId} className="flex flex-col">
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => setOpen(isOpen ? null : s.criterionId)}
              className={cx("-mx-1 flex items-center gap-2 rounded-control px-1 py-1 text-left", nativeFocusRing)}
            >
              <span className="min-w-0 flex-1 truncate text-(length:--ui-fs-sm) text-ink">
                {s.label}
                {fromBrief ? <span className="text-ink-3"> · {t("briefCriterion")}</span> : null}
              </span>
              <ScoreDots score={s.score} />
              <span className="w-7 shrink-0 text-right font-mono text-(length:--ui-fs-xs) text-ink-2 tabular-nums" aria-label={t("scoreValue", { score: s.score })}>
                {t("scoreShort", { score: s.score })}
              </span>
            </button>
            {isOpen ? <p className="m-0 pb-1 text-(length:--ui-fs-xs) leading-snug text-ink-2">{s.rationale}</p> : null}
          </li>
        );
      })}
    </ul>
  );
}
