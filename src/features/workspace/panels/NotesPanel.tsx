"use client";
/**
 * Notes on the garment: pinned (numbered, on the 3D surface) and general; threads; resolve/reopen.
 * Fit notes come from models (note.fit) and stay visibly distinct until a designer resolves them.
 */
import { RelativeTime } from "../ui/RelativeTime";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNow, useTranslations } from "next-intl";
import type { NoteDTO, NoteKind } from "@/contracts/domain";
import { Button, EmptyState, TextArea, ToggleButton, ToggleButtonGroup } from "@/ui";
import { presenceClasses } from "@/ui/avatar";
import { cx } from "@/ui/cx";
import { api } from "../data/api";
import { shallowEqual, useStore } from "../state/store";
import { WsIcon } from "../ui/icons";
import { useWorkspace } from "../WorkspaceContext";
import { displayPartName } from "../data/part-name";
import { usePartNames } from "../data/usePartNames";

type Filter = "open" | "resolved" | "all";

const KIND_TONE: Record<NoteKind, string> = {
  note: "bg-ink text-ink-inverse",
  fit: "bg-warning text-ink-inverse",
  ai: "bg-ai text-ink-inverse",
};

function useErrorText() {
  const t = useTranslations("workspace");
  return (error: unknown) =>
    error && typeof error === "object" && "offline" in error && (error as { offline?: boolean }).offline
      ? t("errors.offline")
      : t("notes.failed");
}

function Composer({
  placeholder,
  submitLabel,
  onSubmit,
  onCancel,
  autoFocus,
  kinds,
}: {
  placeholder: string;
  submitLabel: string;
  onSubmit: (body: string, kind: Exclude<NoteKind, "ai">) => Promise<void>;
  onCancel?: () => void;
  autoFocus?: boolean;
  kinds?: Exclude<NoteKind, "ai">[];
}) {
  const t = useTranslations("workspace");
  const errorText = useErrorText();
  const [body, setBody] = useState("");
  const [kind, setKind] = useState<Exclude<NoteKind, "ai">>(kinds?.[0] ?? "note");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async () => {
    const text = body.trim();
    if (!text || pending) return;
    setPending(true);
    setError(null);
    try {
      await onSubmit(text, kind);
      setBody("");
    } catch (e) {
      setError(errorText(e));
    } finally {
      setPending(false);
    }
  };
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      {kinds && kinds.length > 1 && (
        <ToggleButtonGroup
          aria-label={t("notes.kind")}
          selectionMode="single"
          disallowEmptySelection
          selectedKeys={[kind]}
          onSelectionChange={(keys) => {
            const k = [...keys][0] as Exclude<NoteKind, "ai"> | undefined;
            if (k) setKind(k);
          }}
        >
          {kinds.map((k) => (
            <ToggleButton key={k} id={k} size="xs">
              {t(`notes.kinds.${k}`)}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      )}
      <TextArea
        aria-label={placeholder}
        placeholder={placeholder}
        value={body}
        onChange={setBody}
        autoFocus={autoFocus}
        rows={3}
        maxLength={2000}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            void submit();
          }
          if (e.key === "Escape" && onCancel) {
            e.preventDefault();
            onCancel();
          }
        }}
        errorMessage={error ?? undefined}
        isInvalid={!!error}
      />
      <div className="flex justify-end gap-2">
        {onCancel && (
          <Button variant="quiet" size="xs" onPress={onCancel}>
            {t("common.cancel")}
          </Button>
        )}
        <Button type="submit" variant="primary" size="xs" isPending={pending} isDisabled={!body.trim()}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}

function NoteCard({ note, active }: { note: NoteDTO; active: boolean }) {
  const t = useTranslations("workspace");
  const tr = useTranslations("roles");
  const now = useNow({ updateInterval: 60_000 });
  const { boot, store, lookups, actions, caps } = useWorkspace();
  // A note pinned to a part of an earlier base (a created garment regenerates its parts) still reads in the builder's words.
  const garment = useStore(store, (s) => !!(s.viewing?.state ?? s.history.present).garment);
  const partNames = usePartNames(garment);
  const [open, setOpen] = useState(false);
  const [replying, setReplying] = useState(false);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLElement>(null);
  const errorText = useErrorText();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (active) ref.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [active]);
  // The active note always shows its thread; otherwise the reader decides.
  const expanded = open || active;

  const author = note.author;
  const member = author ? lookups.member(author.id) : undefined;
  const role = member?.roles[0];
  // A part that is gone (garment updated) is still named, from its id, rather than shown raw.
  const partName = note.anchor?.partId ? (lookups.part(note.anchor.partId)?.name ?? displayPartName(null, note.anchor.partId, partNames)) : null;
  // D-020: the garment was replaced and this note's part is gone; its pin is not moved silently.
  const needsRepin = note.needsRepin === true;
  // Platform rule: the note's author, or anyone who can resolve notes.
  const canRepin = (!!note.author && note.author.id === boot.viewer?.id) || caps.has("note.resolve");
  const version = note.versionId ? lookups.version(note.versionId) : null;
  const resolved = !!note.resolvedAt;
  const canResolve = caps.has("note.resolve");

  const toggleResolved = async () => {
    setBusy(true);
    setError(null);
    try {
      await (resolved ? api.reopenNote(note.id) : api.resolveNote(note.id));
      actions.noteCreated(note.id);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <article
      ref={ref}
      aria-labelledby={`note-${note.id}-h`}
      className={cx(
        "flex flex-col gap-2 border-b border-line px-3 py-3 transition-colors duration-(--a-dur-2)",
        active && "bg-surface-2",
        resolved && "opacity-70",
      )}
    >
      <header className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => actions.focusNote(note.id)}
          className={cx(
            "inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-pill px-1 font-mono text-ui-xs",
            note.anchor
              ? note.kind === "note" && note.author
                ? `${presenceClasses(note.author.id).fill} text-ink-inverse ring-1 ring-bg`
                : `${KIND_TONE[note.kind]} ring-1 ring-bg`
              : "border border-line-strong text-ink-2",
          )}
          aria-label={note.anchor ? t("notes.flyTo", { number: note.number }) : t("notes.number", { number: note.number })}
        >
          {note.number}
        </button>
        <h3 id={`note-${note.id}-h`} className="flex min-w-0 flex-1 items-baseline gap-1.5 text-ui-sm">
          {note.kind === "ai" ? (
            <span className="inline-flex items-center gap-1 text-ai">
              <WsIcon name="ai" />
              {t("notes.aiAuthor")}
            </span>
          ) : (
            <span className="truncate font-medium text-ink">{author?.name ?? t("someone")}</span>
          )}
          {role && note.kind !== "ai" && <span className="truncate text-ui-xs text-ink-3">{tr(`roles.${role}.short`)}</span>}
        </h3>
        <time dateTime={note.createdAt} className="shrink-0 text-ui-xs text-ink-3">
          <RelativeTime value={note.createdAt} now={now} />
        </time>
      </header>

      {note.kind === "fit" && (
        <span className="inline-flex w-fit items-center gap-1 text-ui-xs text-warning">
          <WsIcon name="fit" />
          {t("notes.fitLabel")}
        </span>
      )}
      <p className="text-ui-sm whitespace-pre-wrap text-ink">{note.body}</p>

      <div className="flex flex-wrap items-center gap-1.5 text-ui-xs">
        {partName && (
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded-control border border-line px-1.5 py-0.5 text-ink-2 hover:border-line-strong hover:text-ink"
            onClick={() => {
              actions.focusNote(note.id);
              if (note.anchor?.partId) actions.selectPart(note.anchor.partId);
            }}
          >
            <WsIcon name="pin" />
            {partName}
          </button>
        )}
        {needsRepin && (
          <span className="inline-flex items-center gap-1 text-warning">
            <WsIcon name="warning" />
            {t("notes.needsRepin")}
          </span>
        )}
        {needsRepin && canRepin && (
          <Button variant="quiet" size="xs" onPress={() => void actions.repinNote(note.id)}>
            {t("notes.repin")}
          </Button>
        )}
        {version && (
          <button
            type="button"
            className="rounded-control border border-line px-1.5 py-0.5 font-mono text-ink-2 hover:border-line-strong hover:text-ink"
            onClick={() => void actions.viewVersion(version.id)}
          >
            {t("notes.onVersion", { number: version.number })}
          </button>
        )}
        {resolved && note.resolvedBy && (
          <span className="text-ink-3">{t("notes.resolvedBy", { name: note.resolvedBy.name })}</span>
        )}
        <span className="flex-1" />
        {canResolve && (
          <Button variant="quiet" size="xs" isPending={busy} icon={<WsIcon name="resolve" />} onPress={() => void toggleResolved()}>
            {resolved ? t("notes.reopen") : t("notes.resolve")}
          </Button>
        )}
      </div>
      {error && <p className="text-ui-xs text-danger">{error}</p>}

      {(note.replies.length > 0 || caps.has("note.create")) && (
        <div className="flex flex-col gap-2 pl-7">
          {note.replies.length > 0 && (
            <Button variant="quiet" size="xs" onPress={() => setOpen(!expanded)} aria-expanded={expanded}>
              {expanded ? t("notes.hideReplies") : t("notes.replies", { count: note.replies.length })}
            </Button>
          )}
          {expanded &&
            note.replies.map((r) => (
              <div key={r.id} className="flex flex-col gap-0.5 border-l border-line pl-2">
                <div className="flex items-baseline gap-1.5 text-ui-xs">
                  <span className="font-medium text-ink">{r.author?.name ?? t("someone")}</span>
                  <time dateTime={r.createdAt} className="text-ink-3">
                    <RelativeTime value={r.createdAt} now={now} />
                  </time>
                </div>
                <p className="text-ui-sm whitespace-pre-wrap text-ink">{r.body}</p>
              </div>
            ))}
          {caps.has("note.create") &&
            (replying ? (
              <Composer
                autoFocus
                placeholder={t("notes.replyPlaceholder")}
                submitLabel={t("notes.reply")}
                onCancel={() => setReplying(false)}
                onSubmit={async (body) => {
                  await api.createNote(boot.design.id, { kind: "note", body, anchor: null, versionId: note.versionId, parentId: note.id });
                  setReplying(false);
                  setOpen(true);
                  actions.noteCreated(note.id);
                }}
              />
            ) : (
              <Button variant="quiet" size="xs" onPress={() => setReplying(true)}>
                {t("notes.reply")}
              </Button>
            ))}
        </div>
      )}
    </article>
  );
}

export function NotesPanel() {
  const t = useTranslations("workspace");
  const { boot, store, actions, caps, lookups } = useWorkspace();
  const [filter, setFilter] = useState<Filter>("open");
  const { pendingPin, activeNoteId, baseId, anchorRequest } = useStore(
    store,
    (s) => ({ pendingPin: s.pendingPin, activeNoteId: s.activeNoteId, baseId: s.base?.id ?? null, anchorRequest: s.anchorRequest }),
    shallowEqual,
  );
  const notes = useMemo(() => boot.notes.filter((n) => !n.parentId), [boot.notes]);
  const counts = useMemo(
    () => ({ open: notes.filter((n) => !n.resolvedAt).length, resolved: notes.filter((n) => n.resolvedAt).length, all: notes.length }),
    [notes],
  );
  const shown = notes
    .filter((n) => (filter === "all" ? true : filter === "open" ? !n.resolvedAt : !!n.resolvedAt))
    .sort((a, b) => (a.kind === "fit" && !a.resolvedAt ? -1 : 0) - (b.kind === "fit" && !b.resolvedAt ? -1 : 0) || b.number - a.number);
  const pinKinds: Exclude<NoteKind, "ai">[] = [
    ...(caps.has("note.create") ? (["note"] as const) : []),
    ...(caps.has("note.fit") ? (["fit"] as const) : []),
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center gap-2 border-b border-line px-3 py-2">
        <ToggleButtonGroup
          aria-label={t("notes.filter")}
          selectionMode="single"
          disallowEmptySelection
          selectedKeys={[filter]}
          onSelectionChange={(keys) => {
            const f = [...keys][0] as Filter | undefined;
            if (f) setFilter(f);
          }}
        >
          {(["open", "resolved", "all"] as const).map((f) => (
            <ToggleButton key={f} id={f} size="xs">
              {t(`notes.filters.${f}`, { count: counts[f] })}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
        <span className="flex-1" />
        {pinKinds.length > 0 && (
          <Button variant="quiet" size="xs" icon={<WsIcon name="pin" />} onPress={() => actions.setMode("annotate")}>
            {t("notes.pin")}
          </Button>
        )}
      </div>

      {anchorRequest && (
        <div className="flex shrink-0 flex-col gap-2 border-b border-line bg-surface-2 px-3 py-3 text-ui-sm">
          <p className="text-ink">
            <WsIcon name="ai" className="mr-1 inline text-ai" />
            {t("notes.anchorRequest", { title: anchorRequest.title })}
          </p>
          <div>
            <Button variant="quiet" size="xs" onPress={() => actions.cancelPin()}>
              {t("common.cancel")}
            </Button>
          </div>
        </div>
      )}

      {pendingPin && (
        <div className="shrink-0 border-b border-line bg-surface-2 px-3 py-3">
          <p className="mb-2 text-ui-xs text-ink-2">
            {pendingPin.partId
              ? t("notes.pinOn", { part: lookups.part(pendingPin.partId)?.name ?? pendingPin.partId })
              : t("notes.pinGeneric")}
          </p>
          <Composer
            autoFocus
            kinds={pinKinds}
            placeholder={t("notes.pinPlaceholder")}
            submitLabel={t("notes.post")}
            onCancel={() => actions.cancelPin()}
            onSubmit={async (body, kind) => {
              const note = await api.createNote(boot.design.id, { kind, body, anchor: pendingPin, versionId: baseId, parentId: null });
              setFilter("open");
              actions.noteCreated(note.id);
            }}
          />
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto">
        {shown.length === 0 ? (
          <EmptyState
            size="compact"
            title={filter === "resolved" ? t("notes.emptyResolved") : t("notes.emptyTitle")}
            description={filter === "resolved" ? undefined : pinKinds.length ? t("notes.emptyHint") : undefined}
          />
        ) : (
          shown.map((n) => <NoteCard key={n.id} note={n} active={n.id === activeNoteId} />)
        )}
      </div>

      {caps.has("note.create") && !pendingPin && (
        <div className="shrink-0 border-t border-line px-3 py-2">
          <Composer
            placeholder={t("notes.generalPlaceholder")}
            submitLabel={t("notes.post")}
            onSubmit={async (body) => {
              const note = await api.createNote(boot.design.id, { kind: "note", body, anchor: null, versionId: baseId, parentId: null });
              actions.noteCreated(note.id);
            }}
          />
        </div>
      )}
    </div>
  );
}
