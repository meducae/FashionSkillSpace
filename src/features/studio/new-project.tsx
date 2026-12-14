"use client";
/**
 * Start a project without a brief (core workflow step 2, copy-v2 §5): a title, an optional description and the roles
 * you take in it. The project starts private to its team (the platform default); it opens straight away.
 */
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { PROJECT_ROLES, type ProjectRole } from "@/contracts/roles";
import { requestJson } from "@/features/shell/api-client";
import { useRoleLabels } from "@/features/shell/labels";
import { routes } from "@/features/shell/routes";
import { newProjectBody } from "./new-project-body";
import { Button, Checkbox, CheckboxGroup, Dialog, DialogTrigger, InlineAlert, Modal, TextArea, TextField } from "@/ui";

const ROLES = PROJECT_ROLES.filter((r) => r !== "brand_rep");
const MAX_ROLES = 4;

/** The button and its dialog, for pages that show "New project" in place. */
export function NewProject({
  defaultRole,
  variant = "secondary",
  size = "lg",
  className,
}: {
  defaultRole: ProjectRole;
  variant?: "primary" | "secondary";
  size?: "md" | "lg";
  className?: string;
}) {
  const t = useTranslations("studio.newProject");
  return (
    <DialogTrigger>
      <Button variant={variant} size={size} className={className}>
        {t("action")}
      </Button>
      <NewProjectDialog defaultRole={defaultRole} />
    </DialogTrigger>
  );
}

/**
 * The dialog alone. Inside a DialogTrigger it opens from its button; with isOpen/onOpenChange the caller opens it,
 * as the global Create menu does (focus returns to Create when it closes).
 */
export function NewProjectDialog({
  defaultRole,
  isOpen,
  onOpenChange,
  onCreated,
}: {
  defaultRole: ProjectRole;
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Where to go once it exists (default: the project page). Import 3D goes on to the project's upload dialog. */
  onCreated?: (projectId: string) => void;
}) {
  const t = useTranslations("studio.newProject");
  const roles = useRoleLabels();
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  // Your primary role is chosen and shown; the other roles wait behind "Add more roles" (product, UX v3 audit).
  const known = (ROLES as readonly ProjectRole[]).includes(defaultRole);
  const [myRoles, setMyRoles] = useState<string[]>(known ? [defaultRole] : []);
  const [allRoles, setAllRoles] = useState(!known);
  const shownRoles = allRoles ? ROLES : ROLES.filter((r) => r === defaultRole);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();
  const ready = title.trim().length > 0 && myRoles.length >= 1 && myRoles.length <= MAX_ROLES;

  function create() {
    if (!ready) return;
    setFailed(false);
    startTransition(async () => {
      const res = await requestJson<{ id: string }>("/api/projects", {
        method: "POST",
        body: newProjectBody(title, description, myRoles),
      });
      if (!res.ok || !res.data?.id) {
        setFailed(true);
        return;
      }
      if (onCreated) onCreated(res.data.id);
      else router.push(routes.project(res.data.id));
    });
  }

  return (
    <Modal isDismissable={!pending} isOpen={isOpen} onOpenChange={onOpenChange}>
      <Dialog title={t("title")}>
        {({ close }) => (
          <form
            className="flex flex-col gap-5"
            onSubmit={(e) => {
              e.preventDefault();
              create();
            }}
          >
            <TextField label={t("name")} value={title} onChange={setTitle} isRequired maxLength={120} autoFocus />
            <TextArea label={t("description")} value={description} onChange={setDescription} maxLength={2000} />
            <CheckboxGroup
              label={t("roles")}
              description={allRoles ? t("rolesLimit") : t("rolesHint")}
              value={myRoles}
              onChange={(v) => setMyRoles(v.slice(0, MAX_ROLES))}
              isRequired
            >
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {shownRoles.map((r) => (
                  <Checkbox key={r} value={r} isDisabled={!myRoles.includes(r) && myRoles.length >= MAX_ROLES}>
                    {roles.name(r)}
                  </Checkbox>
                ))}
              </div>
            </CheckboxGroup>
            {!allRoles ? (
              <Button variant="quiet" size="sm" className="-mt-3 self-start" onPress={() => setAllRoles(true)}>
                {t("rolesMore")}
              </Button>
            ) : null}
            {failed ? <InlineAlert tone="danger">{t("failed")}</InlineAlert> : null}
            <div className="flex justify-end gap-2 border-t border-line pt-4">
              <Button variant="quiet" onPress={close} isDisabled={pending}>
                {t("cancel")}
              </Button>
              <Button type="submit" variant="primary" isPending={pending} isDisabled={!ready}>
                {pending ? t("creating") : t("create")}
              </Button>
            </div>
          </form>
        )}
      </Dialog>
    </Modal>
  );
}
