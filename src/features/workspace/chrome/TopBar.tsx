"use client";
import { useFormatter, useTranslations } from "next-intl";
import type { PresenceUser } from "@/contracts/realtime";
import type { AlternativeSummary } from "@/contracts/domain";
import { AvatarStack, Button, DemoDataBadge, IconButton, Link, Menu, MenuItem, MenuSeparator, MenuTrigger, toast } from "@/ui";
import { EDIT_CAPABILITIES } from "../controller";
import { SHORTCUT_SPEC } from "../keyboard/shortcuts";
import { shallowEqual, useStore } from "../state/store";
import { isDirty } from "../state/workspace";
import { WsIcon } from "../ui/icons";
import { useWorkspace } from "../WorkspaceContext";
import { RoleSummary } from "./RoleSummary";
import { AI_AVAILABLE, AiRunIndicator } from "../integrations/ai";

/** Save state, always visible. `compact` (phones) leaves "Discard" to the menu. */
function SaveState({ compact = false }: { compact?: boolean } = {}) {
  const t = useTranslations("workspace");
  const format = useFormatter();
  const { store, caps, actions } = useWorkspace();
  const { draft: status, base, dirty } = useStore(
    store,
    (s) => ({ draft: s.draft, base: s.base?.number ?? null, dirty: isDirty(s) }),
    shallowEqual,
  );
  // The saver reports persistence; the diff is the truth about whether anything changed.
  const draft = status.kind === "clean" && dirty ? ({ kind: "unsaved" } as const) : status;
  if (!EDIT_CAPABILITIES.some((c) => caps.has(c))) {
    return (
      <span className="inline-flex items-center gap-1.5 text-ui-xs text-ink-3">
        <WsIcon name="lock" />
        {t("saveState.viewOnly")}
      </span>
    );
  }
  let text: string;
  let tone = "text-ink-3";
  switch (draft.kind) {
    case "clean":
      text = base ? t("saveState.clean", { number: base }) : t("saveState.cleanNoVersion");
      break;
    case "unsaved":
      text = t("saveState.unsaved");
      tone = "text-ink-2";
      break;
    case "saving":
      text = t("saveState.saving");
      tone = "text-ink-2";
      break;
    case "saved":
      text = t("saveState.saved", { time: format.dateTime(new Date(draft.at), { hour: "2-digit", minute: "2-digit" }) });
      break;
    case "offline":
      text = t("saveState.offline");
      tone = "text-warning";
      break;
    case "error":
      text = t("saveState.error");
      tone = "text-danger";
      break;
  }
  return (
    <span role="status" aria-live="polite" className={`inline-flex items-center gap-1.5 text-ui-xs ${tone}`}>
      {draft.kind === "offline" && <WsIcon name="offline" />}
      {draft.kind === "error" && <WsIcon name="warning" />}
      <span className="whitespace-nowrap">{text}</span>
      {draft.kind === "error" && (
        <Button variant="quiet" size="xs" onPress={() => actions.retryDraft()}>
          {t("saveState.retry")}
        </Button>
      )}
      {dirty && base !== null && !compact && (
        <Button variant="quiet" size="xs" onPress={() => actions.openDialog({ kind: "discard" })}>
          {t("saveState.discard")}
        </Button>
      )}
    </span>
  );
}

function alternativeLabel(lineLabel: string, alt: AlternativeSummary) {
  return alt.kind === "main" ? lineLabel : alt.name;
}

function AlternativeSwitcher() {
  const t = useTranslations("workspace");
  const { boot, store, caps, actions, lookups } = useWorkspace();
  const alternativeId = useStore(store, (s) => s.alternativeId);
  const baseId = useStore(store, (s) => s.base?.id ?? null);
  const current = boot.design.alternatives.find((a) => a.id === alternativeId);
  const open = boot.design.alternatives.filter((a) => a.status === "open" || a.kind === "main");
  const others = boot.design.alternatives.filter((a) => a.status !== "open" && a.kind !== "main");

  return (
    <MenuTrigger>
      <Button
        variant="quiet"
        size="sm"
        icon={<WsIcon name="alternative" />}
        iconEnd={<WsIcon name="chevronDown" />}
        // WCAG 2.5.3: the accessible name starts with the visible lane name.
        aria-label={`${current ? alternativeLabel(t("alternatives.line"), current) : t("alternatives.line")} — ${t("alternatives.switch")}`}
      >
        <span className="max-w-48 truncate">{current ? alternativeLabel(t("alternatives.line"), current) : t("alternatives.line")}</span>
        {current && current.kind !== "main" && <span className="text-ink-3">· {t(`alternatives.kind.${current.kind}`)}</span>}
      </Button>
      <Menu
        onAction={(key) => {
          const id = String(key);
          if (id === "__new") {
            if (baseId) actions.openDialog({ kind: "alternative", fromVersionId: baseId });
            return;
          }
          void actions.switchAlternative(id);
        }}
        disabledKeys={baseId ? [] : ["__new"]}
      >
        {[...open, ...others].map((alt) => {
          const head = alt.headVersionId ? lookups.version(alt.headVersionId) : null;
          return (
            <MenuItem key={alt.id} id={alt.id} textValue={alternativeLabel(t("alternatives.line"), alt)}>
              <span className="flex min-w-0 items-center gap-2">
                <span className="truncate">{alternativeLabel(t("alternatives.line"), alt)}</span>
                <span className="text-ink-3">
                  {alt.kind === "main" ? "" : t(`alternatives.kind.${alt.kind}`)}
                  {alt.status !== "open" ? ` · ${t(`alternatives.status.${alt.status}`)}` : ""}
                </span>
                <span className="ml-auto font-mono text-ink-3">{head ? `V${head.number}` : "—"}</span>
              </span>
            </MenuItem>
          );
        })}
        {caps.has("design.alternative") ? <MenuSeparator /> : null}
        {caps.has("design.alternative") ? (
          <MenuItem id="__new" icon={<WsIcon name="plus" />} textValue={t("alternatives.new")}>
            {t("alternatives.new")}
          </MenuItem>
        ) : null}
      </Menu>
    </MenuTrigger>
  );
}

function Presence({ users }: { users: PresenceUser[] }) {
  const t = useTranslations("workspace");
  const { boot } = useWorkspace();
  const here = users.filter((u) => u.userId !== boot.viewer.id && u.location?.designId === boot.design.id);
  if (here.length === 0) return null;
  return (
    <div className="flex items-center gap-2">
      <AvatarStack users={here.map((u) => ({ id: u.userId, name: u.name }))} max={4} presence label={t("presence.label", { count: here.length })} />
    </div>
  );
}

function AiRun() {
  const { store, actions } = useWorkspace();
  const runId = useStore(store, (s) => s.aiRunId);
  if (!AI_AVAILABLE) return null;
  return <AiRunIndicator runId={runId} onOpen={() => actions.setRightTab("ai")} />;
}

/** The rare things, in one menu: copy a link to this piece (current lane), export for CLO 3D / Blender / Browzwear,
 * keyboard shortcuts. */
function MoreMenu() {
  const t = useTranslations("workspace");
  const { store, actions } = useWorkspace();
  return (
    <MenuTrigger>
      <IconButton label={t("tools.more")} icon={<WsIcon name="more" />} variant="quiet" tooltipPlacement="bottom" />
      <Menu
        placement="bottom end"
        onAction={async (key) => {
          if (key === "link") {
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
          } else if (key === "glb") void actions.exportGlb();
          else if (key === "shortcuts") actions.openDialog({ kind: "shortcuts" });
        }}
      >
        <MenuItem id="link" icon={<WsIcon name="externalLink" />}>
          {t("share.copyLink")}
        </MenuItem>
        <MenuItem id="glb" icon={<WsIcon name="export" />}>
          {t("actions.exportGlb")}
        </MenuItem>
        <MenuSeparator />
        <MenuItem id="shortcuts" icon={<WsIcon name="keyboard" />} shortcut={SHORTCUT_SPEC.help}>
          {t("actions.shortcuts")}
        </MenuItem>
      </Menu>
    </MenuTrigger>
  );
}

export function TopBar({ presence }: { presence: PresenceUser[] }) {
  const t = useTranslations("workspace");
  const { boot, store, caps, actions } = useWorkspace();
  const { dirty, viewing, baseId, baseNumber, hasVersion } = useStore(
    store,
    (s) => ({ dirty: isDirty(s), viewing: !!s.viewing, baseId: s.base?.id ?? null, baseNumber: s.base?.number ?? null, hasVersion: !!s.base }),
    shallowEqual,
  );
  const pendingReview = boot.reviews.find((r) => r.status === "open" && r.version.id === baseId);

  return (
    <header className="flex h-12 shrink-0 items-center gap-1.5 bg-bg pr-3 pl-2">
      <nav aria-label={t("breadcrumb")} className="flex min-w-0 items-center gap-1 text-ui-md">
        {/* Below 1280 px the piece's own name needs the room: the project becomes a back arrow (named for AT). */}
        <Link
          href={`/projects/${boot.project.id}`}
          variant="quiet"
          aria-label={t("mobile.back", { project: boot.project.title })}
          className="inline-flex size-8 shrink-0 items-center justify-center rounded-control text-ink-3 xl:hidden"
        >
          <WsIcon name="chevronLeft" />
        </Link>
        <Link href={`/projects/${boot.project.id}`} variant="quiet" className="hidden max-w-56 truncate px-2 text-ink-3 xl:inline">
          {boot.project.title}
        </Link>
        <span aria-hidden className="hidden text-ink-3 xl:inline">/</span>
        <h1 className="max-w-48 truncate px-1 font-medium text-ink xl:max-w-64">{boot.design.title}</h1>
        {boot.project.isSeed && (
          <span className="px-1 text-ui-sm text-ink-3">
            <DemoDataBadge className="inline-flex min-h-6 min-w-6 items-center justify-center" />
          </span>
        )}
      </nav>
      <AlternativeSwitcher />
      <SaveState />

      <div className="flex-1" />

      <Presence users={presence} />
      <RoleSummary />
      <AiRun />
      <MoreMenu />
      <span aria-hidden className="mx-1 h-5 w-px bg-line" />
      {/* A review in progress is a link for everyone involved (requesters and the people who decide). */}
      {(caps.has("review.request") || (pendingReview && caps.has("review.decide"))) &&
        (pendingReview ? (
          <Link
            href={`/projects/${boot.project.id}/reviews/${pendingReview.id}`}
            variant="quiet"
            className="inline-flex items-center gap-1.5 px-2 text-ui-sm whitespace-nowrap"
          >
            <WsIcon name="signoff" />
            {t("actions.signoffPending")}
          </Link>
        ) : (
          <Button
            variant="secondary"
            size="sm"
            isDisabled={!baseId}
            onPress={() => baseId && actions.openDialog({ kind: "signoff", versionId: baseId })}
          >
            {t("actions.requestSignoff")}
          </Button>
        ))}
      {caps.has("design.version") && (
        // A disabled button cannot show a tooltip; the wrapper's title gives the reason on hover (the bar shows it too).
        <span title={viewing ? t("actions.saveWhileViewing") : hasVersion && !dirty && baseNumber ? t("saveState.clean", { number: baseNumber }) : undefined}>
          <Button
            variant="primary"
            size="sm"
            isDisabled={viewing || (hasVersion && !dirty)}
            onPress={() => actions.openDialog({ kind: "save" })}
            aria-keyshortcuts="Meta+S Control+S"
          >
            {t("actions.saveVersion")}
          </Button>
        </span>
      )}
    </header>
  );
}

export { SaveState };
