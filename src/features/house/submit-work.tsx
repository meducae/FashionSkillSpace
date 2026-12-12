"use client";
/**
 * "Submit your team's work" on the brief page (anchor #submit, linked from uiws's project brief strip).
 * The team picks Line versions and writes a statement; atelier-ai's advisory BriefChecklist sits right before Submit
 * once it ships (D-017, never blocks). POST /api/briefs/:id/submissions.
 */
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { requestJson } from "@/features/shell/api-client";
import { Button, Checkbox, CheckboxGroup, InlineAlert, Radio, RadioGroup, TextArea, toast } from "@/ui";

export interface SubmittableProject {
  id: string;
  title: string;
  pieces: { designId: string; title: string; versionId: string; number: number; approved: boolean }[];
}

export function SubmitWork({ briefId, house, projects }: { briefId: string; house: string; projects: SubmittableProject[] }) {
  const t = useTranslations("house.brief.submit");
  const router = useRouter();
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const project = projects.find((p) => p.id === projectId) ?? projects[0];
  const [versionIds, setVersionIds] = useState<string[]>(
    () => project?.pieces.filter((p) => p.approved).map((p) => p.versionId) ?? [],
  );
  const [statement, setStatement] = useState("");
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  if (!project) return null;

  function submit() {
    setFailed(false);
    startTransition(async () => {
      const res = await requestJson(`/api/briefs/${encodeURIComponent(briefId)}/submissions`, {
        method: "POST",
        body: { projectId: project!.id, statement: statement.trim(), versionIds },
      });
      if (!res.ok) {
        setFailed(true);
        return;
      }
      toast.success(t("submitted"));
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-5">
      {projects.length > 1 ? (
        <RadioGroup
          label={t("project")}
          value={projectId}
          onChange={(v) => {
            setProjectId(v);
            const next = projects.find((p) => p.id === v);
            setVersionIds(next?.pieces.filter((p) => p.approved).map((p) => p.versionId) ?? []);
          }}
        >
          {projects.map((p) => (
            <Radio key={p.id} value={p.id}>
              {p.title}
            </Radio>
          ))}
        </RadioGroup>
      ) : null}

      {project.pieces.length === 0 ? (
        <p className="text-body-sm text-ink-2">{t("noVersions")}</p>
      ) : (
        <CheckboxGroup label={t("versions")} value={versionIds} onChange={setVersionIds} isRequired>
          <div className="flex flex-col gap-2">
            {project.pieces.map((p) => (
              <Checkbox key={p.versionId} value={p.versionId}>
                <span className="text-body-sm text-ink">{p.title}</span>{" "}
                <span className="font-mono text-ui-sm text-ink-2">V{p.number}</span>
                {p.approved ? (
                  <span className="ml-2 inline-flex items-center gap-1.5 text-ui-md text-ink-2">
                    <span aria-hidden="true" className="size-1.5 rounded-pill bg-accent" />
                    {t("approved")}
                  </span>
                ) : null}
              </Checkbox>
            ))}
          </div>
        </CheckboxGroup>
      )}

      <TextArea label={t("statement")} description={t("statementHint")} value={statement} onChange={setStatement} maxLength={4000} />
      {failed ? <InlineAlert tone="danger">{t("failed")}</InlineAlert> : null}
      <div className="flex flex-wrap items-center gap-4">
        <Button variant="primary" size="lg" isPending={pending} isDisabled={versionIds.length === 0} onPress={submit}>
          {pending ? t("submitting") : t("submit", { house })}
        </Button>
        {versionIds.length === 0 && project.pieces.length > 0 ? <p className="text-ui-md text-ink-2">{t("pickOne")}</p> : null}
      </div>
    </div>
  );
}
