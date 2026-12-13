"use client";
/**
 * Sign-off review: the proposed version against its base (3D compare + previews), what changed (deterministic),
 * why (design note, credits), the notes, the brief's criteria scored 1–5, and the decision. After approval the page
 * shows exactly which evidence was recorded, for whom, with which skills — the moment work becomes proof.
 */
import { displayPartName } from "@/features/workspace/data/part-name";
import { usePartNames } from "@/features/workspace/data/usePartNames";
import { RelativeTime } from "@/features/workspace/ui/RelativeTime";
import { useDates } from "@/features/workspace/ui/dates";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useNow, useTranslations } from "next-intl";
import type { EvidenceDTO, Locale, ReviewDTO } from "@/contracts/domain";
import { diffStates } from "@/lib/design-state";
import { Icon } from "@/icons";
import { ActionBar, Avatar, Button, DemoDataBadge, Link, StatusTag, Surface, TextArea, ToggleButton, ToggleButtonGroup, toast } from "@/ui";
import { frameClass } from "@/features/shell/editorial";
import { ChangeList } from "@/features/workspace/changes/ChangeList";
import { countItems, describeChanges, type DescribeContext } from "@/features/workspace/changes/describe";
import { ApiRequestError, api } from "@/features/workspace/data/api";
import type { ReviewPageData } from "./data/types";
import { ReviewCompare } from "./components/ReviewCompare";
import { EvidenceRecorded } from "./components/EvidenceRecorded";
import { SCORE_MAX, SCORE_MIN, missingScores, weightedScore } from "./logic/scoring";

type Decision = "approve" | "request_changes" | "comment";

export function ReviewPage({ data }: { data: ReviewPageData }) {
  const t = useTranslations("review");
  const tr = useTranslations("roles");
  const dates = useDates();
  const now = useNow({ updateInterval: 60_000 });
  const locale = useLocale() as Locale;
  const router = useRouter();
  const [review, setReview] = useState<ReviewDTO>(data.review);
  const [evidence, setEvidence] = useState<EvidenceDTO[]>(data.evidence);
  const [scores, setScores] = useState<Record<string, number | undefined>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [summary, setSummary] = useState("");
  const [pending, setPending] = useState<Decision | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { proposed, base, baseAsset } = data;
  const parts = useMemo(() => new Map(baseAsset.manifest.parts.map((p) => [p.id, p])), [baseAsset]);
  const partNames = usePartNames(!!proposed.state.garment);
  const fabrics = useMemo(() => new Map(data.fabrics.map((f) => [f.id, f])), [data.fabrics]);
  const ctx: DescribeContext = useMemo(
    () => ({
      partName: (id) => (parts.has(id) ? displayPartName(parts.get(id)!.name, id, partNames) : null),
      partOrder: (id) => parts.get(id)?.materialIndex ?? 9999,
      fabric: (id) => {
        const f = fabrics.get(id);
        return f ? { name: f.name[locale] || f.name.en, thumbnail: f.thumbnail || null, category: f.category } : null;
      },
      assetName: (id) => data.assetNames[id] ?? (id === baseAsset.id ? baseAsset.name : null),
      accessoryAssetId: (accId) => proposed.state.accessories.find((a) => a.id === accId)?.assetId ?? null,
      colourName: (hex) => data.colourNames[hex.toLowerCase()] ?? null,
    }),
    [parts, partNames, fabrics, locale, data.assetNames, data.colourNames, baseAsset, proposed.state.accessories],
  );
  const groups = useMemo(() => (base ? describeChanges(diffStates(base.state, proposed.state), ctx) : []), [base, proposed, ctx]);

  const caps = new Set(data.project.viewerCapabilities);
  const viewerId = data.viewer?.id ?? null;
  const isReviewer = !!viewerId && review.reviewers.some((u) => u.id === viewerId);
  const canDecide = review.status === "open" && caps.has("review.decide") && viewerId !== review.requestedBy.id;
  // Phones: the bar that leads to the decision form steps aside once the form itself is on screen.
  const decideRef = useRef<HTMLElement>(null);
  const [formInView, setFormInView] = useState(false);
  useEffect(() => {
    const el = decideRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setFormInView(!!entry?.isIntersecting), { threshold: 0.05 });
    io.observe(el);
    return () => io.disconnect();
  }, [canDecide]);
  const criteria = review.criteria;
  const total = weightedScore(criteria, scores);
  const missing = missingScores(criteria, scores);
  const member = (id: string) => data.project.members.find((m) => m.user.id === id);

  async function decide(decision: Decision) {
    setError(null);
    if (!summary.trim()) {
      setError(t("decision.summaryRequired"));
      return;
    }
    if (decision === "approve" && missing.length > 0) {
      setError(t("decision.scoreAll", { count: missing.length }));
      return;
    }
    setPending(decision);
    try {
      const res = await api.decideReview(review.id, {
        decision,
        summary: summary.trim(),
        criteriaScores: criteria
          .filter((c) => scores[c.id] !== undefined)
          .map((c) => ({ criterionId: c.id, score: scores[c.id]!, note: (notes[c.id] ?? "").trim() })),
      });
      setReview(res.review);
      setEvidence(res.evidence);
      setSummary("");
      setScores({});
      setNotes({});
      toast({
        title: decision === "approve" ? t("decision.approvedToast") : decision === "request_changes" ? t("decision.changesToast") : t("decision.commentToast"),
        tone: decision === "approve" ? "success" : "neutral",
      });
      router.refresh();
    } catch (e) {
      setError(e instanceof ApiRequestError && e.status === 403 ? t("decision.forbidden") : t("decision.failed"));
    } finally {
      setPending(null);
    }
  }


  return (
    <Surface kind="editorial" className={frameClass}>
      <header className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-line py-2 sm:h-11 sm:flex-nowrap sm:py-0">
        <nav aria-label={t("breadcrumb")} className="flex w-full min-w-0 items-center gap-1 text-ui-sm sm:w-auto">
          <Link href={`/projects/${data.project.id}`} variant="quiet" className="hidden max-w-56 truncate px-1 text-ink-2 sm:inline">
            {data.project.title}
          </Link>
          <span aria-hidden className="hidden text-ink-3 sm:inline">/</span>
          <Link href={`/projects/${data.project.id}/atelier/${data.design.id}`} variant="quiet" className="max-w-[40%] shrink-0 truncate px-1 text-ink-2 sm:max-w-48">
            {data.design.title}
          </Link>
          <span aria-hidden className="text-ink-3">/</span>
          <h1 className="min-w-0 truncate px-1 text-ink">{review.title}</h1>
        </nav>
        <StatusTag status={review.status} />
        {data.project.isSeed && (
          <span className="text-ui-sm text-ink-3">
            <DemoDataBadge className="inline-flex min-h-6 min-w-6 items-center justify-center" />
          </span>
        )}
        <span className="flex-1" />
        <Link href={`/projects/${data.project.id}/atelier/${data.design.id}`} variant="quiet" className="text-ui-sm whitespace-nowrap">
          {t("openAtelier")}
        </Link>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex min-w-0 flex-col gap-8 py-6 lg:pr-8">
          <section aria-labelledby="compare-h" className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="compare-h" className="font-display text-display-xs text-ink">
                {base
                  ? t.rich("compare.title", {
                      base: base.number,
                      proposed: proposed.number,
                      // The arrow in the text face with thin spaces: the display face draws it as a heavy filled glyph.
                      arrow: (chunks) => <span className="px-1 font-text font-normal text-ink-3">{"\u2009"}{chunks}{"\u2009"}</span>,
                    })
                  : t("compare.first", { proposed: proposed.number })}
              </h2>
              <span className={`inline-flex items-center gap-1.5 text-ui-sm ${proposed.integrity === "verified" ? "text-ink-2" : "text-danger"}`}>
                <Icon name={proposed.integrity === "verified" ? "verified" : "warning"} size={16} />
                {proposed.integrity === "verified" ? t("compare.chain") : t("compare.broken")}
              </span>
            </div>
            {/* Reviewers judge colour on neutral grey: the compare stage is an atelier island on paper. */}
            <Surface kind="atelier" className="rounded-surface p-3">
              <ReviewCompare proposed={proposed} base={base} manifest={baseAsset.manifest} />
            </Surface>
          </section>

          <section aria-labelledby="why-h" className="grid gap-6 xl:grid-cols-2">
            <div className="flex flex-col gap-3">
              <h2 id="why-h" className="text-ui-sm font-medium text-ink-2">
                {t("why.title")}
              </h2>
              <ol className="flex flex-col gap-4">
                {(data.span.length ? data.span : [proposed]).map((v) => (
                  <li key={v.id} className="flex flex-col gap-1.5 border-l border-line pl-4">
                    <p className="flex items-baseline gap-2 text-ui-sm text-ink-3">
                      <span className="font-mono text-ink-2">V{v.number}</span>
                      <span className="text-ink">{v.author.name}</span>
                      <span>· {dates.date(v.createdAt)}</span>
                      {v.origin !== "manual" && <span>· {t(`origin.${v.origin}`)}</span>}
                    </p>
                    <blockquote className="font-display text-body-lg text-ink">“{v.note || t("why.noNote")}”</blockquote>
                    {v.credits.length > 0 && (
                      <ul className="flex flex-col gap-0.5 text-ui-sm">
                        {v.credits.map((c) => (
                          <li key={`${c.userId}-${c.role}`} className="text-ink-2">
                            <span className="text-ink-3">{tr(`roles.${c.role}.short`)}</span> · {member(c.userId)?.user.name ?? c.userId}
                            {c.contribution && <span className="text-ink-3"> — {c.contribution}</span>}
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ol>
              {review.message && (
                <div className="flex flex-col gap-1 border-t border-line pt-3">
                  <p className="text-ui-sm font-medium text-ink-2">{t("why.request", { name: review.requestedBy.name })}</p>
                  <p className="text-ui-md text-ink-2">{review.message}</p>
                </div>
              )}
            </div>
            <div className="flex flex-col gap-3">
              <h2 className="text-ui-sm font-medium text-ink-2">{t("changes.title", { count: countItems(groups) })}</h2>
              {base ? <ChangeList groups={groups} /> : <p className="text-ui-md text-ink-3">{t("changes.first")}</p>}
            </div>
          </section>

          <section aria-labelledby="notes-h" className="flex flex-col gap-3">
            <h2 id="notes-h" className="text-ui-sm font-medium text-ink-2">
              {t("notes.title", { count: data.notes.length })}
            </h2>
            {data.notes.length === 0 ? (
              <p className="text-ui-md text-ink-3">{t("notes.empty")}</p>
            ) : (
              <ul className="flex flex-col">
                {data.notes.map((n) => (
                  <li key={n.id} className="flex flex-col gap-1 border-b border-line py-3">
                    <p className="flex flex-wrap items-baseline gap-2 text-ui-sm text-ink-3">
                      <span className="tabular-nums text-ink-2">#{n.number}</span>
                      <span className="text-ink">{n.kind === "ai" ? t("notes.ai") : (n.author?.name ?? "—")}</span>
                      {n.kind === "fit" && <span className="text-warning">{t("notes.fit")}</span>}
                      {n.anchor?.partId && <span>· {displayPartName(parts.get(n.anchor.partId)?.name, n.anchor.partId, partNames)}</span>}
                      {n.resolvedAt && <span>· {t("notes.resolved")}</span>}
                      <time className="ml-auto" dateTime={n.createdAt}>
                        <RelativeTime value={n.createdAt} now={now} />
                      </time>
                    </p>
                    <p className="text-ui-md whitespace-pre-wrap text-ink">{n.body}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside aria-label={t("decision.label")} className="flex flex-col gap-6 border-l border-line bg-surface px-5 py-6">
          {review.status === "approved" || evidence.length > 0 ? <EvidenceRecorded evidence={evidence} /> : null}

          {review.decisions.length > 0 && (
            <section aria-labelledby="decisions-h" className="flex flex-col gap-3">
              <h2 id="decisions-h" className="text-ui-sm font-medium text-ink-2">
                {t("decisions.title")}
              </h2>
              {review.decisions.map((d) => {
                const scoreMap = Object.fromEntries(d.criteriaScores.map((s) => [s.criterionId, s.score]));
                return (
                  <article key={d.id} className="flex flex-col gap-2 border-b border-line pb-3">
                    <p className="flex items-center gap-2 text-ui-sm">
                      <Icon name={d.decision === "approve" ? "approve" : d.decision === "request_changes" ? "request-changes" : "comment"} size={16} />
                      <span className="text-ink">{d.reviewer.name}</span>
                      <span className="text-ink-3">· {tr(`roles.${d.reviewerRole}.short`)}</span>
                      <span className="ml-auto text-ink-2">{t(`decisions.kind.${d.decision}`)}</span>
                    </p>
                    <p className="text-ui-md text-ink">{d.summary}</p>
                    {d.criteriaScores.length > 0 && (
                      <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-ui-sm">
                        {criteria.map((c) =>
                          scoreMap[c.id] !== undefined ? (
                            <div key={c.id} className="contents">
                              <dt className="text-ink-3">{c.name}</dt>
                              <dd className="tabular-nums text-ink">
                                {scoreMap[c.id]}/{SCORE_MAX}
                              </dd>
                            </div>
                          ) : null,
                        )}
                        <dt className="text-ink-2">{t("decision.weighted")}</dt>
                        <dd className="tabular-nums text-ink">{dates.number(weightedScore(criteria, scoreMap), { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</dd>
                      </dl>
                    )}
                    <p className="text-ui-xs text-ink-3">{dates.dateTime(d.createdAt)}</p>
                  </article>
                );
              })}
            </section>
          )}

          {canDecide ? (
            <section ref={decideRef} aria-labelledby="decide-h" className="flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <h2 id="decide-h" className="scroll-mt-24 font-display text-display-xs text-ink">
                  {t("decision.title")}
                </h2>
                <p className="text-ui-sm text-ink-3">{isReviewer ? t("decision.asReviewer") : t("decision.asDecider")}</p>
              </div>
              {criteria.length > 0 && (
                <fieldset className="flex flex-col gap-4">
                  <legend className="mb-2 flex w-full items-baseline justify-between text-ui-sm text-ink-2">
                    <span>{t("decision.criteria")}</span>
                    <span className="tabular-nums text-ink">{total > 0 ? `${dates.number(total, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} / ${SCORE_MAX}` : "—"}</span>
                  </legend>
                  {criteria.map((c) => (
                    <div key={c.id} className="flex flex-col gap-1.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-ui-md text-ink">{c.name}</span>
                        <span className="tabular-nums text-ui-xs text-ink-3">{c.weight}%</span>
                      </div>
                      {c.description && <p className="text-ui-xs text-ink-3">{c.description}</p>}
                      <ToggleButtonGroup
                        className="w-full"
                        aria-label={t("decision.scoreFor", { name: c.name })}
                        selectionMode="single"
                        selectedKeys={scores[c.id] !== undefined ? [String(scores[c.id])] : []}
                        onSelectionChange={(keys) => {
                          const k = [...keys][0];
                          setScores((s) => ({ ...s, [c.id]: k === undefined ? undefined : Number(k) }));
                        }}
                      >
                        {Array.from({ length: SCORE_MAX - SCORE_MIN + 1 }, (_, i) => String(SCORE_MIN + i)).map((v) => (
                          <ToggleButton key={v} id={v} size="sm" className="flex-1" aria-label={t("decision.scoreLabel", { score: v, max: SCORE_MAX })}>
                            {v}
                          </ToggleButton>
                        ))}
                      </ToggleButtonGroup>
                      <div className="flex justify-between text-ui-xs text-ink-3">
                        <span>{t("decision.scale.low")}</span>
                        <span>{t("decision.scale.mid")}</span>
                        <span>{t("decision.scale.high")}</span>
                      </div>
                      {scores[c.id] !== undefined && (
                        <TextArea
                          aria-label={t("decision.criterionNote", { name: c.name })}
                          placeholder={t("decision.criterionNotePlaceholder")}
                          rows={1}
                          maxLength={600}
                          value={notes[c.id] ?? ""}
                          onChange={(v) => setNotes((n) => ({ ...n, [c.id]: v }))}
                        />
                      )}
                    </div>
                  ))}
                </fieldset>
              )}
              <TextArea
                label={t("decision.summary")}
                description={t("decision.summaryHelp")}
                value={summary}
                onChange={setSummary}
                rows={4}
                maxLength={4000}
                isRequired
              />
              {error && (
                <p role="alert" className="text-ui-sm text-danger">
                  {error}
                </p>
              )}
              <div className="flex flex-col gap-2">
                <Button
                  variant="primary"
                  size="md"
                  icon={<Icon name="approve" size={16} />}
                  isPending={pending === "approve"}
                  isDisabled={pending !== null}
                  onPress={() => void decide("approve")}
                >
                  {t("decision.approve")}
                </Button>
                <Button
                  variant="secondary"
                  size="md"
                  icon={<Icon name="request-changes" size={16} />}
                  isPending={pending === "request_changes"}
                  isDisabled={pending !== null}
                  onPress={() => void decide("request_changes")}
                >
                  {t("decision.requestChanges")}
                </Button>
                <Button variant="quiet" size="md" isPending={pending === "comment"} isDisabled={pending !== null} onPress={() => void decide("comment")}>
                  {t("decision.comment")}
                </Button>
              </div>
              <p className="text-ui-xs text-ink-3">{t("decision.evidenceNote")}</p>
            </section>
          ) : review.status === "open" ? (
            <section aria-labelledby="pending-h" className="flex flex-col gap-4">
              <h2 id="pending-h" className="font-display text-display-xs text-ink">
                {t("pending.title")}
              </h2>
              <ul className="flex flex-col gap-2">
                {review.reviewers.map((u) => {
                  const m = member(u.id);
                  return (
                    <li key={u.id} className="flex items-center gap-2 text-ui-md">
                      <Avatar name={u.name} src={u.avatarUrl} userId={u.id} size="sm" present />
                      <span className="text-ink">{u.name}</span>
                      {m?.roles[0] && <span className="text-ui-sm text-ink-3">· {tr(`roles.${m.roles[0]}.short`)}</span>}
                    </li>
                  );
                })}
              </ul>
              {viewerId === review.requestedBy.id && <p className="text-ui-sm text-ink-3">{t("decision.waitingYou")}</p>}
              {criteria.length > 0 && (
                <div className="flex flex-col gap-1">
                  <h3 className="text-ui-sm font-medium text-ink-2">{t("pending.criteria")}</h3>
                  <dl className="grid grid-cols-[1fr_auto] border-t border-line text-ui-sm">
                    {criteria.map((c) => (
                      <div key={c.id} className="contents">
                        <dt className="border-b border-line py-1.5 text-ink">{c.name}</dt>
                        <dd className="border-b border-line py-1.5 tabular-nums text-ink-3">{c.weight}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}
            </section>
          ) : null}
        </aside>
      </div>
      {/* Phones: the decision form sits at the end of a long page; keep the way to it in reach (above the nav). */}
      {canDecide && !formInView && (
        <ActionBar className="lg:hidden">
          <Button
            variant="primary"
            size="md"
            icon={<Icon name="approve" size={16} />}
            onPress={() => {
              const target = document.getElementById("decide-h");
              target?.scrollIntoView({ behavior: "smooth", block: "start" });
              target?.closest("section")?.querySelector<HTMLElement>("input, textarea, button")?.focus({ preventScroll: true });
            }}
          >
            {t("decision.jump")}
          </Button>
        </ActionBar>
      )}
    </Surface>
  );
}
