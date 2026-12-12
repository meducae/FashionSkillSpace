"use client";
/**
 * /studio/briefs/new — a house writes a brief in its own words, saves it as a draft, sets (or lets the AI Project
 * Architect propose) the roles and criteria, and publishes. Every save and publish is a real platform call.
 */
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useMemo, useState, useTransition } from "react";
import type { ProjectPlan } from "@/contracts/ai";
import type { AiRunDTO, BriefDTO } from "@/contracts/domain";
import { ProjectArchitectPlan } from "@/features/ai";
import { PROJECT_ROLES, type ProjectRole } from "@/contracts/roles";
import { requestJson } from "@/features/shell/api-client";
import { cx, Eyebrow } from "@/features/shell/editorial";
import { useRoleLabels } from "@/features/shell/labels";
import { routes } from "@/features/shell/routes";
import {
  Button,
  InlineAlert,
  NumberField,
  Radio,
  RadioGroup,
  Select,
  SelectItem,
  TextArea,
  TextField,
  toast,
} from "@/ui";
import { fieldShell } from "@/ui/field";
import {
  canComposePlan,
  composeHandWrittenPlan,
  toDraftInput,
  type BriefForm,
  type CompensationKind,
  type PortfolioPolicy,
} from "./brief-form";

const HEX = /^#[0-9a-fA-F]{6}$/;
const COMPENSATION: CompensationKind[] = ["paid", "internship", "production", "recognition"];
const POLICIES: PortfolioPolicy[] = ["allowed", "after_decision", "not_allowed"];
const CAST_ROLES = PROJECT_ROLES.filter((r) => r !== "brand_rep");

function Section({ n, title, children }: { n: string; title: string; children: React.ReactNode }) {
  return (
    <section className="grid grid-cols-1 gap-x-[var(--a-grid-gap)] gap-y-5 border-t border-ink pt-6 pb-10 lg:grid-cols-12">
      <div className="lg:col-span-3">
        <Eyebrow>{n}</Eyebrow>
        <h2 className="mt-2 font-display text-display-sm">{title}</h2>
      </div>
      <div className="flex flex-col gap-5 lg:col-span-8 lg:col-start-5">{children}</div>
    </section>
  );
}

function DateField({ label, value, onChange, required }: { label: string; value: string; onChange: (v: string) => void; required?: boolean }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-ui-md font-medium text-ink">{label}</span>
      <input
        type="date"
        value={value}
        required={required}
        onChange={(e) => onChange(e.target.value)}
        className={cx(fieldShell("md"), "px-3 focus:border-focus focus:ring-1 focus:ring-focus")}
      />
    </label>
  );
}

export function BriefWriter({
  initial,
  draftId: initialDraftId,
  houses,
  publisherName,
  aiPlanRunId = null,
}: {
  initial: BriefForm;
  draftId: string | null;
  houses: { id: string; name: string }[];
  publisherName: string;
  aiPlanRunId?: string | null;
}) {
  const t = useTranslations("studio.new");
  const td = useTranslations("discover.brief");
  const roles = useRoleLabels();
  const router = useRouter();
  const [form, setForm] = useState<BriefForm>(initial);
  const [draftId, setDraftId] = useState<string | null>(initialDraftId);
  const [saving, startSave] = useTransition();
  const [publishing, startPublish] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [hex, setHex] = useState("");
  const [aiRunActive, setAiRunActive] = useState(false);
  const set = <K extends keyof BriefForm>(key: K, value: BriefForm[K]) => setForm((f) => ({ ...f, [key]: value }));
  const weightTotal = form.criteria.reduce((s, c) => s + (Number.isFinite(c.weight) ? c.weight : 0), 0);
  const ready = canComposePlan(form);

  const planLabels = useMemo(
    () => ({
      responsibility: (r: ProjectRole) => roles.responsibility(r) ?? roles.name(r),
      milestone: t("milestoneSubmission"),
      taskDeliver: (d: string) => t("taskDeliver", { deliverable: d }),
      taskRole: (r: ProjectRole) => t("taskRole", { role: roles.name(r) }),
    }),
    [roles, t],
  );

  /** Create the draft the first time, update it after. Returns the brief id or null on failure. */
  async function saveDraft(): Promise<string | null> {
    setError(null);
    const res = draftId
      ? await requestJson<BriefDTO>(`/api/briefs/${encodeURIComponent(draftId)}`, { method: "PATCH", body: toDraftInput(form, "update") })
      : await requestJson<BriefDTO>("/api/briefs", { method: "POST", body: toDraftInput(form, "create") });
    if (!res.ok) {
      setError(t("saveFailed"));
      return null;
    }
    if (!draftId) {
      setDraftId(res.data.id);
      router.replace(`${routes.studioNewBrief}?draft=${encodeURIComponent(res.data.id)}`, { scroll: false });
    }
    return res.data.id;
  }

  function onSave() {
    startSave(async () => {
      const id = await saveDraft();
      if (id) toast.success(t("saved"));
    });
  }

  /** Publish with the plan the house edited and approved in the AI Project Architect (attributed to the run). */
  async function onApproveAiPlan(plan: ProjectPlan, runId: string) {
    await new Promise<void>((resolve) => {
      startPublish(async () => {
        const id = await saveDraft();
        if (!id) return resolve();
        const res = await requestJson<BriefDTO>(`/api/briefs/${encodeURIComponent(id)}/publish`, {
          method: "POST",
          body: { plan, aiPlanRunId: runId },
        });
        if (!res.ok) {
          setError(t("publishFailed"));
          return resolve();
        }
        toast.success(t("published"));
        router.push(routes.brief(id));
        resolve();
      });
    });
  }

  function onPublishManual() {
    startPublish(async () => {
      const plan = composeHandWrittenPlan(form, planLabels, new Date().toISOString().slice(0, 10));
      if (!plan) {
        setError(t("needOne"));
        return;
      }
      const id = await saveDraft();
      if (!id) return;
      const res = await requestJson<BriefDTO>(`/api/briefs/${encodeURIComponent(id)}/publish`, {
        method: "POST",
        body: { plan, aiPlanRunId: null },
      });
      if (!res.ok) {
        setError(t("publishFailed"));
        return;
      }
      toast.success(t("published"));
      router.push(routes.brief(id));
    });
  }

  return (
    <div className="flex flex-col">
      <Section n="01" title={t("steps.brief")}>
        {houses.length > 1 ? (
          <Select label={t("house")} selectedKey={form.brandId} onSelectionChange={(k) => set("brandId", String(k))}>
            {houses.map((h) => (
              <SelectItem key={h.id} id={h.id}>
                {h.name}
              </SelectItem>
            ))}
          </Select>
        ) : null}
        <TextField label={t("fields.title")} description={t("fields.titleHint")} value={form.title} onChange={(v) => set("title", v)} isRequired maxLength={140} size="lg" />
        <TextArea label={t("fields.summary")} description={t("fields.summaryHint")} value={form.summary} onChange={(v) => set("summary", v)} maxLength={1200} />
        <TextArea label={t("fields.creativeDirection")} value={form.creativeDirection} onChange={(v) => set("creativeDirection", v)} maxLength={4000} />
        <TextArea label={t("fields.targetAudience")} value={form.targetAudience} onChange={(v) => set("targetAudience", v)} maxLength={1200} />
      </Section>

      <Section n="02" title={t("sections.identity")}>
        <div className="flex flex-col gap-2">
          <p className="text-ui-md font-medium text-ink">{t("fields.palette")}</p>
          <ul className="flex flex-col gap-2">
            {form.palette.map((c, i) => (
              <li key={c} className="flex flex-wrap items-end gap-3 border-b border-line pb-2">
                <span aria-hidden="true" className="mb-1.5 size-7 border border-line" style={{ backgroundColor: c }} />
                <span className="mb-2 w-20 font-mono text-ui-sm text-ink uppercase">{c}</span>
                <TextField
                  aria-label={t("fields.colourName", { hex: c })}
                  placeholder={t("fields.colourNamePlaceholder")}
                  value={form.paletteNames[i] ?? ""}
                  onChange={(v) => set("paletteNames", form.palette.map((_, j) => (j === i ? v : (form.paletteNames[j] ?? ""))))}
                  maxLength={60}
                  className="min-w-48 flex-1"
                />
                <Button
                  size="sm"
                  variant="quiet"
                  aria-label={t("fields.removeColour", { hex: c })}
                  onPress={() => {
                    setForm((f) => ({
                      ...f,
                      palette: f.palette.filter((_, j) => j !== i),
                      paletteNames: f.palette.map((_, j) => f.paletteNames[j] ?? "").filter((_, j) => j !== i),
                    }));
                  }}
                >
                  ×
                </Button>
              </li>
            ))}
          </ul>
          <div className="flex items-end gap-2">
            <TextField
              aria-label={t("fields.palette")}
              description={t("fields.paletteHint")}
              value={hex}
              onChange={setHex}
              placeholder="#8e2c1a"
              className="max-w-48"
              isInvalid={hex.length > 0 && !HEX.test(hex)}
              errorMessage={t("invalidHex")}
            />
            <Button
              isDisabled={!HEX.test(hex) || form.palette.length >= 12}
              onPress={() => {
                const v = hex.toLowerCase();
                if (!form.palette.includes(v)) {
                  setForm((f) => ({
                    ...f,
                    palette: [...f.palette, v],
                    paletteNames: [...f.palette.map((_, j) => f.paletteNames[j] ?? ""), ""],
                  }));
                }
                setHex("");
              }}
            >
              {t("fields.addColour")}
            </Button>
          </div>
        </div>
        <TextArea label={t("fields.values")} description={t("fields.valuesHint")} value={form.values} onChange={(v) => set("values", v)} />
        <TextField label={t("fields.voice")} value={form.voice} onChange={(v) => set("voice", v)} maxLength={600} />
        <TextArea label={t("fields.references")} description={t("fields.referencesHint")} value={form.references} onChange={(v) => set("references", v)} />
      </Section>

      <Section n="03" title={t("sections.scope")}>
        <TextArea label={t("fields.requirements")} description={t("fields.requirementsHint")} value={form.requirements} onChange={(v) => set("requirements", v)} />
        <TextArea label={t("fields.deliverables")} description={t("fields.deliverablesHint")} value={form.deliverables} onChange={(v) => set("deliverables", v)} />
      </Section>

      <Section n="04" title={t("manual.title")}>
        <p className="text-body-sm text-ink-2">{t("manual.lede")}</p>
        <div className="flex flex-col gap-3">
          {form.roles.map((r, i) => (
            <div key={`${r.role}-${i}`} className="grid grid-cols-[1fr_7rem_auto] items-end gap-3">
              <Select
                label={t("manual.role")}
                selectedKey={r.role}
                onSelectionChange={(k) => set("roles", form.roles.map((x, j) => (j === i ? { ...x, role: k as ProjectRole } : x)))}
              >
                {CAST_ROLES.map((role) => (
                  <SelectItem key={role} id={role}>
                    {roles.name(role)}
                  </SelectItem>
                ))}
              </Select>
              <NumberField
                label={t("manual.count")}
                value={r.count}
                minValue={1}
                maxValue={6}
                onChange={(v) => set("roles", form.roles.map((x, j) => (j === i ? { ...x, count: Number.isFinite(v) ? v : 1 } : x)))}
              />
              <Button variant="quiet" onPress={() => set("roles", form.roles.filter((_, j) => j !== i))}>
                {t("manual.removeRole")}
              </Button>
            </div>
          ))}
          <div>
            <Button
              onPress={() => {
                const next = CAST_ROLES.find((r) => !form.roles.some((x) => x.role === r)) ?? "designer";
                set("roles", [...form.roles, { role: next, count: 1 }]);
              }}
              isDisabled={form.roles.length >= 9}
            >
              {t("manual.addRole")}
            </Button>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-3">
          {form.criteria.map((c, i) => (
            <div key={c.id} className="grid grid-cols-[1fr_7rem_auto] items-end gap-3">
              <TextField
                label={t("manual.criterion")}
                value={c.name}
                onChange={(v) => set("criteria", form.criteria.map((x, j) => (j === i ? { ...x, name: v } : x)))}
                maxLength={120}
              />
              <NumberField
                label={t("manual.weight")}
                value={c.weight}
                minValue={0}
                maxValue={100}
                onChange={(v) => set("criteria", form.criteria.map((x, j) => (j === i ? { ...x, weight: Number.isFinite(v) ? v : 0 } : x)))}
              />
              <Button variant="quiet" onPress={() => set("criteria", form.criteria.filter((_, j) => j !== i))}>
                {t("manual.removeCriterion")}
              </Button>
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-4">
            <Button
              onPress={() =>
                set("criteria", [
                  ...form.criteria,
                  { id: `c-${Date.now().toString(36)}`, name: "", description: "", weight: Math.max(0, 100 - weightTotal) },
                ])
              }
              isDisabled={form.criteria.length >= 8}
            >
              {t("manual.addCriterion")}
            </Button>
            {form.criteria.length > 0 ? (
              <p className={cx("font-mono text-ui-sm", weightTotal === 100 ? "text-ink-2" : "text-warning")}>
                {t("manual.weightsTotal", { total: weightTotal })}
              </p>
            ) : null}
          </div>
        </div>
      </Section>

      <Section n="05" title={t("steps.plan")}>
        {draftId ? (
          <ProjectArchitectPlan
            briefId={draftId}
            initialRunId={aiPlanRunId}
            onApprove={onApproveAiPlan}
            isApproving={publishing}
            onRunChange={(run: AiRunDTO | null) => setAiRunActive(!!run && (run.status === "queued" || run.status === "running"))}
          />
        ) : (
          <p className="text-body-sm text-ink-2">{t("planLead")}</p>
        )}
      </Section>

      <Section n="06" title={t("sections.timing")}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <DateField label={t("fields.opensAt")} value={form.opensAt} onChange={(v) => set("opensAt", v)} />
          <DateField label={t("fields.deadline")} value={form.deadline} onChange={(v) => set("deadline", v)} required />
          <DateField label={t("fields.reviewDate")} value={form.reviewDate} onChange={(v) => set("reviewDate", v)} />
        </div>
        <RadioGroup
          label={t("fields.compensation")}
          description={t("fields.compensationHint")}
          value={form.compensationKind || null}
          onChange={(v) => set("compensationKind", v as CompensationKind)}
          isRequired
        >
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {COMPENSATION.map((k) => (
              <Radio key={k} value={k}>
                {td(`compensation.${k}`)}
              </Radio>
            ))}
          </div>
        </RadioGroup>
        <TextArea label={t("fields.compensationDetail")} value={form.compensationDetail} onChange={(v) => set("compensationDetail", v)} maxLength={600} />
        <TextArea label={t("fields.ipTerms")} description={t("fields.ipHint")} value={form.ipTerms} onChange={(v) => set("ipTerms", v)} maxLength={2000} />
        <RadioGroup label={t("fields.portfolioPolicy")} value={form.portfolioPolicy} onChange={(v) => set("portfolioPolicy", v as PortfolioPolicy)}>
          {POLICIES.map((p) => (
            <Radio key={p} value={p}>
              {t(`fields.policy.${p}`)}
            </Radio>
          ))}
        </RadioGroup>
      </Section>

      <section aria-labelledby="publish-title" className="sticky bottom-0 z-20 border-t border-ink bg-bg py-4">
        <h2 id="publish-title" className="sr-only">
          {t("steps.publish")}
        </h2>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="secondary" size="lg" isPending={saving} isDisabled={!form.title.trim() || publishing} onPress={onSave}>
            {saving ? t("saving") : t("save")}
          </Button>
          <Button variant="primary" size="lg" isPending={publishing} isDisabled={!ready || saving || aiRunActive} onPress={onPublishManual}>
            {publishing ? t("publishing") : t("publishManual")}
          </Button>
          <p className="text-ui-md text-ink-2">{ready ? t("handWritten") : t("needOne")}</p>
        </div>
        {error ? <InlineAlert tone="danger" className="mt-3">{error}</InlineAlert> : null}
        <p className="mt-2 text-ui-md text-ink-2">{t("publishesAs", { name: publisherName })}</p>
      </section>
    </div>
  );
}
