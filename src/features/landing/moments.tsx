/**
 * "Real product moments" for the landing chapters, rendered from live platform data (seeded records are labelled).
 * Nothing here is illustrative: if the data is missing, the moment says so instead of inventing an example.
 */
import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import type { EvidenceDTO, PublicPieceDTO, VersionSummary } from "@/contracts/domain";
import { ScoreTicks } from "@/features/shell/band-mark";
import { cx, DemoDataMark } from "@/features/shell/editorial";
import { getRoleLabels, getSkillLabels } from "@/features/shell/labels-server";
import { routes } from "@/features/shell/routes";

/** The version trail of the featured piece: V-numbers on the Line, design notes, authors, origin, sign-off. */
export async function VersionTrail({ piece, versions }: { piece: PublicPieceDTO | null; versions: VersionSummary[] }) {
  const [t, format, roles] = await Promise.all([getTranslations("landing"), getFormatter(), getRoleLabels()]);
  if (!piece || versions.length === 0) {
    return <p className="border-t border-line pt-5 text-body-sm text-ink-2">{t("chapters.collaborate.momentEmpty")}</p>;
  }
  const ordered = [...versions].sort((a, b) => b.number - a.number);
  return (
    <figure>
      <figcaption className="flex flex-wrap items-center justify-between gap-3 border-t border-ink pt-2.5">
        <span className="font-mono text-label text-ink uppercase">
          {piece.design.title} · {t("chapters.collaborate.versionCount", { count: versions.length })}
        </span>
        {piece.isSeed ? <DemoDataMark /> : null}
      </figcaption>
      <ol className="mt-3">
        {ordered.map((v) => {
          const isFeatured = v.id === piece.version.id;
          return (
            <li key={v.id} className="grid grid-cols-[3.5rem_1fr] gap-x-4 border-b border-line py-4">
              <p className="flex items-start gap-1.5 font-mono text-ui-md text-ink">
                {v.approved ? <span aria-hidden="true" className="mt-[7px] size-1.5 shrink-0 rounded-pill bg-accent" /> : null}
                V{String(v.number).padStart(2, "0")}
              </p>
              <div className="min-w-0">
                <p className={cx("text-body-md", isFeatured ? "text-ink" : "text-ink")}>{v.note || "—"}</p>
                <p className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-ui-md text-ink-2">
                  <span>
                    {v.author.name}
                    {v.credits.length > 1
                      ? ` + ${v.credits
                          .filter((c) => c.userId !== v.author.id)
                          .map((c) => roles.short(c.role))
                          .join(", ")}`
                      : ""}
                  </span>
                  <span>{t(`versions.origin.${v.origin}`)}</span>
                  {v.approved ? <span className="text-ink">{t("versions.approvedMark")}</span> : null}
                  <span className="font-mono">{format.dateTime(new Date(v.createdAt), { day: "numeric", month: "short" })}</span>
                </p>
              </div>
            </li>
          );
        })}
      </ol>
      {piece.credits[0] ? (
        <Link
          href={routes.folio(piece.credits[0].user.handle)}
          className="mt-4 inline-block border-b border-ink pb-0.5 text-body-sm text-ink hover:border-accent hover:text-accent"
        >
          {t("versions.openFolio")}
        </Link>
      ) : null}
    </figure>
  );
}

/** One verified evidence item, set exactly as it appears in the Folio ledger. */
export async function EvidenceMoment({ evidence }: { evidence: EvidenceDTO | null }) {
  const [t, tl, format, roles, skills] = await Promise.all([
    getTranslations("landing"),
    getTranslations("folio.ledger"),
    getFormatter(),
    getRoleLabels(),
    getSkillLabels(),
  ]);
  if (!evidence) return <p className="border-t border-line pt-5 text-body-sm text-ink-2">{t("chapters.prove.momentEmpty")}</p>;
  return (
    <figure>
      <figcaption className="flex flex-wrap items-center justify-between gap-3 border-t border-ink pt-2.5">
        <span className="font-mono text-label text-ink uppercase">
          {tl(`kind.${evidence.kind}`)} · {format.dateTime(new Date(evidence.createdAt), { dateStyle: "medium" })}
        </span>
        {evidence.isSeed ? <DemoDataMark /> : null}
      </figcaption>
      <div className="mt-4 flex flex-col gap-4">
        <p className="font-display text-display-xs">
          {evidence.user.name}
          <span className="text-ink-2"> · {roles.name(evidence.role)}</span>
        </p>
        {evidence.verifier && evidence.verifierRole ? (
          <p className="text-body-sm text-ink-2">
            {t("evidence.verifiedBy", { name: evidence.verifier.name, role: roles.name(evidence.verifierRole) })}
          </p>
        ) : null}
        {evidence.statement ? (
          <blockquote className="border-l border-line-strong pl-4 font-display text-body-lg text-ink">{evidence.statement}</blockquote>
        ) : null}
        {evidence.criteriaScores.length > 0 ? (
          <ul className="grid grid-cols-1 gap-y-1.5 sm:grid-cols-2 sm:gap-x-8">
            {evidence.criteriaScores.map((c) => (
              <li key={c.criterionId} className="flex items-center justify-between gap-4 text-ui-md">
                <span className="truncate text-ink">{c.name}</span>
                <span className="flex shrink-0 items-center gap-2">
                  <ScoreTicks score={c.score} />
                  <span className="font-mono text-ui-sm text-ink-2">{tl("score", { score: c.score })}</span>
                </span>
              </li>
            ))}
          </ul>
        ) : null}
        <p className="text-ui-md text-ink-2">
          <span className="font-mono text-label uppercase">{tl("skills")}</span>{" "}
          {evidence.skills.map((s) => skills.name(s)).join(" · ")}
        </p>
        <Link
          href={routes.evidence(evidence.user.handle, evidence.id)}
          className="self-start border-b border-ink pb-0.5 text-body-sm text-ink hover:border-accent hover:text-accent"
        >
          {t("evidence.openFolio")}
        </Link>
      </div>
    </figure>
  );
}
