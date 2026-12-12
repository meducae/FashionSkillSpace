"use client";
/**
 * Mentor verification: an educator records, for one learner, the skills a specific contribution demonstrated.
 * It becomes evidence on the learner's Folio, weighted by the mentor's credibility (server side). Never self-verified.
 */
import { useDates } from "@/features/workspace/ui/dates";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import type { EvidenceDTO, ProjectMemberDTO } from "@/contracts/domain";
import { ROLE_SKILLS, type SkillId } from "@/contracts/skills";
import { Button, Checkbox, Disclosure, EmptyState, Link, Select, SelectItem, TextArea, toast } from "@/ui";
import { api } from "@/features/workspace/data/api";

const MIN_STATEMENT = 20;
const MAX_SKILLS = 5;

export function MentorVerification({
  projectId,
  viewerId,
  canVerify,
  members,
  evidence,
}: {
  projectId: string;
  viewerId: string | null;
  canVerify: boolean;
  members: ProjectMemberDTO[];
  evidence: EvidenceDTO[];
}) {
  const t = useTranslations("project");
  const tr = useTranslations("roles");
  const ts = useTranslations("skills");
  const dates = useDates();
  const router = useRouter();
  const learners = members.filter((m) => m.user.id !== viewerId && m.roles.some((r) => r !== "mentor"));
  const [learnerId, setLearnerId] = useState<string | null>(null);
  const learner = learners.find((m) => m.user.id === learnerId) ?? null;
  // Skills any of the learner's roles can evidence (the server re-checks).
  const available = [
    ...new Set((learner?.roles ?? []).filter((r) => r !== "mentor").flatMap((r) => ROLE_SKILLS[r])),
  ];
  const [skills, setSkills] = useState<SkillId[]>([]);
  const [statement, setStatement] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const chosen = skills.filter((s) => available.includes(s));
  const valid = !!learner && chosen.length > 0 && chosen.length <= MAX_SKILLS && statement.trim().length >= MIN_STATEMENT;

  async function submit() {
    if (!valid || !learner) return;
    setPending(true);
    setError(null);
    try {
      await api.verifyContribution({ projectId, userId: learner.user.id, skills: chosen, statement: statement.trim() });
      toast({ title: t("mentor.recorded", { name: learner.user.name }), tone: "success" });
      setSkills([]);
      setStatement("");
      router.refresh();
    } catch {
      setError(t("mentor.failed"));
    } finally {
      setPending(false);
    }
  }

  return (
    <section aria-labelledby="mentor-h" className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 border-t border-ink pt-2">
        <span className="font-mono text-label text-ink-3 uppercase">{t("issue", { n: "07" })}</span>
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="mentor-h" className="font-display text-display-xs text-ink">
            {t("mentor.title")}
          </h2>
          <span className="text-ui-sm text-ink-3">{t("mentor.count", { count: evidence.length })}</span>
        </div>
      </div>
      <p className="-mt-2 text-ui-sm text-ink-3">{t("mentor.help")}</p>

      {evidence.length === 0 ? (
        <EmptyState size="compact" align="start" title={t("mentor.empty")} />
      ) : (
        <ul className="flex flex-col">
          {evidence.map((e) => (
            <li key={e.id} className="flex flex-col gap-1 border-b border-line py-3">
              <p className="text-ui-md text-ink">
                <Link href={`/u/${e.user.handle}`} variant="quiet">
                  {e.user.name}
                </Link>{" "}
                <span className="text-ink-3">· {tr(`roles.${e.role}.short`)}</span>
                {e.version && <span className="font-mono text-ui-sm text-ink-3"> · V{e.version.number}</span>}
              </p>
              <p className="text-ui-sm text-ink-2">“{e.statement}”</p>
              <p className="flex flex-wrap gap-1.5 text-ui-xs">
                {e.skills.map((s) => (
                  <span key={s} className="rounded-xs border border-line px-1.5 py-0.5 text-ink-2">
                    {ts(`skills.${s}.name`)}
                  </span>
                ))}
              </p>
              <p className="text-ui-xs text-ink-3">
                {t("mentor.by", { name: e.verifier?.name ?? "—", date: dates.date(e.createdAt) })}
              </p>
            </li>
          ))}
        </ul>
      )}

      {canVerify && (
        <Disclosure title={t("mentor.formTitle")}>
          <form
            className="flex flex-col gap-3 pt-2"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <Select label={t("mentor.learner")} selectedKey={learnerId} onSelectionChange={(k) => setLearnerId(k ? String(k) : null)} placeholder={t("mentor.choose")}>
              {learners.map((m) => (
                <SelectItem key={m.user.id} id={m.user.id}>
                  {m.user.name}
                </SelectItem>
              ))}
            </Select>
            {learner && (
              <>
                <fieldset className="flex flex-col gap-1.5">
                  <legend className="mb-1 text-ui-sm text-ink-2">{t("mentor.skills", { max: MAX_SKILLS })}</legend>
                  {available.map((s) => (
                    <Checkbox
                      key={s}
                      isSelected={chosen.includes(s)}
                      isDisabled={!chosen.includes(s) && chosen.length >= MAX_SKILLS}
                      onChange={(on: boolean) => setSkills((cur) => (on ? [...cur, s] : cur.filter((x) => x !== s)))}
                    >
                      {ts(`skills.${s}.name`)}
                    </Checkbox>
                  ))}
                </fieldset>
                <TextArea
                  label={t("mentor.statement")}
                  description={t("mentor.statementHelp", { min: MIN_STATEMENT })}
                  value={statement}
                  onChange={setStatement}
                  rows={3}
                  maxLength={1200}
                />
              </>
            )}
            {error && (
              <p role="alert" className="text-ui-sm text-danger">
                {error}
              </p>
            )}
            <Button type="submit" variant="primary" size="sm" isPending={pending} isDisabled={!valid} className="self-start">
              {t("mentor.submit")}
            </Button>
          </form>
        </Disclosure>
      )}
    </section>
  );
}
