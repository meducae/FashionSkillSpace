"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import type { AlternativeKind, VersionDetail, VersionSummary } from "@/contracts/domain";
import type { ReviewerOptionDTO } from "@/contracts/api";
import { diffStates } from "@/lib/design-state";
import {
  AlertDialog,
  Button,
  Checkbox,
  Dialog,
  Kbd,
  Modal,
  RadioGroup,
  Radio,
  Select,
  SelectItem,
  TextArea,
  TextField,
  toast,
} from "@/ui";
import { ChangeList } from "../changes/ChangeList";
import { describeChanges } from "../changes/describe";
import { ApiRequestError, api } from "../data/api";
import { SHORTCUT_GROUPS, SHORTCUT_SPEC } from "../keyboard/shortcuts";
import type { RebaseResult } from "../state/rebase";
import type { PendingSave } from "../controller";
import { shallowEqual, useStore } from "../state/store";
import { isDirty } from "../state/workspace";
import { useWorkspace } from "../WorkspaceContext";
import { SaveVersionDialog } from "./SaveVersionDialog";
import { GarmentDialog } from "./GarmentDialog";
import { DIALOG_FIT } from "./layout";
import { InviteDialog } from "@/features/project/components/InviteDialog";

const ALT_KINDS: Exclude<AlternativeKind, "main">[] = ["colourway", "fabrication", "silhouette", "styling"];

function SignoffDialog({ versionId }: { versionId: string }) {
  const t = useTranslations("workspace");
  const tr = useTranslations("roles");
  const router = useRouter();
  const { boot, lookups, actions } = useWorkspace();
  const version = lookups.version(versionId);
  // Who may decide, from the server's own rule (members with review.decide and, for a brief, the house's people).
  const [reviewers, setReviewers] = useState<ReviewerOptionDTO[] | null>(null);
  const [reviewersFailed, setReviewersFailed] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [invited, setInvited] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  useEffect(() => {
    let live = true;
    api.reviewers(boot.project.id).then(
      (list) => {
        if (!live) return;
        const others = list.filter((r) => r.user.id !== boot.viewer.id);
        setReviewers(others);
        setSelected(others.map((r) => r.user.id));
      },
      () => live && setReviewersFailed(true),
    );
    return () => {
      live = false;
    };
  }, [boot.project.id, boot.viewer.id]);
  // Default comparison — "what changed since the reviewer last looked": the newest earlier version on this lane that
  // a sign-off already decided on (approved or changes requested), else the newest approved one, else the parent.
  const candidates = boot.versions.filter((v) => v.id !== versionId && version && v.number < version.number);
  const sameLane = [...candidates].reverse().filter((v) => v.alternativeId === version?.alternativeId);
  const decided = new Set(
    boot.reviews.filter((r) => r.status === "approved" || r.status === "changes_requested").map((r) => r.version.id),
  );
  const defaultBase =
    sameLane.find((v) => decided.has(v.id))?.id ?? sameLane.find((v) => v.approved)?.id ?? version?.parentId ?? null;
  const [baseId, setBaseId] = useState<string | null>(defaultBase);
  const [title, setTitle] = useState(version ? t("signoff.defaultTitle", { number: version.number, piece: boot.design.title }) : "");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!version) return null;
  const criteria = boot.brief?.evaluationCriteria ?? [];

  async function submit() {
    if (!title.trim() || selected.length === 0) return;
    setPending(true);
    setError(null);
    try {
      const review = await api.requestReview(boot.design.id, {
        versionId,
        baseVersionId: baseId,
        title: title.trim(),
        message: message.trim(),
        reviewerIds: selected,
      });
      actions.closeDialog();
      actions.refresh();
      toast({
        title: t("signoff.sent", { number: version!.number }),
        tone: "success",
        action: { label: t("signoff.open"), onAction: () => router.push(`/projects/${boot.project.id}/reviews/${review.id}`) },
      });
    } catch (e) {
      setError(e instanceof ApiRequestError && e.code === "review_exists" ? t("signoff.exists") : t("signoff.failed"));
    } finally {
      setPending(false);
    }
  }

  return (
    <Modal className={DIALOG_FIT} isOpen isDismissable={!pending} onOpenChange={(o) => !o && actions.closeDialog()}>
      <Dialog
        title={t("signoff.title", { number: version.number })}
        footer={
          <div className="flex w-full justify-end gap-2">
            <Button variant="quiet" size="sm" onPress={() => actions.closeDialog()}>
              {t("common.cancel")}
            </Button>
            <Button variant="primary" size="sm" isPending={pending} isDisabled={!title.trim() || selected.length === 0} onPress={() => void submit()}>
              {t("signoff.submit")}
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <p className="text-ui-sm text-ink-2">{version.note || t("signoff.noNote")}</p>
          <TextField label={t("signoff.titleLabel")} value={title} onChange={setTitle} maxLength={140} isRequired />
          <TextArea label={t("signoff.message")} description={t("signoff.messageHelp")} value={message} onChange={setMessage} rows={3} maxLength={2000} />
          <Select
            label={t("signoff.compareWith")}
            selectedKey={baseId ?? "__none"}
            onSelectionChange={(k) => setBaseId(String(k) === "__none" ? null : String(k))}
          >
            <SelectItem id="__none">{t("signoff.noBase")}</SelectItem>
            {[...candidates].reverse().map((v) => (
              <SelectItem key={v.id} id={v.id} textValue={`V${v.number}`}>
                V{v.number} · {v.author.name}
                {v.approved ? ` · ${t("timeline.approved")}` : ""}
              </SelectItem>
            ))}
          </Select>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-label text-ink-3 uppercase">{t("signoff.reviewers")}</legend>
            {reviewersFailed ? (
              <p className="text-ui-sm text-danger">{t("signoff.reviewersFailed")}</p>
            ) : reviewers === null ? (
              <p className="text-ui-sm text-ink-3" aria-busy>
                {t("signoff.reviewersLoading")}
              </p>
            ) : reviewers.length === 0 ? (
              // Nobody can approve yet: invite an art director right here (UX v3, product P0 — no dead end).
              <div className="flex flex-col items-start gap-2">
                <p className="text-ui-sm text-warning">{t("signoff.noReviewers")}</p>
                {invited ? (
                  <p role="status" className="text-ui-sm text-ink-2">
                    {t("signoff.invited", { name: invited })}
                  </p>
                ) : boot.project.viewerCapabilities.includes("member.manage") ? (
                  <Button variant="secondary" size="sm" onPress={() => setInviting(true)}>
                    {t("signoff.inviteArtDirector")}
                  </Button>
                ) : null}
                <InviteDialog
                  projectId={boot.project.id}
                  isOpen={inviting}
                  onOpenChange={setInviting}
                  defaultRole="art_director"
                  onInvited={(invitation) => setInvited(invitation.invitee.name)}
                />
              </div>
            ) : (
              reviewers.map((m) => (
                <Checkbox
                  key={m.user.id}
                  isSelected={selected.includes(m.user.id)}
                  onChange={(on: boolean) => setSelected((s) => (on ? [...s, m.user.id] : s.filter((id) => id !== m.user.id)))}
                >
                  {m.user.name} ·{" "}
                  {m.via === "house" && m.house ? m.house.name : m.roles.map((r) => tr(`roles.${r}.short`)).join(", ")}
                </Checkbox>
              ))
            )}
          </fieldset>
          {criteria.length > 0 && (
            <div className="flex flex-col gap-1">
              <h3 className="text-label text-ink-3 uppercase">{t("signoff.criteria")}</h3>
              <ul className="flex flex-wrap gap-1.5 text-ui-xs text-ink-2">
                {criteria.map((c) => (
                  <li key={c.id} className="rounded-control border border-line px-1.5 py-0.5">
                    {c.name} · {c.weight}%
                  </li>
                ))}
              </ul>
            </div>
          )}
          {error && (
            <p role="alert" className="text-ui-sm text-danger">
              {error}
            </p>
          )}
        </div>
      </Dialog>
    </Modal>
  );
}

function ConflictDialog({
  head,
  rebase,
  theirs,
  attempt,
}: {
  head: VersionSummary;
  rebase: RebaseResult | null;
  theirs: VersionDetail | null;
  attempt: PendingSave | null;
}) {
  const t = useTranslations("workspace");
  const { store, lookups, actions } = useWorkspace();
  const { base, working } = useStore(store, (s) => ({ base: s.base, working: s.history.present }), shallowEqual);
  const [choice, setChoice] = useState<"combine" | "alternative">(rebase && rebase.applied.length > 0 ? "combine" : "alternative");
  const [name, setName] = useState("");
  const [kind, setKind] = useState<Exclude<AlternativeKind, "main">>("colourway");
  const [pending, setPending] = useState(false);
  const ctx = lookups.describeContext(working);
  const theirGroups = useMemo(() => (base && theirs ? describeChanges(diffStates(base.state, theirs.state), ctx) : []), [base, theirs, ctx]);
  const myGroups = useMemo(() => (base ? describeChanges(diffStates(base.state, working), ctx) : []), [base, working, ctx]);

  async function proceed() {
    if (choice === "combine" && rebase && theirs) {
      actions.applyRebase(theirs, rebase.state, attempt);
      return;
    }
    if (!base || !name.trim()) return;
    setPending(true);
    try {
      await actions.createAlternative({ name: name.trim(), kind, fromVersionId: base.id, carryWorkingCopy: true, attempt });
    } finally {
      setPending(false);
    }
  }

  return (
    <Modal className={DIALOG_FIT} size="lg" isOpen isDismissable onOpenChange={(o) => !o && actions.closeDialog()}>
      <Dialog
        title={t("conflict.title")}
        footer={
          <div className="flex w-full items-center justify-end gap-2">
            <Button variant="quiet" size="sm" onPress={() => void actions.startCompare(head.id, "working").then(() => actions.closeDialog())}>
              {t("conflict.compare")}
            </Button>
            <span className="flex-1" />
            <Button variant="quiet" size="sm" onPress={() => actions.closeDialog()}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="primary"
              size="sm"
              isPending={pending}
              isDisabled={choice === "alternative" ? !name.trim() : !rebase || !theirs}
              onPress={() => void proceed()}
            >
              {choice === "combine" ? t("conflict.combineSubmit", { number: head.number }) : t("conflict.alternativeSubmit")}
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <p className="text-ui-sm text-ink-2">
            {t("conflict.explain", { name: head.author.name, number: head.number, base: base?.number ?? 0 })}
          </p>
          <div className="grid grid-cols-2 gap-4">
            <section className="flex flex-col gap-2">
              <h3 className="text-label text-ink-3 uppercase">{t("conflict.theirs", { number: head.number })}</h3>
              {theirs ? <ChangeList groups={theirGroups} dense /> : <p className="text-ui-sm text-ink-3">{t("errors.versionLoad")}</p>}
            </section>
            <section className="flex flex-col gap-2">
              <h3 className="text-label text-ink-3 uppercase">{t("conflict.mine")}</h3>
              <ChangeList groups={myGroups} dense />
            </section>
          </div>
          <RadioGroup aria-label={t("conflict.choose")} value={choice} onChange={(v: string) => setChoice(v as typeof choice)}>
            <Radio value="combine" isDisabled={!rebase || !theirs || rebase.applied.length === 0}>
              {t("conflict.combine", { number: head.number })}
              <span className="block text-ui-xs text-ink-3">
                {rebase
                  ? rebase.conflicts.length > 0
                    ? t("conflict.combineConflicts", { count: rebase.conflicts.length })
                    : t("conflict.combineClean")
                  : t("errors.versionLoad")}
              </span>
            </Radio>
            <Radio value="alternative">
              {t("conflict.alternative")}
              <span className="block text-ui-xs text-ink-3">{t("conflict.alternativeHelp", { number: base?.number ?? 0 })}</span>
            </Radio>
          </RadioGroup>
          {choice === "alternative" && (
            <div className="grid grid-cols-2 gap-2">
              <TextField label={t("alternative.name")} value={name} onChange={setName} maxLength={60} isRequired autoFocus />
              <Select label={t("alternative.kind")} selectedKey={kind} onSelectionChange={(k) => setKind(String(k) as typeof kind)}>
                {ALT_KINDS.map((k) => (
                  <SelectItem key={k} id={k}>
                    {t(`alternatives.kind.${k}`)}
                  </SelectItem>
                ))}
              </Select>
            </div>
          )}
        </div>
      </Dialog>
    </Modal>
  );
}

function AlternativeDialog({ fromVersionId }: { fromVersionId: string }) {
  const t = useTranslations("workspace");
  const { lookups, actions } = useWorkspace();
  const from = lookups.version(fromVersionId);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<Exclude<AlternativeKind, "main">>("colourway");
  const [pending, setPending] = useState(false);
  return (
    <Modal className={DIALOG_FIT} isOpen isDismissable={!pending} onOpenChange={(o) => !o && actions.closeDialog()}>
      <Dialog
        title={t("alternative.title", { number: from?.number ?? 0 })}
        footer={
          <div className="flex w-full justify-end gap-2">
            <Button variant="quiet" size="sm" onPress={() => actions.closeDialog()}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="primary"
              size="sm"
              isPending={pending}
              isDisabled={!name.trim()}
              onPress={async () => {
                setPending(true);
                try {
                  await actions.createAlternative({ name: name.trim(), kind, fromVersionId });
                } finally {
                  setPending(false);
                }
              }}
            >
              {t("alternative.submit")}
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-3">
          <p className="text-ui-sm text-ink-2">{t("alternative.explain")}</p>
          <TextField label={t("alternative.name")} placeholder={t("alternative.namePlaceholder")} value={name} onChange={setName} maxLength={60} isRequired autoFocus />
          <Select label={t("alternative.kind")} selectedKey={kind} onSelectionChange={(k) => setKind(String(k) as typeof kind)}>
            {ALT_KINDS.map((k) => (
              <SelectItem key={k} id={k} textValue={t(`alternatives.kind.${k}`)}>
                {t(`alternatives.kind.${k}`)}
                <span className="block text-ui-xs text-ink-3">{t(`alternatives.kindHelp.${k}`)}</span>
              </SelectItem>
            ))}
          </Select>
        </div>
      </Dialog>
    </Modal>
  );
}

function ShortcutsDialog() {
  const t = useTranslations("workspace");
  const { actions } = useWorkspace();
  return (
    <Modal className={DIALOG_FIT} size="lg" isOpen isDismissable onOpenChange={(o) => !o && actions.closeDialog()}>
      <Dialog title={t("shortcuts.title")}>
        <div className="grid grid-cols-2 gap-x-8 gap-y-5">
          {SHORTCUT_GROUPS.map((g) => (
            <section key={g.id} className="flex flex-col gap-2">
              <h3 className="text-label text-ink-3 uppercase">{t(`shortcuts.groups.${g.id}`)}</h3>
              <dl className="flex flex-col gap-1.5">
                {g.items.map((item) => (
                  <div key={item.command} className="flex items-center justify-between gap-3 text-ui-sm">
                    <dt className="text-ink-2">{t(`shortcuts.commands.${item.command.replace(".", "_")}`)}</dt>
                    <dd>
                      <Kbd shortcut={SHORTCUT_SPEC[item.command]} />
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
        <p className="mt-5 text-ui-xs text-ink-3">{t("shortcuts.viewportHint")}</p>
      </Dialog>
    </Modal>
  );
}

export function WorkspaceDialogs() {
  const t = useTranslations("workspace");
  const { store, actions, lookups, boot } = useWorkspace();
  const { dialog, dirty } = useStore(store, (s) => ({ dialog: s.dialog, dirty: isDirty(s) }), shallowEqual);
  const [pending, setPending] = useState(false);
  if (!dialog) return null;
  switch (dialog.kind) {
    case "save":
      return <SaveVersionDialog prefill={dialog.prefill ?? null} />;
    case "signoff":
      return <SignoffDialog versionId={dialog.versionId} />;
    case "conflict":
      return <ConflictDialog head={dialog.head} rebase={dialog.rebase} theirs={dialog.theirs} attempt={dialog.attempt} />;
    case "alternative":
      return <AlternativeDialog fromVersionId={dialog.fromVersionId} />;
    case "shortcuts":
      return <ShortcutsDialog />;
    case "garment":
      return <GarmentDialog />;
    case "restore": {
      const v = lookups.version(dialog.versionId);
      return (
        <AlertDialog
          isOpen
          onOpenChange={(o: boolean) => !o && actions.closeDialog()}
          title={t("restore.title", { number: v?.number ?? 0 })}
          description={dirty ? t("restore.dirty") : t("restore.explain", { number: v?.number ?? 0 })}
          confirmLabel={dirty ? t("restore.saveFirst") : t("restore.confirm")}
          isPending={pending}
          onConfirm={async () => {
            if (dirty) {
              actions.openDialog({ kind: "save" });
              return;
            }
            setPending(true);
            try {
              await actions.restore(dialog.versionId);
            } finally {
              setPending(false);
            }
          }}
        />
      );
    }
    case "adopt": {
      const alt = boot.design.alternatives.find((a) => a.id === dialog.alternativeId);
      const head = alt?.headVersionId ? lookups.version(alt.headVersionId) : undefined;
      return (
        <AlertDialog
          isOpen
          onOpenChange={(o: boolean) => !o && actions.closeDialog()}
          title={t("adopt.title", { name: alt?.name ?? "" })}
          description={t("adopt.explain", { name: alt?.name ?? "", number: head?.number ?? 0 })}
          confirmLabel={t("adopt.confirm")}
          isPending={pending}
          onConfirm={async () => {
            setPending(true);
            try {
              await actions.adopt(dialog.alternativeId);
            } finally {
              setPending(false);
            }
          }}
        />
      );
    }
    case "discard":
      return (
        <AlertDialog
          isOpen
          tone="danger"
          onOpenChange={(o: boolean) => !o && actions.closeDialog()}
          title={t("discard.title")}
          description={t("discard.explain")}
          confirmLabel={t("discard.confirm")}
          onConfirm={() => actions.discardChanges()}
        />
      );
  }
}
