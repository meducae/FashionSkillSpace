import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import type { EvidenceDTO } from "@/contracts/domain";
import type { SkillId } from "@/contracts/skills";
import { ScoreTicks } from "@/features/shell/band-mark";
import { cx, DemoDataMark, Eyebrow } from "@/features/shell/editorial";
import { getRoleLabels, getSkillLabels } from "@/features/shell/labels-server";
import { routes } from "@/features/shell/routes";

const num = (n: number) => (Math.round(n * 100) / 100).toString();

/**
 * Why an item weighs what it does — the same factors the platform multiplies to score it (anti-farming rules made
 * visible): verifier tier, outcome, scope, recency, and the repeat / unconfirmed-critique discounts when they apply.
 */
function WeightLine({
  factors,
  weight,
  t,
}: {
  factors: NonNullable<EvidenceDTO["weightFactors"]>;
  weight: number;
  t: (key: string, values?: Record<string, string | number>) => string;
}) {
  const scopeLabel =
    factors.scope >= 0.99 ? t("scopeHouse") : Math.abs(factors.scope - 0.7) < 0.01 ? t("scopeTeam") : Math.abs(factors.scope - 0.6) < 0.01 ? t("scopeMentored") : t("scope");
  const parts = [
    `${t(`tier.${factors.tier}`)} ×${num(factors.credibility)}`,
    `${t("outcome")} ×${num(factors.outcome)}`,
    `${scopeLabel} ×${num(factors.scope)}`,
    `${t("recency")} ×${num(factors.recency)}`,
    ...(factors.repeat < 1 ? [`${t("repeat")} ×${num(factors.repeat)}`] : []),
    ...(factors.critique < 1 ? [`${t("critique")} ×${num(factors.critique)}`] : []),
  ];
  return (
    <p className="mt-3 font-mono text-ui-xs text-ink-2" title={t("label")}>
      <span className="text-ink">{t("total", { value: num(weight) })}</span> = {parts.join(" · ")}
    </p>
  );
}

function previewUrl(e: EvidenceDTO): string | null {
  const p = e.version?.previews;
  if (!p?.length) return null;
  return (p.find((x) => x.view === "three_quarter") ?? p.find((x) => x.view === "front") ?? p[0])?.url ?? null;
}

/**
 * The evidence ledger. Each entry answers: what was judged (version, project, brief), who judged it (and in which
 * role), against which criteria, with what result, when — and which skills it evidences for this person.
 * Entries carry stable anchors (#evidence-<id>) so AI talent recommendations can cite them.
 */
export async function EvidenceLedger({
  evidence,
  handle,
  activeSkill,
}: {
  evidence: EvidenceDTO[];
  handle: string;
  activeSkill: SkillId | null;
}) {
  const [t, tw, format, roles, skills] = await Promise.all([
    getTranslations("folio.ledger"),
    getTranslations("folio.ledger.weights"),
    getFormatter(),
    getRoleLabels(),
    getSkillLabels(),
  ]);

  return (
    <section id="evidence" aria-labelledby="evidence-title" className="scroll-mt-28 py-14 lg:py-20">
      <header className="grid grid-cols-1 gap-x-6 gap-y-4 border-b border-ink pb-6 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-7">
          <Eyebrow>{t("eyebrow")}</Eyebrow>
          <h2 id="evidence-title" className="mt-3 font-display text-display-md">
            {activeSkill ? t("filtered", { skill: skills.name(activeSkill) }) : t("title")}
          </h2>
          <p className="mt-3 max-w-[56ch] text-body-sm text-ink-2">{t("lede")}</p>
        </div>
        <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2 lg:col-span-5 lg:justify-end">
          <p className="font-mono text-ui-sm text-ink-2">{t("count", { count: evidence.length })}</p>
          {activeSkill ? (
            <Link
              href={`${routes.folio(handle)}#evidence`}
              scroll={false}
              className="text-ui-sm tracking-caps text-ink uppercase underline decoration-line-strong underline-offset-4 hover:decoration-ink"
            >
              {t("showAll")}
            </Link>
          ) : null}
        </div>
      </header>

      {evidence.length === 0 ? (
        <p className="py-8 text-body-sm text-ink-2">{activeSkill ? t("emptyFiltered") : t("empty")}</p>
      ) : (
        <ol>
          {evidence.map((e) => {
            const thumb = previewUrl(e);
            return (
              <li
                key={e.id}
                id={`evidence-${e.id}`}
                className="grid scroll-mt-28 grid-cols-1 gap-x-6 gap-y-4 border-b border-line py-6 target:bg-surface-2 lg:grid-cols-12"
              >
                {/* When + what kind of decision */}
                <div className="flex items-start justify-between gap-4 lg:col-span-2 lg:flex-col lg:justify-start lg:gap-2">
                  <p className="font-mono text-ui-sm text-ink">
                    <time dateTime={e.createdAt}>{format.dateTime(new Date(e.createdAt), { dateStyle: "medium" })}</time>
                  </p>
                  <p className="font-mono text-label text-ink-2 uppercase">{t(`kind.${e.kind}`)}</p>
                  {e.isSeed ? <DemoDataMark /> : null}
                </div>

                {/* What was judged */}
                <div className="flex gap-4 lg:col-span-4">
                  {thumb ? (
                    <div className="size-16 shrink-0 overflow-hidden bg-surface-2">
                      {/* eslint-disable-next-line @next/next/no-img-element -- previews come from the authorised blob route */}
                      <img src={thumb} alt="" width={64} height={64} loading="lazy" className="h-full w-full object-contain" />
                    </div>
                  ) : null}
                  <div className="min-w-0">
                    {e.redacted ? (
                      <>
                        <p className="font-display text-display-xs">{t("privateProject")}</p>
                        <p className="text-ui-md text-ink-2">{t("privateNote")}</p>
                      </>
                    ) : e.project ? (
                      <p className="font-display text-display-xs">{e.project.title}</p>
                    ) : null}
                    <p className="mt-1 flex flex-wrap gap-x-3 text-ui-md text-ink-2">
                      {e.version ? <span className="font-mono">{t("version", { number: e.version.number })}</span> : null}
                      <span>{t("as", { role: roles.name(e.role) })}</span>
                    </p>
                    {e.brief ? (
                      <p className="mt-1 text-ui-md">
                        <span className="text-ink-2">{t("brief")}: </span>
                        <Link href={routes.brief(e.brief.id)} className="text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
                          {e.brief.title}
                        </Link>
                        <span className="text-ink-2"> · {e.brief.brand.name}</span>
                      </p>
                    ) : null}
                  </div>
                </div>

                {/* Who judged it, how, and what it evidences */}
                <div className="lg:col-span-6">
                  {e.verifier ? (
                    <p className="text-body-sm">
                      <span className="text-ink-2">{t("verifiedBy")} </span>
                      <Link href={routes.folio(e.verifier.handle)} className="text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
                        {e.verifier.name}
                      </Link>
                      {e.verifierRole ? <span className="text-ink-2"> · {roles.name(e.verifierRole)}</span> : null}
                      {e.verifierOrg ? <span className="text-ink-2">, {e.verifierOrg.name}</span> : null}
                    </p>
                  ) : e.verifierOrg ? (
                    <p className="text-body-sm text-ink-2">
                      {t("verifiedBy")} {e.verifierRole ? `${roles.name(e.verifierRole)}, ` : ""}
                      {e.verifierOrg.name}
                    </p>
                  ) : null}
                  {e.statement ? (
                    <blockquote className="mt-2 border-l border-line-strong pl-4 font-display text-body-lg text-ink">
                      {e.statement}
                    </blockquote>
                  ) : null}
                  {e.criteriaScores.length > 0 ? (
                    <div className="mt-4">
                      <p className="font-mono text-label text-ink-2 uppercase">{t("criteria")}</p>
                      <ul className="mt-2 grid grid-cols-1 gap-x-8 gap-y-1.5 sm:grid-cols-2">
                        {e.criteriaScores.map((c) => (
                          <li key={c.criterionId} className="flex items-center justify-between gap-4 text-ui-md">
                            <span className="truncate text-ink">{c.name}</span>
                            <span className="flex shrink-0 items-center gap-2">
                              <ScoreTicks score={c.score} />
                              <span className="font-mono text-ui-sm text-ink-2">{t("score", { score: c.score })}</span>
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  {e.weightFactors ? <WeightLine factors={e.weightFactors} weight={e.weight} t={tw} /> : null}
                  <p className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-ui-md">
                    <span className="font-mono text-label text-ink-2 uppercase">{t("skills")}</span>
                    {e.skills.map((s) => (
                      <Link
                        key={s}
                        href={`${routes.folio(handle)}?skill=${s}#evidence`}
                        scroll={false}
                        className={cx(
                          "border px-1.5 py-px transition-colors",
                          activeSkill === s ? "border-ink bg-ink text-ink-inverse" : "border-line-strong text-ink hover:border-ink",
                        )}
                      >
                        {skills.name(s)}
                      </Link>
                    ))}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
