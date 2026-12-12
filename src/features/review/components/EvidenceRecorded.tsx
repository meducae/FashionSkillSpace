"use client";
/**
 * "Evidence recorded" — exactly what this sign-off turned into proof, for whom, with which skills (scope-aware:
 * only skills the person's own changes demonstrated, D-012/D-014). Each item links to the person's Folio.
 */
import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import type { EvidenceDTO } from "@/contracts/domain";
import { Icon } from "@/icons";
import { Link } from "@/ui";

export function EvidenceRecorded({ evidence }: { evidence: EvidenceDTO[] }) {
  const t = useTranslations("review");
  const tr = useTranslations("roles");
  const ts = useTranslations("skills");
  return (
    <section aria-labelledby="evidence-h" className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <Icon name="evidence" size={20} className="text-success" />
        <h2 id="evidence-h" className="font-display text-display-xs text-ink">
          {t("evidence.title")}
        </h2>
      </div>
      {evidence.length === 0 ? (
        <p className="text-ui-md text-ink-3">{t("evidence.none")}</p>
      ) : (
        <>
          <p className="text-ui-sm text-ink-3">{t("evidence.help")}</p>
          <ul className="flex flex-col">
            {evidence.map((e, i) => (
              <motion.li
                key={e.id}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, delay: i * 0.08, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-col gap-1.5 border-b border-line py-3"
              >
                <p className="flex flex-wrap items-baseline gap-x-2 text-ui-md">
                  <Link href={`/u/${e.user.handle}`} variant="quiet" className="text-ink">
                    {e.user.name}
                  </Link>
                  <span className="text-ui-sm text-ink-3">
                    {tr(`roles.${e.role}.short`)} · {t(`evidence.kind.${e.kind}`)}
                  </span>
                </p>
                {e.redacted ? (
                  <p className="text-ui-sm text-ink-3">{t("evidence.private")}</p>
                ) : (
                  <>
                    <ul className="flex flex-wrap gap-1.5" aria-label={t("evidence.skills")}>
                      {e.skills.map((s) => (
                        <li key={s} className="rounded-xs border border-success/50 px-1.5 py-0.5 text-ui-xs text-ink">
                          {ts(`skills.${s}.name`)}
                        </li>
                      ))}
                    </ul>
                    {e.statement && <p className="text-ui-sm text-ink-2">{e.statement}</p>}
                    <p className="text-ui-xs text-ink-3">
                      {e.verifier ? t("evidence.verifiedBy", { name: e.verifier.name }) : t("evidence.selfCritique")}
                      {e.isSeed ? ` · ${t("evidence.demo")}` : ""}
                    </p>
                  </>
                )}
              </motion.li>
            ))}
          </ul>
          <p className="text-ui-xs text-ink-3">{t("evidence.method")}</p>
        </>
      )}
    </section>
  );
}
