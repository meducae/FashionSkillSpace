"use client";
/**
 * Mobile studio top bar: back to the project, the piece and its save state (always visible), Save version, and one
 * menu for the rest (request review, discard changes, copy a link). Padded below the notch (safe-area inset).
 */
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { Button, DemoDataBadge, IconButton, Link, Menu, MenuItem, MenuSeparator, MenuTrigger, toast } from "@/ui";
import { shallowEqual, useStore } from "../state/store";
import { isDirty } from "../state/workspace";
import { WsIcon } from "../ui/icons";
import { useWorkspace } from "../WorkspaceContext";
import { SaveState } from "../chrome/TopBar";

export function MobileTopBar() {
  const t = useTranslations("workspace");
  const router = useRouter();
  const { boot, store, caps, actions } = useWorkspace();
  const { dirty, viewing, baseId, hasVersion } = useStore(
    store,
    (s) => ({ dirty: isDirty(s), viewing: !!s.viewing, baseId: s.base?.id ?? null, hasVersion: !!s.base }),
    shallowEqual,
  );
  const pendingReview = boot.reviews.find((r) => r.status === "open" && r.version.id === baseId);
  const projectHref = `/projects/${boot.project.id}`;
  const canSave = caps.has("design.version");
  const saveDisabled = viewing || (hasVersion && !dirty);

  return (
    <header className="relative z-50 flex shrink-0 flex-wrap items-center gap-x-1 bg-bg pt-[env(safe-area-inset-top)] pr-2 pl-1">
      <Link
        href={projectHref}
        variant="quiet"
        aria-label={t("mobile.back", { project: boot.project.title })}
        className="inline-flex size-11 shrink-0 items-center justify-center rounded-control text-ink-2"
      >
        <WsIcon name="chevronLeft" size={20} />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col py-1.5">
        <h1 className="flex min-w-0 items-baseline gap-2 text-ui-md font-medium text-ink">
          <span className="truncate">{boot.design.title}</span>
          {boot.project.isSeed && (
            <span className="shrink-0 text-ui-xs font-normal text-ink-3">
              <DemoDataBadge className="inline-flex min-h-6 min-w-6 items-center justify-center" />
            </span>
          )}
        </h1>
        {/* Wide enough screens: the save state sits under the title. Narrow ones get it on its own line below. */}
        <div className="min-w-0 truncate max-[379px]:hidden">
          <SaveState compact />
        </div>
      </div>
      <MenuTrigger>
        <IconButton label={t("mobile.more")} icon={<WsIcon name="more" size={20} />} variant="quiet" showTooltip={false} className="size-11" />
        <Menu
          placement="bottom end"
          onAction={async (key) => {
            if (key === "review" && baseId) actions.openDialog({ kind: "signoff", versionId: baseId });
            else if (key === "openReview" && pendingReview) router.push(`${projectHref}/reviews/${pendingReview.id}`);
            else if (key === "discard") actions.openDialog({ kind: "discard" });
            else if (key === "link") {
              const url = new URL(window.location.href);
              url.search = "";
              const alt = store.get().alternativeId;
              if (alt) url.searchParams.set("alt", alt);
              try {
                await navigator.clipboard.writeText(url.toString());
                toast({ title: t("share.copied"), tone: "success" });
              } catch {
                toast({ title: t("share.copyFailed"), description: url.toString(), tone: "danger" });
              }
            }
          }}
          disabledKeys={baseId ? [] : ["review"]}
        >
          {(caps.has("review.request") || (pendingReview && caps.has("review.decide"))) &&
            (pendingReview ? (
              <MenuItem id="openReview" icon={<WsIcon name="signoff" />}>
                {t("actions.signoffPending")}
              </MenuItem>
            ) : (
              <MenuItem id="review" icon={<WsIcon name="signoff" />}>
                {t("actions.requestSignoff")}
              </MenuItem>
            ))}
          {dirty && hasVersion && caps.has("design.version") ? (
            <MenuItem id="discard" icon={<WsIcon name="restore" />}>
              {t("mobile.discard")}
            </MenuItem>
          ) : null}
          {caps.has("review.request") || (pendingReview && caps.has("review.decide")) || (dirty && hasVersion) ? <MenuSeparator /> : null}
          <MenuItem id="link" icon={<WsIcon name="externalLink" />}>
            {t("share.copyLink")}
          </MenuItem>
        </Menu>
      </MenuTrigger>
      {canSave && (
        <Button
          variant="primary"
          size="sm"
          isDisabled={saveDisabled}
          onPress={() => actions.openDialog({ kind: "save" })}
          aria-label={t("actions.saveVersion")}
          className="shrink-0"
        >
          {/* Under 360 px the long label would crush the piece's name; the dialog it opens says "Save V…". */}
          <span className="max-[359px]:hidden">{t("actions.saveVersion")}</span>
          <span aria-hidden className="hidden max-[359px]:inline">
            {t("mobile.save")}
          </span>
        </Button>
      )}
      <div className="w-full min-w-0 truncate pb-1.5 pl-11 min-[380px]:hidden">
        <SaveState compact />
      </div>
    </header>
  );
}
