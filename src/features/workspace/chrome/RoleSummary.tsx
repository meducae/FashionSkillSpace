"use client";
/**
 * "You are here as …" — the viewer's project roles and, on press, what those roles let them do in this atelier.
 * Actions a role cannot take are hidden elsewhere; this is where the reason is explained.
 */
import { useTranslations } from "next-intl";
import type { Capability } from "@/contracts/roles";
import { Button, Dialog, DialogTrigger, Popover } from "@/ui";
import { WsIcon } from "../ui/icons";
import { useWorkspace } from "../WorkspaceContext";

const EXPLAINED: Capability[] = [
  "design.edit",
  "design.version",
  "design.alternative",
  "look.compose",
  "scene.present",
  "note.create",
  "note.fit",
  "note.resolve",
  "review.request",
  "review.decide",
  "alternative.adopt",
  "ai.use",
];

export function RoleSummary() {
  const t = useTranslations("workspace");
  const tr = useTranslations("roles");
  const { boot, caps } = useWorkspace();
  const member = boot.project.members.find((m) => m.user.id === boot.viewer.id);
  const roles = member?.roles ?? [];
  const label = roles.length ? roles.map((r) => tr(`roles.${r}.short`)).join(" · ") : t("roles.guest");

  return (
    <DialogTrigger>
      <Button variant="quiet" size="sm" icon={<WsIcon name="team" />} aria-label={t("roles.open", { roles: label })}>
        <span className="max-w-40 truncate max-xl:sr-only">{label}</span>
      </Button>
      <Popover placement="bottom end">
        <Dialog title={t("roles.title")} className="w-80">
          <div className="flex flex-col gap-3 text-ui-sm">
            {roles.map((r) => (
              <p key={r} className="text-ink-2">
                <span className="font-medium text-ink">{tr(`roles.${r}.name`)}</span> — {tr(`roles.${r}.responsibility`)}
              </p>
            ))}
            {member?.isOwner && <p className="text-ink-2">{t("roles.owner")}</p>}
            <ul className="grid grid-cols-1 gap-1 border-t border-line pt-3">
              {EXPLAINED.map((cap) => (
                <li key={cap} className={`flex items-start gap-2 ${caps.has(cap) ? "text-ink" : "text-ink-3"}`}>
                  <span className="mt-0.5 shrink-0">{caps.has(cap) ? <WsIcon name="check" /> : <WsIcon name="lock" />}</span>
                  <span>{t(`capability.${cap.replace(".", "_")}`)}</span>
                </li>
              ))}
            </ul>
          </div>
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}
