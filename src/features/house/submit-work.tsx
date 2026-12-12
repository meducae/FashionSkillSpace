"use client";
/**
 * "Submit your team's work" on the brief page (anchor #submit, linked from uiws's project brief strip).
 * The team picks Line versions and writes a statement; atelier-ai's BriefChecklist sits right before Submit
 * (D-017: advisory, never blocks, counts for nothing). POST /api/briefs/:id/submissions.
 */
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { BriefChecklist } from "@/features/ai";
import { requestJson } from "@/features/shell/api-client";
import { routes } from "@/features/shell/routes";
import { Button, Checkbox, CheckboxGroup, InlineAlert, Radio, RadioGroup, TextArea, toast } from "@/ui";

export interface SubmittableProject {
  id: string;
  title: string;
  pieces: { designId: string; title: string; versionId: string; number: number; approved: boolean }[];
}

const approvedOf = (p: SubmittableProject | undefined) => p?.pieces.filter((x) => x.approved).map((x) => x.versionId) ?? [];

export function SubmitWork({ briefId, house, projects }: { briefId: string; house: string; projects: SubmittableProject[] }) {
  const t = useTranslations("house.brief.submit");
  const tp = useTranslations("discover.piece");
  const router = useRouter();
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  // The effective project is derived on every render, and the selection is kept per project, so a version id can
  // never be posted against a project it does not belong to (e.g. after a refresh drops the submitted project).
  const project = projects.find((p) => p.id === projectId) ?? projects[0];
  const [selection, setSelection] = useState<Record<string, string[]>>({});
  const [statement, setStatement] = useState("");
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  if (!project) return null;
  const owned = new Set(project.pieces.map((p) => p.versionId));
  const versionIds = (selection[project.id] ?? approvedOf(project)).filter((id) => owned.has(id));

  function submit() {
    if (!project || versionIds.length === 0) return;
    setFailed(false);
    startTransition(async () => {
      const res = await requestJson(`/api/briefs/${encodeURIComponent(briefId)}/submissions`, {
        method: "POST",
        body: { projectId: project.id, statement: statement.trim(), versionIds },
      });
      if (!res.ok) {
        setFailed(true);
        return;
      }
      toast.success(t("submitted"));
      router.refresh();
    });
  }

  const versionHref = (versionId: string) => {
    const piece = project.pieces.find((p) => p.versionId === versionId);
    return piece ? routes.atelier(project.id, piece.designId) : routes.project(project.id);
  };

  return (
    <div className="flex flex-col gap-5">
      {projects.length > 1 ? (
        <RadioGroup label={t("project")} value={project.id} onChange={setProjectId}>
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
        <CheckboxGroup
          label={t("versions")}
          value={versionIds}
          onChange={(ids) => setSelection((s) => ({ ...s, [project.id]: ids }))}
          isRequired
        >
          <div className="flex flex-col gap-2">
            {project.pieces.map((p) => (
              <Checkbox key={p.versionId} value={p.versionId}>
                <span className="text-body-sm text-ink">{p.title}</span>{" "}
                <span className="font-mono text-ui-sm text-ink-2">{tp("version", { number: p.number })}</span>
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

      {/* Checks exactly the package that Submit would send; it carries its own heading and advisory line. */}
      {versionIds.length > 0 ? (
        <div className="border-t border-line pt-5">
          <BriefChecklist key={project.id} projectId={project.id} versionIds={versionIds} statement={statement} versionHref={versionHref} />
        </div>
      ) : null}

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
