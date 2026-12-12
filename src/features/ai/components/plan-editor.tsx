"use client";
/**
 * Editable structured plan (Project Architect output), laid out the way a plan is read: an overview line, the
 * team as a table, a timeline where each milestone carries its tasks, criteria with a live weight total, and
 * the lists. Everything is editable, with live validation (no dependency loops, weights add up to 100, names
 * present). Dependencies can only point to tasks that do not already depend on the task, so a loop cannot be
 * created from the UI. OWNER: atelier-ai.
 */
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import type { ProjectPlan } from "@/contracts/ai";
import { PROJECT_ROLES, type ProjectRole } from "@/contracts/roles";
import { Icon } from "@/icons";
import { Button, IconButton, Menu, MenuItem, MenuTrigger, NumberField, Select, SelectItem, TextArea, TextField, cx } from "@/ui";
import { dependentsOf, hasCycle, normaliseWeights, weightsSum } from "../logic/plan";

export type PlanIssue = "empty" | "titles" | "cycle" | "weights";

export function planIssues(plan: ProjectPlan): PlanIssue[] {
  const issues: PlanIssue[] = [];
  if (!plan.roles.length || !plan.milestones.length || !plan.tasks.length) issues.push("empty");
  const names = [plan.title, ...plan.milestones.map((m) => m.title), ...plan.tasks.map((t) => t.title), ...plan.evaluationCriteria.map((c) => c.name)];
  if (names.some((n) => !n.trim())) issues.push("titles");
  if (hasCycle(plan.tasks)) issues.push("cycle");
  if (plan.evaluationCriteria.length && weightsSum(plan.evaluationCriteria.map((c) => c.weight)) !== 100) issues.push("weights");
  return issues;
}

/** Number of top-level plan fields that differ from the AI draft (for "3 edits to the AI draft"). */
export function countEdits(draft: ProjectPlan, plan: ProjectPlan): number {
  return (Object.keys(draft) as (keyof ProjectPlan)[]).filter((k) => JSON.stringify(draft[k]) !== JSON.stringify(plan[k])).length;
}

/** Raw lines while typing (empty lines and spaces kept so Enter works); cleanPlan() tidies on approve. */
const lines = (text: string) => text.split("\n");
const tidy = (list: string[]) => list.map((l) => l.trim()).filter(Boolean);

/** The plan as it is approved: trimmed text, no empty list entries. */
export function cleanPlan(plan: ProjectPlan): ProjectPlan {
  return {
    ...plan,
    title: plan.title.trim(),
    summary: plan.summary.trim(),
    roles: plan.roles.map((r) => ({ ...r, responsibility: r.responsibility.trim(), why: r.why.trim() })),
    milestones: plan.milestones.map((m) => ({ ...m, title: m.title.trim(), deliverables: tidy(m.deliverables) })),
    tasks: plan.tasks.map((x) => ({ ...x, title: x.title.trim(), description: x.description.trim() })),
    evaluationCriteria: plan.evaluationCriteria.map((c) => ({ ...c, name: c.name.trim(), description: c.description.trim() })),
    deliverables: tidy(plan.deliverables),
    risks: tidy(plan.risks),
    questionsForBrand: tidy(plan.questionsForBrand),
  };
}

function nextKey(prefix: string, keys: string[]): string {
  let n = keys.length + 1;
  while (keys.includes(`${prefix}${n}`)) n++;
  return `${prefix}${n}`;
}

function Block({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="flex flex-col gap-2 border-t border-line pt-4">
      <header className="flex min-h-8 flex-wrap items-center gap-2">
        <h3 className="m-0 flex-1 text-(length:--ui-fs-xs) font-semibold tracking-[0.06em] text-ink-3 uppercase">{title}</h3>
        {action}
      </header>
      {children}
    </section>
  );
}

function ColumnHeads({ heads, className }: { heads: string[]; className: string }) {
  return (
    <div aria-hidden className={cx("grid gap-2 text-(length:--ui-fs-xs) text-ink-3", className)}>
      {heads.map((h, i) => (
        <span key={i} className="truncate">
          {h}
        </span>
      ))}
    </div>
  );
}

/** Multi-select of earlier/independent tasks (a Menu with checkmarks; only loop-free choices are offered). */
function DependsOnPicker({
  label,
  emptyLabel,
  selected,
  options,
  onChange,
}: {
  label: string;
  emptyLabel: string;
  selected: readonly string[];
  options: { id: string; label: string }[];
  onChange: (keys: string[]) => void;
}) {
  const valid = selected.filter((k) => options.some((o) => o.id === k));
  const summary = valid.length ? valid.map((k) => options.find((o) => o.id === k)?.label ?? k).join(", ") : emptyLabel;
  return (
    <MenuTrigger>
      <Button
        size="sm"
        variant="secondary"
        iconEnd={<Icon name="chevron-down" size={12} />}
        aria-label={`${label}: ${summary}`}
        className="w-full min-w-0 justify-between"
      >
        <span className={cx("min-w-0 flex-1 truncate text-left", !valid.length && "text-ink-3")}>{summary}</span>
      </Button>
      <Menu
        aria-label={label}
        selectionMode="multiple"
        selectedKeys={new Set(valid)}
        onSelectionChange={(keys) => onChange(keys === "all" ? options.map((o) => o.id) : [...keys].map(String))}
        items={options}
      >
        {(item) => <MenuItem id={item.id}>{item.label}</MenuItem>}
      </Menu>
    </MenuTrigger>
  );
}

const TEAM_COLS = "grid-cols-[minmax(0,11rem)_4.5rem_minmax(0,1fr)_minmax(0,1fr)_2rem]";
const TASK_COLS = "grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)_2rem]";
const CRIT_COLS = "grid-cols-[minmax(0,12rem)_4.5rem_minmax(0,1fr)_2rem]";

export function PlanEditor({ plan, onChange, isDisabled }: { plan: ProjectPlan; onChange: (plan: ProjectPlan) => void; isDisabled?: boolean }) {
  const t = useTranslations("ai.plan");
  const roles = useTranslations("roles");
  const set = <K extends keyof ProjectPlan>(key: K, value: ProjectPlan[K]) => onChange({ ...plan, [key]: value });
  const roleLabel = (r: ProjectRole) => roles(`roles.${r}.name`);
  const total = weightsSum(plan.evaluationCriteria.map((c) => c.weight));
  const people = plan.roles.reduce((n, r) => n + r.count, 0);
  const lastDay = plan.milestones.reduce((d, m) => Math.max(d, m.dueInDays), 0);

  const updateTask = (key: string, patch: Partial<ProjectPlan["tasks"][number]>) =>
    set("tasks", plan.tasks.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  const removeTask = (key: string) =>
    set("tasks", plan.tasks.filter((x) => x.key !== key).map((x) => ({ ...x, dependsOn: x.dependsOn.filter((d) => d !== key) })));
  const addTask = (milestoneKey: string) =>
    set("tasks", [
      ...plan.tasks,
      { key: nextKey("t", plan.tasks.map((x) => x.key)), title: t("newTask"), description: "", role: plan.roles[0]?.role ?? "designer", milestoneKey, dependsOn: [] },
    ]);

  return (
    <div className={cx("flex flex-col gap-5", isDisabled && "pointer-events-none opacity-60")} aria-disabled={isDisabled || undefined}>
      <p className="m-0 font-mono text-(length:--ui-fs-xs) text-ink-3">
        {t("overview", { people, roles: plan.roles.length, milestones: plan.milestones.length, days: lastDay, tasks: plan.tasks.length, criteria: plan.evaluationCriteria.length })}
      </p>
      <div className="grid gap-3">
        <TextField label={t("fieldTitle")} value={plan.title} onChange={(v) => set("title", v)} maxLength={140} isRequired />
        <TextArea label={t("fieldSummary")} value={plan.summary} onChange={(v) => set("summary", v)} rows={2} maxLength={1200} />
      </div>

      {/* ---------------- team ---------------- */}
      <Block
        title={t("roles")}
        action={
          <Button
            size="sm"
            variant="quiet"
            icon={<Icon name="plus" />}
            isDisabled={plan.roles.length >= PROJECT_ROLES.length}
            onPress={() => {
              const free = PROJECT_ROLES.find((r) => !plan.roles.some((x) => x.role === r));
              if (free) set("roles", [...plan.roles, { role: free, count: 1, responsibility: "", why: "" }]);
            }}
          >
            {t("addRole")}
          </Button>
        }
      >
        <ColumnHeads className={TEAM_COLS} heads={[t("role"), t("count"), t("responsibility"), t("why"), ""]} />
        {plan.roles.map((r, i) => (
          <div key={r.role} className={cx("grid items-start gap-2", TEAM_COLS)}>
            <Select
              aria-label={t("role")}
              size="sm"
              value={r.role}
              onChange={(key) => {
                const role = key as ProjectRole;
                if (!plan.roles.some((x, j) => j !== i && x.role === role)) set("roles", plan.roles.map((x, j) => (j === i ? { ...x, role } : x)));
              }}
              items={PROJECT_ROLES.map((role) => ({ id: role, label: roleLabel(role) }))}
              disabledKeys={PROJECT_ROLES.filter((role) => plan.roles.some((x, j) => j !== i && x.role === role))}
            >
              {(item) => <SelectItem id={item.id}>{item.label}</SelectItem>}
            </Select>
            <NumberField
              aria-label={t("count")}
              size="sm"
              showSteppers={false}
              value={r.count}
              minValue={1}
              maxValue={6}
              step={1}
              onChange={(v) => Number.isFinite(v) && set("roles", plan.roles.map((x, j) => (j === i ? { ...x, count: v } : x)))}
            />
            <TextField
              aria-label={t("responsibility")}
              size="sm"
              value={r.responsibility}
              onChange={(v) => set("roles", plan.roles.map((x, j) => (j === i ? { ...x, responsibility: v } : x)))}
              maxLength={400}
            />
            <TextField
              aria-label={t("why")}
              size="sm"
              value={r.why}
              onChange={(v) => set("roles", plan.roles.map((x, j) => (j === i ? { ...x, why: v } : x)))}
              maxLength={400}
            />
            <IconButton
              size="sm"
              variant="quiet"
              label={t("removeItem", { name: roleLabel(r.role) })}
              icon={<Icon name="trash" />}
              isDisabled={plan.roles.length <= 1}
              onPress={() => set("roles", plan.roles.filter((_, j) => j !== i))}
            />
          </div>
        ))}
      </Block>

      {/* ---------------- timeline: milestones with their tasks ---------------- */}
      <Block
        title={t("timeline")}
        action={
          <Button
            size="sm"
            variant="quiet"
            icon={<Icon name="plus" />}
            isDisabled={plan.milestones.length >= 10}
            onPress={() => {
              const key = nextKey("m", plan.milestones.map((m) => m.key));
              set("milestones", [...plan.milestones, { key, title: t("newMilestone"), dueInDays: Math.min(365, lastDay + 7), deliverables: [] }]);
            }}
          >
            {t("addMilestone")}
          </Button>
        }
      >
        <ol className="m-0 flex list-none flex-col gap-4 p-0">
          {plan.milestones.map((m, i) => {
            const tasks = plan.tasks.filter((x) => x.milestoneKey === m.key);
            return (
              <li key={m.key} className="flex flex-col gap-2 border-l-2 border-line-strong pl-3">
                <div className="grid grid-cols-[minmax(0,1fr)_6rem_2rem] items-start gap-2">
                  <TextField
                    aria-label={t("milestoneTitle")}
                    size="sm"
                    value={m.title}
                    onChange={(v) => set("milestones", plan.milestones.map((x, j) => (j === i ? { ...x, title: v } : x)))}
                    maxLength={140}
                    isRequired
                    prefix={<span className="font-mono text-(length:--ui-fs-xs) text-ink-3">{i + 1}</span>}
                  />
                  <NumberField
                    aria-label={t("dueInDays")}
                    size="sm"
                    showSteppers={false}
                    value={m.dueInDays}
                    minValue={0}
                    maxValue={365}
                    step={1}
                    unit={t("dayUnit")}
                    onChange={(v) => Number.isFinite(v) && set("milestones", plan.milestones.map((x, j) => (j === i ? { ...x, dueInDays: v } : x)))}
                  />
                  <IconButton
                    size="sm"
                    variant="quiet"
                    label={t("removeItem", { name: m.title || m.key })}
                    icon={<Icon name="trash" />}
                    isDisabled={plan.milestones.length <= 1}
                    onPress={() => {
                      const rest = plan.milestones.filter((_, j) => j !== i);
                      // Tasks of a removed milestone move to the first remaining one (nothing is silently lost).
                      onChange({ ...plan, milestones: rest, tasks: plan.tasks.map((x) => (x.milestoneKey === m.key ? { ...x, milestoneKey: rest[0].key } : x)) });
                    }}
                  />
                </div>
                <TextArea
                  aria-label={t("deliverables")}
                  placeholder={t("deliverablesPlaceholder")}
                  value={m.deliverables.join("\n")}
                  onChange={(v) => set("milestones", plan.milestones.map((x, j) => (j === i ? { ...x, deliverables: lines(v).slice(0, 8) } : x)))}
                  rows={1}
                />
                {tasks.length ? <ColumnHeads className={TASK_COLS} heads={[t("taskTitle"), t("role"), t("milestone"), t("dependsOn"), ""]} /> : null}
                {tasks.map((task) => {
                  const blocked = dependentsOf(plan.tasks, task.key);
                  const options = plan.tasks.filter((x) => x.key !== task.key && !blocked.has(x.key));
                  return (
                    <div key={task.key} className="flex flex-col gap-1">
                      <div className={cx("grid items-start gap-2", TASK_COLS)}>
                        <TextField
                          aria-label={t("taskTitle")}
                          size="sm"
                          value={task.title}
                          onChange={(v) => updateTask(task.key, { title: v })}
                          maxLength={140}
                          isRequired
                        />
                        <Select
                          aria-label={t("role")}
                          size="sm"
                          value={task.role}
                          onChange={(key) => updateTask(task.key, { role: key as ProjectRole })}
                          items={PROJECT_ROLES.map((role) => ({ id: role, label: roleLabel(role) }))}
                        >
                          {(item) => <SelectItem id={item.id}>{item.label}</SelectItem>}
                        </Select>
                        <Select
                          aria-label={t("milestone")}
                          size="sm"
                          value={task.milestoneKey}
                          onChange={(key) => updateTask(task.key, { milestoneKey: String(key) })}
                          items={plan.milestones.map((x) => ({ id: x.key, label: x.title || x.key }))}
                        >
                          {(item) => <SelectItem id={item.id}>{item.label}</SelectItem>}
                        </Select>
                        <DependsOnPicker
                          label={t("dependsOn")}
                          emptyLabel={t("noDeps")}
                          selected={task.dependsOn}
                          options={options.map((o) => ({ id: o.key, label: o.title || o.key }))}
                          onChange={(keys) => updateTask(task.key, { dependsOn: keys.slice(0, 6) })}
                        />
                        <IconButton
                          size="sm"
                          variant="quiet"
                          label={t("removeItem", { name: task.title || task.key })}
                          icon={<Icon name="trash" />}
                          isDisabled={plan.tasks.length <= 1}
                          onPress={() => removeTask(task.key)}
                        />
                      </div>
                      <TextField
                        aria-label={t("description")}
                        placeholder={t("descriptionPlaceholder")}
                        size="sm"
                        value={task.description}
                        onChange={(v) => updateTask(task.key, { description: v })}
                        maxLength={600}
                        className="mr-10"
                      />
                    </div>
                  );
                })}
                <Button size="xs" variant="quiet" icon={<Icon name="plus" size={12} />} onPress={() => addTask(m.key)} isDisabled={plan.tasks.length >= 40} className="self-start">
                  {t("addTask")}
                </Button>
              </li>
            );
          })}
        </ol>
      </Block>

      {/* ---------------- criteria ---------------- */}
      <Block
        title={t("criteria")}
        action={
          <span className="flex flex-wrap items-center gap-2">
            <span className={cx("font-mono text-(length:--ui-fs-xs) tabular-nums", total === 100 ? "text-ink-3" : "text-warning")} role="status">
              {t("weightsTotal", { total })}
            </span>
            <Button
              size="sm"
              variant="quiet"
              isDisabled={total === 100 || plan.evaluationCriteria.length === 0}
              onPress={() => {
                const weights = normaliseWeights(plan.evaluationCriteria.map((c) => c.weight));
                set("evaluationCriteria", plan.evaluationCriteria.map((c, j) => ({ ...c, weight: weights[j] })));
              }}
            >
              {t("normalise")}
            </Button>
            <Button
              size="sm"
              variant="quiet"
              icon={<Icon name="plus" />}
              isDisabled={plan.evaluationCriteria.length >= 8}
              onPress={() =>
                set("evaluationCriteria", [
                  ...plan.evaluationCriteria,
                  { key: nextKey("c", plan.evaluationCriteria.map((c) => c.key)), name: t("newCriterion"), description: "", weight: 0 },
                ])
              }
            >
              {t("addCriterion")}
            </Button>
          </span>
        }
      >
        <ColumnHeads className={CRIT_COLS} heads={[t("criterionName"), t("weight"), t("description"), ""]} />
        {plan.evaluationCriteria.map((c, i) => (
          <div key={c.key} className={cx("grid items-start gap-2", CRIT_COLS)}>
            <TextField
              aria-label={t("criterionName")}
              size="sm"
              value={c.name}
              onChange={(v) => set("evaluationCriteria", plan.evaluationCriteria.map((x, j) => (j === i ? { ...x, name: v } : x)))}
              maxLength={120}
              isRequired
            />
            <NumberField
              aria-label={t("weight")}
              size="sm"
              showSteppers={false}
              value={c.weight}
              minValue={0}
              maxValue={100}
              step={1}
              onChange={(v) => Number.isFinite(v) && set("evaluationCriteria", plan.evaluationCriteria.map((x, j) => (j === i ? { ...x, weight: v } : x)))}
            />
            <TextField
              aria-label={t("description")}
              size="sm"
              value={c.description}
              onChange={(v) => set("evaluationCriteria", plan.evaluationCriteria.map((x, j) => (j === i ? { ...x, description: v } : x)))}
              maxLength={400}
            />
            <IconButton
              size="sm"
              variant="quiet"
              label={t("removeItem", { name: c.name || c.key })}
              icon={<Icon name="trash" />}
              isDisabled={plan.evaluationCriteria.length <= 1}
              onPress={() => set("evaluationCriteria", plan.evaluationCriteria.filter((_, j) => j !== i))}
            />
          </div>
        ))}
      </Block>

      {/* ---------------- lists ---------------- */}
      <Block title={t("lists")}>
        <div className="grid gap-3 md:grid-cols-3">
          <TextArea
            label={t("projectDeliverables")}
            description={t("oneLine")}
            value={plan.deliverables.join("\n")}
            onChange={(v) => set("deliverables", lines(v).slice(0, 12))}
            rows={3}
          />
          <TextArea label={t("risks")} description={t("oneLine")} value={plan.risks.join("\n")} onChange={(v) => set("risks", lines(v).slice(0, 8))} rows={3} />
          <TextArea
            label={t("questions")}
            description={t("oneLine")}
            value={plan.questionsForBrand.join("\n")}
            onChange={(v) => set("questionsForBrand", lines(v).slice(0, 8))}
            rows={3}
          />
        </div>
      </Block>
    </div>
  );
}
