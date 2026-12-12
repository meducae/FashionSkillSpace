"use client";
import { useFormatter, useTranslations } from "next-intl";
import type { PresenceUser } from "@/contracts/realtime";
import type { AlternativeSummary } from "@/contracts/domain";
import { AvatarStack, Button, IconButton, Link, Menu, MenuItem, MenuSeparator, MenuTrigger } from "@/ui";
import { EDIT_CAPABILITIES } from "../controller";
import { SHORTCUT_SPEC } from "../keyboard/shortcuts";
import { canRedo, canUndo } from "../state/history";
import { shallowEqual, useStore } from "../state/store";
import { isDirty } from "../state/workspace";
import { WsIcon } from "../ui/icons";
import { useWorkspace } from "../WorkspaceContext";
import { RoleSummary } from "./RoleSummary";
import { AI_AVAILABLE, AiRunIndicator } from "../integrations/ai";

function SaveState() {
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
      {dirty && base !== null && (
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

export function TopBar({ presence }: { presence: PresenceUser[] }) {
  const t = useTranslations("workspace");
  const { boot, store, caps, actions } = useWorkspace();
  const { undoable, redoable, dirty, viewing, baseId, hasVersion } = useStore(
    store,
    (s) => ({
      undoable: canUndo(s.history),
      redoable: canRedo(s.history),
      dirty: isDirty(s),
      viewing: !!s.viewing,
      baseId: s.base?.id ?? null,
      hasVersion: !!s.base,
    }),
    shallowEqual,
  );
  const editable = EDIT_CAPABILITIES.some((c) => caps.has(c));
  const pendingReview = boot.reviews.find((r) => r.status === "open" && r.version.id === baseId);

  return (
    <header className="flex h-(--a-toolbar-h) shrink-0 items-center gap-1 border-b border-line bg-surface pr-2 pl-1">
      <nav aria-label={t("breadcrumb")} className="flex min-w-0 items-center gap-1 text-ui-sm">
        <Link href={`/projects/${boot.project.id}`} variant="quiet" className="flex min-w-0 items-center gap-1.5 px-2">
          <span className="max-w-56 truncate text-ink-2">{boot.project.title}</span>
        </Link>
        <span aria-hidden className="text-ink-3">/</span>
        <h1 className="max-w-64 truncate px-1 font-medium text-ink">{boot.design.title}</h1>
      </nav>
      <span aria-hidden className="mx-1 h-4 w-px bg-line" />
      <AlternativeSwitcher />
      <span aria-hidden className="mx-1 h-4 w-px bg-line" />
      <SaveState />

      <div className="flex-1" />

      <AiRun />
      <Presence users={presence} />
      <RoleSummary />

      {editable && (
        <div className="flex items-center">
          <IconButton
            label={t("actions.undo")}
            icon={<WsIcon name="undo" />}
            shortcut={SHORTCUT_SPEC["edit.undo"]}
            size="sm"
            variant="quiet"
            isDisabled={!undoable || viewing}
            onPress={() => actions.undo()}
          />
          <IconButton
            label={t("actions.redo")}
            icon={<WsIcon name="redo" />}
            shortcut={SHORTCUT_SPEC["edit.redo"]}
            size="sm"
            variant="quiet"
            isDisabled={!redoable || viewing}
            onPress={() => actions.redo()}
          />
        </div>
      )}
      <IconButton
        label={t("actions.exportGlb")}
        icon={<WsIcon name="export" />}
        size="sm"
        variant="quiet"
        onPress={() => void actions.exportGlb()}
      />
      <IconButton
        label={t("actions.shortcuts")}
        icon={<WsIcon name="keyboard" />}
        shortcut={SHORTCUT_SPEC.help}
        size="sm"
        variant="quiet"
        onPress={() => actions.openDialog({ kind: "shortcuts" })}
      />
      {caps.has("review.request") &&
        (pendingReview ? (
          <Link
            href={`/projects/${boot.project.id}/reviews/${pendingReview.id}`}
            variant="quiet"
            className="inline-flex items-center gap-1.5 px-2 text-ui-sm"
          >
            <WsIcon name="signoff" />
            {t("actions.signoffPending")}
          </Link>
        ) : (
          <Button
            variant="secondary"
            size="sm"
            icon={<WsIcon name="signoff" />}
            isDisabled={!baseId}
            onPress={() => baseId && actions.openDialog({ kind: "signoff", versionId: baseId })}
          >
            {t("actions.requestSignoff")}
          </Button>
        ))}
      {caps.has("design.version") && (
        <Button
          variant="primary"
          size="sm"
          icon={<WsIcon name="save" />}
          isDisabled={viewing || (hasVersion && !dirty)}
          onPress={() => actions.openDialog({ kind: "save" })}
          aria-keyshortcuts="Meta+S Control+S"
        >
          {t("actions.saveVersion")}
        </Button>
      )}
    </header>
  );
}

export { SaveState };
