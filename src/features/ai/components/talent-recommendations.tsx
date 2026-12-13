"use client";
/**
 * AI Talent Intelligence for a house: ranks ONLY the candidates the house's search returned, using verified
 * evidence the house can see. Every claim carries evidence chips that open the Folio ledger; people the AI did
 * not rank are listed so humans still look at them; shortlisting is the house's own action. OWNER: atelier-ai.
 */
import { useFormatter, useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { TalentMatch } from "@/contracts/ai";
import type { AiRunDTO, UserSummary } from "@/contracts/domain";
import { Icon } from "@/icons";
import { Avatar, Button, Disclosure, Link, Skeleton, StatusTag, cx } from "@/ui";
import type { AiEvidenceRef, AiRunDetail } from "../api-types";
import { UNAVAILABLE_CODES, useAiHealth, useAiRun, useContextPreview, useRunHistory } from "../hooks";
import { isTerminal } from "../run-update";
import { AiRequestError, useAiSource } from "../source";
import { AiMark, AiUnavailable, ContextChips, DroppedItems, QueueNote, RunErrorLine, RunMeta, RunTimeline, TestDoubleBanner } from "./parts";

export interface TalentRecommendationsProps {
  briefId: string;
  /** Candidates from the house's talent search (max 12); the AI never ranks anyone else. */
  candidateIds: readonly string[];
  shortlistedIds: ReadonlySet<string>;
  /** The house's own action (platform shortlist), with the run that informed it. */
  onShortlist: (userId: string, runId: string) => void | Promise<void>;
  /** Link for an evidence chip; default `/u/<handle>#evidence-<id>` (the Folio ledger anchor). */
  evidenceHref?: (handle: string, evidenceId: string) => string;
  /** Status of the current run (e.g. to disable other actions while it runs). */
  onRunChange?: (run: AiRunDTO | null) => void;
  /** Show this run instead of the latest ranking for the brief. */
  initialRunId?: string | null;
  /** The page already titles this section: drop the heading, keep the AI mark and the description. */
  hideTitle?: boolean;
  className?: string;
}

const MAX_CANDIDATES = 12;
const FIT_TONE = { strong: "success", promising: "info", partial: "muted" } as const;

const defaultHref = (handle: string, evidenceId: string) => `/u/${encodeURIComponent(handle)}#evidence-${encodeURIComponent(evidenceId)}`;

function sameSet(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  const set = new Set(a);
  return b.every((x) => set.has(x));
}

function EvidenceChip({ id, evidence, person, href }: { id: string; evidence: AiEvidenceRef | undefined; person: UserSummary | undefined; href: string | null }) {
  const t = useTranslations("ai.talent");
  const roles = useTranslations("roles");
  const label = evidence
    ? t("evidenceChip", {
        kind: t(`evidenceKind.${evidence.kind}`),
        where: evidence.redacted ? t("privateProject") : (evidence.project ?? evidence.brief?.title ?? (evidence.verifiedBy ? roles(`roles.${evidence.verifiedBy}.short`) : "")),
      })
    : id;
  const body = (
    <>
      <Icon name={evidence?.redacted ? "lock" : "evidence"} size={12} className="shrink-0 text-ink-3" />
      <span className="truncate">{label}</span>
    </>
  );
  const chip = "inline-flex max-w-full items-center gap-1 rounded-control bg-surface-2 px-2 py-0.5 text-(length:--ui-fs-xs) text-ink-2";
  if (!href || !person) return <span className={chip}>{body}</span>;
  return (
    <Link variant="quiet" href={href} aria-label={t("evidenceOpen", { label })} className={cx(chip, "hover:border-line-strong")}>
      {body}
    </Link>
  );
}

export function TalentRecommendations({
  briefId,
  candidateIds,
  shortlistedIds,
  onShortlist,
  evidenceHref = defaultHref,
  onRunChange,
  initialRunId,
  hideTitle = false,
  className,
}: TalentRecommendationsProps) {
  const t = useTranslations("ai.talent");
  // Under the page's own heading the root is a plain div (no second region with the same name).
  const Root = hideTitle ? "div" : "section";
  const rootLabel = hideTitle ? {} : { "aria-label": t("title") };
  const ta = useTranslations("ai.actions");
  const tc = useTranslations("ai.context");
  const tt = useTranslations("ai.timeline");
  const format = useFormatter();
  const source = useAiSource();
  const health = useAiHealth();

  const ids = useMemo(() => [...new Set(candidateIds)], [candidateIds]);
  const tooMany = ids.length > MAX_CANDIDATES;

  const history = useRunHistory({ briefId, kind: "talent_match" });
  const [chosen, setChosen] = useState<{ runId: string; seed: AiRunDetail | null } | null>(null);
  const runId = chosen?.runId ?? initialRunId ?? history.runs?.[0]?.id ?? null;
  const { detail, refresh } = useAiRun(runId, chosen?.seed ?? null);
  const run = detail?.run ?? null;
  const active = !!run && !isTerminal(run.status);

  const onRunChangeRef = useRef(onRunChange);
  useEffect(() => {
    onRunChangeRef.current = onRunChange;
  }, [onRunChange]);
  useEffect(() => {
    onRunChangeRef.current?.(run);
  }, [run]);

  // A ranking made for a different search is not shown as current.
  const talentContext = detail?.context?.kind === "talent_match" ? detail.context : null;
  const matchesSearch = !talentContext || sameSet(talentContext.candidateIds, ids);
  const showResult = !!run && (active || matchesSearch);

  const request = useMemo(
    () =>
      ids.length > 0 && !tooMany && health.status === "available" && !active
        ? ({ kind: "talent_match", briefId, candidateIds: ids } as const)
        : null,
    [ids, tooMany, health.status, active, briefId],
  );
  const preview = useContextPreview(request);

  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const start = useCallback(async () => {
    setStarting(true);
    setStartError(null);
    try {
      const started = await source.start({ kind: "talent_match", briefId, candidateIds: ids });
      setChosen({ runId: started.run.id, seed: started });
      history.reload();
    } catch (err) {
      const e = err instanceof AiRequestError ? err : null;
      if (e && UNAVAILABLE_CODES.has(e.code)) health.markUnavailable(e.code, e.retryAt);
      else setStartError(e?.code ?? "unknown");
    } finally {
      setStarting(false);
    }
  }, [source, briefId, ids, history, health]);

  const [cancelling, setCancelling] = useState(false);
  const cancel = useCallback(async () => {
    if (!run) return;
    setCancelling(true);
    try {
      await source.cancel(run.id);
      await refresh();
    } finally {
      setCancelling(false);
    }
  }, [run, source, refresh]);

  const [shortlisting, setShortlisting] = useState<string | null>(null);
  const shortlist = useCallback(
    async (userId: string) => {
      if (!run) return;
      setShortlisting(userId);
      try {
        await onShortlist(userId, run.id);
      } finally {
        setShortlisting(null);
      }
    },
    [onShortlist, run],
  );

  const match = run?.status === "succeeded" && showResult ? (run.output as TalentMatch | null) : null;
  const people = new Map((detail?.people ?? []).map((p) => [p.id, p]));
  const ranked = new Set(match?.recommendations.map((r) => r.userId) ?? []);
  const notRanked = match ? (talentContext?.candidateIds ?? ids).filter((id) => !ranked.has(id)) : [];
  const unavailable = health.status === "unavailable" || health.status === "error";

  return (
    <Root {...rootLabel} className={cx("flex flex-col gap-4", className)}>
      <header className="flex flex-col gap-1">
        {hideTitle ? (
          <p className="m-0 flex max-w-[68ch] items-start gap-2 text-(length:--ui-fs-sm) text-ink-3">
            <AiMark className="mt-0.5 shrink-0" />
            <span>{t("subtitle")}</span>
          </p>
        ) : (
          <>
            <div className="flex items-center gap-2">
              <h2 className="m-0 text-(length:--ui-fs-lg) font-semibold text-ink">{t("title")}</h2>
              <AiMark />
            </div>
            <p className="m-0 max-w-[68ch] text-(length:--ui-fs-sm) text-ink-3">{t("subtitle")}</p>
          </>
        )}
      </header>

      {unavailable ? <AiUnavailable reason={health.reason} retryAt={health.retryAt} onCheck={() => void health.refresh()} checking={health.checking} /> : null}

      {!active ? (
        <div className="flex flex-col gap-3">
          {ids.length === 0 ? <p className="m-0 text-(length:--ui-fs-sm) text-ink-3">{t("noCandidates")}</p> : null}
          {tooMany ? <p className="m-0 text-(length:--ui-fs-sm) text-warning">{t("tooMany")}</p> : null}
          {run && !matchesSearch ? <p className="m-0 text-(length:--ui-fs-sm) text-ink-3">{t("searchChanged")}</p> : null}
          {!unavailable && ids.length > 0 && !tooMany ? (
            preview.context ? (
              <ContextChips context={preview.context} />
            ) : preview.error ? (
              <RunErrorLine code={preview.error.code} />
            ) : (
              <div className="flex gap-1">
                {[110, 90, 120].map((w) => (
                  <Skeleton key={w} className="h-5" style={{ width: w }} />
                ))}
              </div>
            )
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant={match ? "secondary" : "primary"}
              icon={<Icon name="ai" className={match ? "text-ai" : undefined} />}
              onPress={start}
              isPending={starting}
              isDisabled={unavailable || ids.length === 0 || tooMany}
            >
              {match ? ta("runAgain") : t("start", { count: ids.length })}
            </Button>
            {startError ? <RunErrorLine code={startError} /> : null}
          </div>
        </div>
      ) : null}

      {run && showResult && (active || run.status === "failed" || run.status === "cancelled") ? (
        <div className="flex flex-col gap-2 border-t border-line pt-3">
          <QueueNote position={detail?.queuePosition ?? null} />
          <RunTimeline kind="talent_match" steps={run.steps} status={run.status} />
          {run.error && run.status !== "cancelled" ? <RunErrorLine code={run.error.code} retryAt={detail?.retryAt} /> : null}
          {active ? (
            <Button size="sm" variant="quiet" onPress={cancel} isPending={cancelling} className="self-start">
              {cancelling ? ta("cancelling") : ta("cancel")}
            </Button>
          ) : null}
        </div>
      ) : null}

      {match && run ? (
        <div className="flex flex-col gap-4">
          <TestDoubleBanner model={run.model} />
          <RunMeta run={run} />
          {match.recommendations.length === 0 ? <p className="m-0 text-(length:--ui-fs-sm) text-ink-2">{t("empty")}</p> : null}
          <ol className="m-0 flex list-none flex-col p-0">
            {match.recommendations.map((rec, index) => {
              const person = people.get(rec.userId);
              const isShortlisted = shortlistedIds.has(rec.userId);
              return (
                <li key={rec.userId} className="flex gap-4 border-t border-line py-4 first:border-t-0 first:pt-0">
                  <span className="w-8 shrink-0 pt-0.5 font-display text-display-xs leading-none text-ink-3" aria-label={t("rank", { rank: index + 1 })}>
                    {index + 1}
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-2.5">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="flex min-w-0 items-center gap-2">
                        <Avatar name={person?.name ?? rec.userId} src={person?.avatarUrl} userId={rec.userId} size="lg" />
                        {person ? (
                          <Link href={`/u/${encodeURIComponent(person.handle)}`} className="truncate text-(length:--ui-fs-md) font-medium text-ink">
                            {person.name}
                          </Link>
                        ) : (
                          <span className="truncate text-(length:--ui-fs-md) font-medium text-ink">{rec.userId}</span>
                        )}
                      </span>
                      <StatusTag tone={FIT_TONE[rec.fit]}>{t(`fit.${rec.fit}`)}</StatusTag>
                      <span className="flex-1" />
                      {isShortlisted ? (
                        <span className="inline-flex items-center gap-1 text-(length:--ui-fs-sm) text-success">
                          <Icon name="check" size={16} />
                          {t("shortlisted")}
                        </span>
                      ) : (
                        <Button size="sm" variant="secondary" icon={<Icon name="plus" />} onPress={() => void shortlist(rec.userId)} isPending={shortlisting === rec.userId}>
                          {t("shortlist")}
                        </Button>
                      )}
                    </div>
                    <p className="m-0 max-w-[72ch] text-(length:--ui-fs-md) leading-relaxed text-ink">{rec.summary}</p>
                    <div className="flex flex-col gap-1.5">
                      <p className="m-0 text-(length:--ui-fs-xs) font-semibold text-ink-3">{t("claims")}</p>
                      <ul className="m-0 flex list-none flex-col gap-2 p-0">
                        {rec.reasons.map((reason, i) => (
                          <li key={i} className="flex flex-col gap-1">
                            <span className="text-(length:--ui-fs-sm) text-ink-2">{reason.claim}</span>
                            <span className="flex flex-wrap gap-1">
                              {reason.evidenceIds.map((id) => (
                                <EvidenceChip
                                  key={id}
                                  id={id}
                                  evidence={talentContext?.evidenceIndex[id]}
                                  person={person}
                                  href={person ? evidenceHref(person.handle, id) : null}
                                />
                              ))}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    {rec.gaps.length ? (
                      <div className="flex flex-col gap-1">
                        <p className="m-0 text-(length:--ui-fs-xs) font-semibold text-ink-3">{t("gaps")}</p>
                        <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
                          {rec.gaps.map((gap, i) => (
                            <li key={i} className="text-(length:--ui-fs-sm) text-ink-3">
                              {gap}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ol>

          {notRanked.length ? (
            <div className="flex flex-col gap-1.5 border-t border-line pt-3">
              <p className="m-0 text-(length:--ui-fs-sm) font-medium text-ink">{t("notRanked")}</p>
              <p className="m-0 text-(length:--ui-fs-xs) text-ink-3">{t("notRankedHint")}</p>
              <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0">
                {notRanked.map((id) => {
                  const person = people.get(id);
                  return (
                    <li key={id} className="text-(length:--ui-fs-sm)">
                      {person ? (
                        <Link href={`/u/${encodeURIComponent(person.handle)}`} aria-label={t("openFolio", { name: person.name })}>
                          {person.name}
                        </Link>
                      ) : (
                        id
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}

          <div className="flex flex-col border-t border-line">
            <Disclosure title={t("method")} level={4}>
              <p className="m-0 max-w-[72ch] px-(--ui-panel-px) pb-3 text-(length:--ui-fs-sm) text-ink-2">{match.method}</p>
            </Disclosure>
            <DroppedItems dropped={run.dropped} />
            {talentContext ? (
              <Disclosure title={tc("title")} level={4}>
                <div className="px-(--ui-panel-px) pb-3">
                  <p className="m-0 mb-2 text-(length:--ui-fs-xs) text-ink-3">{tc("frozen")}</p>
                  <ContextChips context={talentContext} />
                </div>
              </Disclosure>
            ) : null}
            <Disclosure title={tt("label")} level={4}>
              <div className="px-(--ui-panel-px) pb-3">
                <RunTimeline kind="talent_match" steps={run.steps} status={run.status} />
              </div>
            </Disclosure>
          </div>
          <p className="m-0 text-(length:--ui-fs-xs) text-ink-3">
            {format.dateTime(new Date(run.createdAt), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} · {run.requestedBy.name}
          </p>
        </div>
      ) : null}
    </Root>
  );
}
