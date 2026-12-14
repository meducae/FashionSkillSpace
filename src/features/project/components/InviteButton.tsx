"use client";
/**
 * Team → Invite (UX v3, product P0): find a person, pick a role, send. The dialog is platform's InviteDialog; this island
 * owns the button. Shown only with `member.manage` (the same check the invitations API runs).
 */
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@/ui";
import { Icon } from "@/icons";
import type { ProjectRole } from "@/contracts/roles";
import { InviteDialog } from "./InviteDialog";

export function InviteButton({ projectId, defaultRole }: { projectId: string; defaultRole?: ProjectRole }) {
  const t = useTranslations("project");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" size="sm" icon={<Icon name="plus" size={16} />} onPress={() => setOpen(true)}>
        {t("members.invite")}
      </Button>
      <InviteDialog
        projectId={projectId}
        isOpen={open}
        onOpenChange={setOpen}
        defaultRole={defaultRole}
        onInvited={() => router.refresh()}
      />
    </>
  );
}
