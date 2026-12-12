"use client";
/**
 * The human decisions on a candidate: shortlist (or remove) for a brief, and invite to the brief with roles.
 * Both are explicit acts by the house representative; AI only ever recommends.
 */
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import type { ProjectRole } from "@/contracts/roles";
import { requestJson } from "@/features/shell/api-client";
import { useRoleLabels } from "@/features/shell/labels";
import { Button, Checkbox, CheckboxGroup, Dialog, DialogTrigger, InlineAlert, Modal, TextArea, toast } from "@/ui";

export function ShortlistToggle({
  briefId,
  userId,
  shortlisted,
  aiRunId = null,
}: {
  briefId: string;
  userId: string;
  shortlisted: boolean;
  aiRunId?: string | null;
}) {
  const t = useTranslations("studio.talent");
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function toggle() {
    startTransition(async () => {
      const res = shortlisted
        ? await requestJson(`/api/briefs/${encodeURIComponent(briefId)}/shortlist?userId=${encodeURIComponent(userId)}`, {
            method: "DELETE",
          })
        : await requestJson(`/api/briefs/${encodeURIComponent(briefId)}/shortlist`, {
            method: "POST",
            body: { userId, note: "", aiRunId },
          });
      if (!res.ok) {
        toast.error(t("shortlistFailed"));
        return;
      }
      router.refresh();
    });
  }

  return (
    <Button size="sm" variant={shortlisted ? "secondary" : "primary"} isPending={pending} onPress={toggle} aria-pressed={shortlisted}>
      {shortlisted ? t("shortlisted") : t("shortlist")}
    </Button>
  );
}

export function InviteToBrief({
  briefId,
  userId,
  name,
  roles,
  defaultRole,
}: {
  briefId: string;
  userId: string;
  name: string;
  roles: ProjectRole[];
  defaultRole: ProjectRole | null;
}) {
  const t = useTranslations("studio.talent");
  const roleLabel = useRoleLabels();
  const [selected, setSelected] = useState<string[]>(defaultRole && roles.includes(defaultRole) ? [defaultRole] : []);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const [sent, setSent] = useState(false);
  const [pending, startTransition] = useTransition();

  function send(close: () => void) {
    setFailed(false);
    startTransition(async () => {
      const res = await requestJson(`/api/briefs/${encodeURIComponent(briefId)}/invitations`, {
        method: "POST",
        body: { userId, roles: selected, message: message.trim() },
      });
      if (!res.ok) {
        setFailed(true);
        return;
      }
      setSent(true);
      close();
      toast.success(`${t("inviteSent")}: ${name}`);
    });
  }

  if (sent) {
    return (
      <span role="status" className="font-mono text-label text-success uppercase">
        {t("inviteSent")}
      </span>
    );
  }

  return (
    <DialogTrigger>
      <Button size="sm" variant="quiet">
        {t("invite")}
      </Button>
      <Modal isDismissable={!pending}>
        <Dialog title={`${t("invite")}: ${name}`}>
          {({ close }) => (
            <div className="flex flex-col gap-4">
              <CheckboxGroup label={t("inviteRoles")} value={selected} onChange={setSelected} isRequired>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {roles.map((r) => (
                    <Checkbox key={r} value={r}>
                      {roleLabel.name(r)}
                    </Checkbox>
                  ))}
                </div>
              </CheckboxGroup>
              <TextArea label={t("inviteMessage")} value={message} onChange={setMessage} maxLength={600} />
              {failed ? <InlineAlert tone="danger">{t("inviteFailed")}</InlineAlert> : null}
              <div className="flex justify-end gap-2 border-t border-line pt-4">
                <Button variant="quiet" onPress={close} isDisabled={pending}>
                  {t("cancel")}
                </Button>
                <Button variant="primary" isPending={pending} isDisabled={selected.length === 0} onPress={() => send(close)}>
                  {t("send")}
                </Button>
              </div>
            </div>
          )}
        </Dialog>
      </Modal>
    </DialogTrigger>
  );
}
