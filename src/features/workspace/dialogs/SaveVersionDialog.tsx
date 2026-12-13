"use client";
/**
 * Save version: what changed (deterministic), why (the design note), who (per-role credits), and how it looked
 * (previews captured from the viewport at fixed framing so versions line up in comparisons).
 */
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { ChangeNoteSuggestion } from "../integrations/ai";
import type { VersionCredit } from "@/contracts/domain";
import { ROLE_CAPABILITIES, type ProjectRole } from "@/contracts/roles";
import { diffStates } from "@/lib/design-state";
import { Button, Checkbox, ComboBox, ComboBoxItem, Dialog, Disclosure, IconButton, Modal, Select, SelectItem, TextArea, TextField, toast } from "@/ui";
import { ChangeList, useChangeSummary, useNoteSummary } from "../changes/ChangeList";
import { api } from "../data/api";
import { countItems, describeChanges } from "../changes/describe";
import { suggestCreditRole } from "../state/credits";
import type { PendingSave } from "../controller";
import { shallowEqual, useStore } from "../state/store";
import { WsIcon } from "../ui/icons";
import { useWorkspace } from "../WorkspaceContext";
import { DIALOG_FIT } from "./layout";

type Phase = "idle" | "capture" | "upload" | "save";

interface CreditRow extends VersionCredit {
  key: string;
}

const NOTE_MAX = 1000;


export function SaveVersionDialog({ prefill = null }: { prefill?: PendingSave | null }) {
  const t = useTranslations("workspace");
  const tr = useTranslations("roles");
  const { boot, store, lookups, actions, caps } = useWorkspace();
  const { working, base, alternativeId } = useStore(
    store,
    (s) => ({ working: s.history.present, base: s.base, alternativeId: s.alternativeId }),
    shallowEqual,
  );
  const summarize = useChangeSummary();
  const noteSummary = useNoteSummary();

  const changes = useMemo(() => (base ? diffStates(base.state, working) : []), [base, working]);
  const groups = useMemo(() => describeChanges(changes, lookups.describeContext(working)), [changes, lookups, working]);
  const me = boot.project.members.find((m) => m.user.id === boot.viewer.id);
  const myRoles = me?.roles ?? [];
  const suggestedRole = suggestCreditRole(myRoles, changes) ?? myRoles[0] ?? boot.viewer.primaryRole;

  // UX v3: the note is optional and starts from what changed (deterministic); people add why if it helps.
  const [note, setNote] = useState(() => prefill?.note ?? noteSummary(groups).slice(0, NOTE_MAX));
  const [credits, setCredits] = useState<CreditRow[]>(() =>
    prefill?.credits.length
      ? prefill.credits.map((c, i) => ({ ...c, key: i === 0 ? "me" : c.userId }))
      : [{ key: "me", userId: boot.viewer.id, role: suggestedRole, contribution: summarize(groups, 200) }],
  );
  const [phase, setPhase] = useState<Phase>("idle");
  const [progress, setProgress] = useState<{ done: number; total: number }>({ done: 0, total: 0 });
  const [warning, setWarning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  // Notes this version answers: resolved together with the save (fix and feedback travel together).
  const openNotes = caps.has("note.resolve") ? boot.notes.filter((n) => !n.parentId && !n.resolvedAt) : [];
  const [answers, setAnswers] = useState<string[]>([]);

  const alt = boot.design.alternatives.find((a) => a.id === alternativeId);
  const nextNumber = (boot.versions.reduce((n, v) => Math.max(n, v.number), 0) || 0) + 1;
  const laneName = alt?.kind === "main" || !alt ? t("alternatives.line") : alt.name;
  const busy = phase !== "idle";
  const candidates = boot.project.members.filter((m) => !credits.some((c) => c.userId === m.user.id));

  async function submit() {
    if (busy) return;
    setError(null);
    setWarning(null);
    let previews: Awaited<ReturnType<typeof actions.captureAndUpload>> = [];
    try {
      setPhase("capture");
      previews = await actions.captureAndUpload((step, done, total) => {
        setPhase(step);
        setProgress({ done, total });
      });
    } catch {
      // Previews are evidence, not a precondition: save without them and say so.
      setWarning(t("save.previewsFailed"));
      previews = [];
    }
    setPhase("save");
    const result = await actions.saveVersion({
      note: note.trim(),
      credits: credits.map(({ userId, role, contribution }) => ({ userId, role, contribution: contribution.trim() })),
      previews,
    });
    if (result.ok && answers.length > 0) {
      const failed = (await Promise.allSettled(answers.map((id) => api.resolveNote(id)))).filter((r) => r.status === "rejected").length;
      if (failed > 0) toast({ title: t("save.answersFailed", { count: failed }), tone: "danger" });
      actions.refresh();
    }
    setPhase("idle");
    if (!result.ok && !result.conflict) setError(t("save.failed"));
  }

  const phaseLabel =
    phase === "capture"
      ? t("save.phase.capture")
      : phase === "upload"
        ? t("save.phase.upload", { done: progress.done, total: progress.total })
        : phase === "save"
          ? t("save.phase.save")
          : null;

  return (
    // Bounded by the screen so the footer (Save) stays in view; the form scrolls inside (phones, small windows).
    <Modal size="lg" isOpen isDismissable={!busy} onOpenChange={(open) => !open && !busy && actions.closeDialog()} className={DIALOG_FIT}>
      <Dialog
        title={
          alt && alt.kind !== "main"
            ? t("save.titleAlternative", { number: nextNumber, lane: laneName })
            : t("save.title", { number: nextNumber })
        }
        footer={
          <div className="flex w-full items-center gap-3">
            <span className="min-w-0 flex-1 truncate text-ui-xs text-ink-3" role="status" aria-live="polite">
              {phaseLabel ?? (base ? t("save.parent", { number: base.number }) : t("save.first"))}
            </span>
            <Button variant="quiet" size="sm" isDisabled={busy} onPress={() => actions.closeDialog()}>
              {t("common.cancel")}
            </Button>
            <Button variant="primary" size="sm" isPending={busy} onPress={() => void submit()}>
              {t("save.submit", { number: nextNumber })}
            </Button>
          </div>
        }
      >
        <form
          className="flex flex-col gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              void submit();
            }
          }}
        >
          <section className="flex flex-col gap-2">
            <h3 className="text-label text-ink-3 uppercase">{t("save.whatChanged")}</h3>
            {base ? (
              <Disclosure title={t("save.changeCount", { count: countItems(groups), parts: groups.length })} defaultExpanded={countItems(groups) <= 6}>
                <ChangeList groups={groups} dense />
              </Disclosure>
            ) : (
              <p className="text-ui-sm text-ink-2">{t("save.firstVersion")}</p>
            )}
          </section>

          <section className="flex flex-col gap-2">
            <TextArea
              label={t("save.note")}
              description={t("save.noteHelp")}
              value={note}
              onChange={setNote}
              maxLength={NOTE_MAX}
              rows={3}
            />
            <ChangeNoteSuggestion
              designId={boot.design.id}
              baseVersionId={base?.id ?? null}
              state={working}
              addressesNoteIds={answers}
              onUse={(text) => setNote(text.slice(0, NOTE_MAX))}
            />
          </section>

          <section className="flex flex-col gap-2">
            <h3 className="text-label text-ink-3 uppercase">{t("save.credits")}</h3>
            <p className="text-ui-xs text-ink-3">{t("save.creditsHelp")}</p>
            <ul className="flex flex-col gap-2">
              {credits.map((c, i) => {
                const member = lookups.member(c.userId);
                const roles: ProjectRole[] = member?.roles.length ? member.roles : [c.role];
                return (
                  <li key={c.key} className="grid grid-cols-[minmax(0,9rem)_minmax(0,9rem)_minmax(0,1fr)_auto] items-end gap-2">
                    <span className="truncate pb-1.5 text-ui-sm text-ink">{member?.user.name ?? lookups.user(c.userId)?.name ?? c.userId}</span>
                    <Select
                      className="min-w-0"
                      aria-label={t("save.creditRole")}
                      selectedKey={c.role}
                      onSelectionChange={(k) => setCredits((rows) => rows.map((r, j) => (j === i ? { ...r, role: String(k) as ProjectRole } : r)))}
                    >
                      {roles.map((r) => (
                        <SelectItem key={r} id={r}>
                          {tr(`roles.${r}.short`)}
                        </SelectItem>
                      ))}
                    </Select>
                    <TextField
                      className="min-w-0"
                      aria-label={t("save.contribution")}
                      value={c.contribution}
                      maxLength={300}
                      onChange={(v) => setCredits((rows) => rows.map((r, j) => (j === i ? { ...r, contribution: v } : r)))}
                    />
                    {c.key === "me" ? (
                      <span className="w-6" />
                    ) : (
                      <IconButton
                        size="xs"
                        variant="quiet"
                        label={t("save.removeCredit", { name: member?.user.name ?? "" })}
                        icon={<WsIcon name="close" />}
                        onPress={() => setCredits((rows) => rows.filter((_, j) => j !== i))}
                      />
                    )}
                  </li>
                );
              })}
            </ul>
            {candidates.length > 0 && (
              <ComboBox
                aria-label={t("save.addCoAuthor")}
                placeholder={t("save.addCoAuthor")}
                selectedKey={adding}
                onSelectionChange={(k) => {
                  if (k == null) return;
                  const m = boot.project.members.find((x) => x.user.id === String(k));
                  if (!m) return;
                  const role = m.roles.find((r) => ROLE_CAPABILITIES[r].includes("design.version")) ?? m.roles[0] ?? m.user.primaryRole;
                  setCredits((rows) => [...rows, { key: m.user.id, userId: m.user.id, role, contribution: "" }]);
                  setAdding(null);
                }}
              >
                {candidates.map((m) => (
                  <ComboBoxItem key={m.user.id} id={m.user.id} textValue={m.user.name}>
                    {m.user.name} · {m.roles.map((r) => tr(`roles.${r}.short`)).join(", ")}
                  </ComboBoxItem>
                ))}
              </ComboBox>
            )}
          </section>

          {openNotes.length > 0 && (
            <section className="flex flex-col gap-2">
              <h3 className="text-label text-ink-3 uppercase">{t("save.answers")}</h3>
              <ul className="flex flex-col gap-1.5">
                {openNotes.map((n) => {
                  const member = n.author ? lookups.member(n.author.id) : undefined;
                  const role = member?.roles[0];
                  return (
                    <li key={n.id}>
                      <Checkbox
                        isSelected={answers.includes(n.id)}
                        onChange={(on: boolean) => setAnswers((a) => (on ? [...a, n.id] : a.filter((x) => x !== n.id)))}
                      >
                        <span className="text-ui-sm">
                          <span className="font-mono text-ink-2">#{n.number}</span>{" "}
                          <span className="text-ink">{n.kind === "ai" ? t("notes.aiAuthor") : (n.author?.name ?? t("someone"))}</span>
                          {role && n.kind !== "ai" && <span className="text-ink-3"> · {tr(`roles.${role}.short`)}</span>}
                          {n.kind === "fit" && <span className="text-warning"> · {t("notes.kinds.fit")}</span>}
                          <span className="block max-w-[52ch] truncate text-ink-3">{n.body}</span>
                        </span>
                      </Checkbox>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          <section className="flex items-start gap-2 text-ui-xs text-ink-3">
            <WsIcon name="views" className="mt-0.5 shrink-0" />
            <p>{t("save.previews")}</p>
          </section>
          {warning && <p className="text-ui-sm text-warning">{warning}</p>}
          {error && (
            <p className="text-ui-sm text-danger" role="alert">
              {error}
            </p>
          )}
        </form>
      </Dialog>
    </Modal>
  );
}
