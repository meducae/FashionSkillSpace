/**
 * Real product moments for the landing (live platform data; seeded records carry the quiet "Demo" marker once).
 * Nothing is illustrative: without data a moment says so instead of inventing an example.
 */
import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import type { EvidenceDTO, PublicPieceDTO, VersionSummary } from "@/contracts/domain";
import { ScoreTicks } from "@/features/shell/band-mark";
import { cx, DemoDataMark, MetaLine } from "@/features/shell/editorial";
import { getRoleLabels, getSkillLabels } from "@/features/shell/labels-server";
import { routes } from "@/features/shell/routes";

const personLink =
  "rounded-control text-ink underline decoration-line-strong decoration-1 underline-offset-[0.2em] transition-colors hover:decoration-ink outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-focus";

/** "One piece. Many hands.": the featured piece's versions, newest first, each with its authors and the sign-off. */
export async function VersionTrail({ piece, versions }: { piece: PublicPieceDTO | null; versions: VersionSummary[] }) {
  const [t, tp, format, roles] = await Promise.all([
    getTranslations("landing"),
    getTranslations("discover.piece"),
    getFormatter(),
    getRoleLabels(),
  ]);
  if (!piece || versions.length === 0) return <p className="text-body-md text-ink-2">{t("live.piecesEmpty")}</p>;
  const ordered = [...versions].sort((a, b) => b.number - a.number);
  return (
    <figure>
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <span className="font-display text-display-sm font-semibold">{piece.design.title}</span>
        <MetaLine as="span" items={[piece.design.category, piece.isSeed ? <DemoDataMark key="demo" /> : null]} />
      </figcaption>
      <ol className="mt-6 flex flex-col gap-2">
        {ordered.map((v) => {
          const others = v.credits.filter((c) => c.userId !== v.author.id);
          return (
            <li
              key={v.id}
              className={cx(
                "grid grid-cols-[3rem_1fr] gap-x-4 rounded-control px-5 py-4",
                v.approved ? "bg-surface-2" : "bg-surface",
              )}
            >
              <p className="pt-0.5 font-mono text-ui-md text-ink-2">{tp("version", { number: v.number })}</p>
              <div className="min-w-0">
                {v.note ? <p className="text-body-md text-ink">{v.note}</p> : null}
                <MetaLine
                  className={v.note ? "mt-1.5" : undefined}
                  items={[
                    <span key="who">
                      <Link href={routes.folio(v.author.handle)} className={personLink}>
                        {v.author.name}
                      </Link>
                      {others.length > 0 ? ` + ${others.map((c) => roles.short(c.role)).join(", ")}` : null}
                    </span>,
                    t(`versions.origin.${v.origin}`),
                    format.dateTime(new Date(v.createdAt), { day: "numeric", month: "short" }),
                    v.approved ? (
                      <span key="ok" className="inline-flex items-center gap-1.5 text-ink">
                        <span aria-hidden="true" className="size-1.5 rounded-pill bg-accent" />
                        {t("versions.approvedMark")}
                      </span>
                    ) : null,
                  ]}
                />
              </div>
            </li>
          );
        })}
      </ol>
    </figure>
  );
}

/** "Evidence, not activity.": one verified item, as it reads in the Folio ledger. */
export async function EvidenceMoment({ evidence }: { evidence: EvidenceDTO | null }) {
  const [t, tl, format, roles, skills] = await Promise.all([
    getTranslations("landing"),
    getTranslations("folio.ledger"),
    getFormatter(),
    getRoleLabels(),
    getSkillLabels(),
  ]);
  if (!evidence) return <p className="text-body-md text-ink-2">{t("live.piecesEmpty")}</p>;
  return (
    <figure className="flex flex-col gap-6">
      <figcaption>
        <Link href={routes.evidence(evidence.user.handle, evidence.id)} className={cx(personLink, "font-display text-display-sm font-semibold")}>
          {evidence.user.name}
        </Link>
        <MetaLine
          className="mt-2"
          items={[
            roles.name(evidence.role),
            tl(`kind.${evidence.kind}`),
            format.dateTime(new Date(evidence.createdAt), { dateStyle: "medium" }),
            evidence.isSeed ? <DemoDataMark key="demo" /> : null,
          ]}
        />
      </figcaption>
      {evidence.verifier && evidence.verifierRole ? (
        <p className="text-body-md text-ink">
          {t("evidence.verifiedBy", { name: evidence.verifier.name, role: roles.name(evidence.verifierRole) })}
        </p>
      ) : null}
      {evidence.statement ? <blockquote className="max-w-[52ch] text-body-lg text-ink-2">“{evidence.statement}”</blockquote> : null}
      {evidence.criteriaScores.length > 0 ? (
        <ul className="grid grid-cols-1 gap-x-10 gap-y-2.5 sm:grid-cols-2">
          {evidence.criteriaScores.map((c) => (
            <li key={c.criterionId} className="flex items-center justify-between gap-4 text-ui-md">
              <span className="truncate text-ink">{c.name}</span>
              <span className="flex shrink-0 items-center gap-2">
                <ScoreTicks score={c.score} />
                <span className="sr-only">{tl("score", { score: c.score })}</span>
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {evidence.skills.length > 0 ? (
        <p className="text-ui-md text-ink-2">
          {tl("skills")} <span className="text-ink">{evidence.skills.map((s) => skills.name(s)).join(", ")}</span>
        </p>
      ) : null}
    </figure>
  );
}
