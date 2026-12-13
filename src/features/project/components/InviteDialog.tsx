"use client";
/**
 * Invite people into a project (UX v3, P0: a self-started project must be able to reach "Request review").
 * Find a person by name or handle, choose their role, add an optional message, send. The invitations still waiting
 * for an answer are listed with Withdraw. Controlled dialog: the mount owns the button and gates it on
 * `member.manage` (the capability POST /api/projects/:id/invitations checks). Invitees join project.members only
 * after they accept.
 * OWNER: atelier-platform. Strings: messages/<locale>/invite.json; role names from roles.json; error sentences from errors.json.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import type { InvitationDTO, ProjectMemberDTO, UserSummary } from "@/contracts/domain";
import type { ProjectRole } from "@/contracts/roles";
import { api } from "@/client/api";
import {
  Avatar,
  Button,
  Dialog,
  InlineAlert,
  ListBox,
  ListBoxItem,
  Modal,
  SearchField,
  Select,
  SelectItem,
  Skeleton,
  TextArea,
} from "@/ui";
import {
  INVITE_ROLES,
  MESSAGE_MAX,
  SEARCH_DELAY_MS,
  initialRole,
  inviteErrorKey,
  pendingInvitations,
  personStatus,
  roleApproves,
  searchableQuery,
  teamSnapshot,
  type ErrorMessageKey,
  type InviteRole,
} from "./invite-data";

export interface InviteDialogProps {
  projectId: string;
  isOpen: boolean;
  onOpenChange(open: boolean): void;
  /** Preset role, e.g. "art_director" from the review dialog's empty reviewer list. */
  defaultRole?: ProjectRole;
  onInvited?(invitation: InvitationDTO): void;
}

export function InviteDialog(props: InviteDialogProps) {
  return (
    <Modal isOpen={props.isOpen} onOpenChange={props.onOpenChange} size="md" className="flex max-h-[calc(100dvh-12vh-1rem)] flex-col">
      {/* Mounted per opening, so every invitation starts clean. */}
      <InviteDialogContent {...props} />
    </Modal>
  );
}

type TeamState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; viewerId: string | null; members: ProjectMemberDTO[]; invitations: InvitationDTO[] };

type SearchState =
  | { status: "idle" }
  | { status: "searching" }
  | { status: "done"; query: string; results: UserSummary[] }
  | { status: "error" };

function InviteDialogContent({ projectId, onOpenChange, defaultRole, onInvited }: InviteDialogProps) {
  const t = useTranslations("invite");
  const te = useTranslations("errors");
  const tr = useTranslations("roles");
  const format = useFormatter();

  const [team, setTeam] = useState<TeamState>({ status: "loading" });
  const [loadCount, setLoadCount] = useState(0);
  useEffect(() => {
    let current = true;
    Promise.all([api.auth.me(), api.projects.get(projectId), api.projects.invitations(projectId)]).then(
      ([me, project, invitations]) => {
        if (current) setTeam({ status: "ready", viewerId: me.viewer?.id ?? null, members: project.members, invitations });
      },
      () => {
        if (current) setTeam({ status: "error" });
      },
    );
    return () => {
      current = false;
    };
  }, [projectId, loadCount]);

  const [query, setQuery] = useState("");
  const [search, setSearch] = useState<SearchState>({ status: "idle" });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ticket = useRef(0);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  // Mouse and keyboard users land in the search field; on a phone, focusing it would raise the keyboard over half
  // the dialog before anyone has read it (brief §13), so touch starts unfocused.
  const [finePointer] = useState(() => typeof window !== "undefined" && window.matchMedia("(pointer: fine)").matches);
  const [selected, setSelected] = useState<UserSummary | null>(null);
  const [role, setRole] = useState<InviteRole>(() => initialRole(defaultRole));
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [withdrawing, setWithdrawing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const snapshot = useMemo(
    () => (team.status === "ready" ? teamSnapshot(team.viewerId, team.members, team.invitations) : null),
    [team],
  );
  const pending = useMemo(() => (team.status === "ready" ? pendingInvitations(team.invitations) : []), [team]);
  const explain = (key: ErrorMessageKey) => (key.ns === "errors" ? te(key.key) : t(key.key));

  function onQueryChange(value: string) {
    setQuery(value);
    if (timer.current) clearTimeout(timer.current);
    const mine = ++ticket.current;
    const q = searchableQuery(value);
    if (!q) {
      setSearch({ status: "idle" });
      return;
    }
    setSearch({ status: "searching" });
    timer.current = setTimeout(async () => {
      try {
        const results = await api.users.search({ q, limit: 12 });
        if (mine === ticket.current) setSearch({ status: "done", query: q, results });
      } catch {
        if (mine === ticket.current) setSearch({ status: "error" });
      }
    }, SEARCH_DELAY_MS);
  }

  function pick(userId: string) {
    if (search.status !== "done") return;
    const person = search.results.find((u) => u.id === userId);
    if (!person) return;
    setSelected(person);
    setError(null);
    setNotice(null);
  }

  async function send() {
    if (!selected || sending) return;
    setSending(true);
    setError(null);
    setNotice(null);
    try {
      const invitation = await api.projects.invite(projectId, { userId: selected.id, roles: [role], message: message.trim() });
      setTeam((prev) => (prev.status === "ready" ? { ...prev, invitations: [invitation, ...prev.invitations] } : prev));
      setNotice(t(roleApproves(role) ? "sentReviewer" : "sent", { name: selected.name }));
      setSelected(null);
      setMessage("");
      setQuery("");
      setSearch({ status: "idle" });
      onInvited?.(invitation);
    } catch (e) {
      setError(explain(inviteErrorKey(e, "send")));
    } finally {
      setSending(false);
    }
  }

  async function withdraw(invitation: InvitationDTO) {
    setWithdrawing(invitation.id);
    setError(null);
    setNotice(null);
    try {
      const updated = await api.invitations.respond(invitation.id, "withdraw");
      setTeam((prev) =>
        prev.status === "ready" ? { ...prev, invitations: prev.invitations.map((i) => (i.id === updated.id ? updated : i)) } : prev,
      );
      setNotice(t("pending.withdrawn", { name: invitation.invitee.name }));
    } catch (e) {
      setError(explain(inviteErrorKey(e, "withdraw")));
    } finally {
      setWithdrawing(null);
    }
  }

  const searchLine =
    search.status === "searching"
      ? t("search.searching")
      : search.status === "error"
        ? t("search.error")
        : search.status === "done"
          ? search.results.length
            ? t("search.count", { count: search.results.length })
            : t("search.empty", { query: search.query })
          : t("search.hint");

  const statusOf = (userId: string) => (snapshot ? personStatus(userId, snapshot) : "available");
  const statusText = { you: t("status.you"), member: t("status.member"), invited: t("status.invited") } as const;
  const disabledKeys = search.status === "done" ? search.results.filter((u) => statusOf(u.id) !== "available").map((u) => u.id) : [];

  return (
    <Dialog
      title={t("title")}
      description={t("lede")}
      footer={
        <>
          <Button variant="quiet" size="md" onPress={() => onOpenChange(false)}>
            {t("close")}
          </Button>
          <Button variant="primary" size="md" isDisabled={!selected} isPending={sending} onPress={() => void send()}>
            {t("send")}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <div aria-live="polite" className="empty:hidden">
          {notice ? <InlineAlert tone="success">{notice}</InlineAlert> : null}
        </div>
        {error ? (
          <div role="alert">
            <InlineAlert tone="danger">{error}</InlineAlert>
          </div>
        ) : null}

        {selected ? (
          <div className="flex flex-wrap items-center gap-3 rounded-field border border-line px-3 py-2">
            <Avatar name={selected.name} src={selected.avatarUrl} userId={selected.id} size="lg" />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-ui-sm text-ink-3">{t("selected.label")}</span>
              <span className="truncate text-ui-md text-ink">{selected.name}</span>
              <span className="truncate text-ui-sm text-ink-3">@{selected.handle}</span>
            </span>
            <Button variant="secondary" size="md" onPress={() => setSelected(null)}>
              {t("selected.change")}
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <SearchField
              label={t("search.label")}
              placeholder={t("search.placeholder")}
              value={query}
              onChange={onQueryChange}
              autoFocus={finePointer}
            />
            <p aria-live="polite" className="m-0 text-ui-sm text-ink-3">
              {searchLine}
            </p>
            {search.status === "done" && search.results.length > 0 ? (
              <ListBox
                aria-label={t("search.label")}
                items={search.results}
                disabledKeys={disabledKeys}
                onAction={(key) => pick(String(key))}
                className="-mx-1.5 rounded-field border border-line"
              >
                {(person) => {
                  const status = statusOf(person.id);
                  return (
                    <ListBoxItem
                      id={person.id}
                      textValue={person.name}
                      icon={<Avatar name={person.name} src={person.avatarUrl} userId={person.id} size="lg" />}
                      description={
                        status === "available"
                          ? `@${person.handle} · ${tr(`roles.${person.primaryRole}.short`)}`
                          : `@${person.handle} · ${statusText[status]}`
                      }
                    >
                      {person.name}
                    </ListBoxItem>
                  );
                }}
              </ListBox>
            ) : null}
          </div>
        )}

        <Select
          label={t("role.label")}
          selectedKey={role}
          onSelectionChange={(key) => setRole(String(key) as InviteRole)}
          description={tr(`roles.${role}.responsibility`)}
        >
          {INVITE_ROLES.map((r) => (
            <SelectItem key={r} id={r}>
              {tr(`roles.${r}.name`)}
            </SelectItem>
          ))}
        </Select>

        <TextArea
          label={t("message.label")}
          placeholder={t("message.placeholder")}
          value={message}
          onChange={setMessage}
          maxLength={MESSAGE_MAX}
          rows={3}
        />

        <section aria-labelledby="invite-pending-title" className="flex flex-col gap-2">
          <h3 id="invite-pending-title" className="m-0 text-label text-ink-3 uppercase">
            {t("pending.title")}
          </h3>
          {team.status === "loading" ? (
            <div className="flex flex-col gap-2" aria-hidden>
              <Skeleton className="h-11 w-full" />
              <Skeleton className="h-11 w-full" />
            </div>
          ) : team.status === "error" ? (
            <InlineAlert
              tone="danger"
              action={
                <Button
                  variant="secondary"
                  size="md"
                  onPress={() => {
                    setTeam({ status: "loading" });
                    setLoadCount((n) => n + 1);
                  }}
                >
                  {t("load.retry")}
                </Button>
              }
            >
              {t("load.error")}
            </InlineAlert>
          ) : pending.length === 0 ? (
            <p className="m-0 text-ui-sm text-ink-3">{t("pending.empty")}</p>
          ) : (
            <ul className="m-0 flex list-none flex-col p-0">
              {pending.map((invitation) => (
                <li key={invitation.id} className="flex min-h-11 flex-wrap items-center gap-3 border-b border-line py-2 last:border-b-0">
                  <Avatar name={invitation.invitee.name} src={invitation.invitee.avatarUrl} userId={invitation.invitee.id} size="lg" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-ui-md text-ink">{invitation.invitee.name}</span>
                    <span className="truncate text-ui-sm text-ink-3">
                      {invitation.roles.map((r) => tr(`roles.${r}.short`)).join(" · ")}
                      {" · "}
                      {t("pending.invited", { date: format.dateTime(new Date(invitation.createdAt), { dateStyle: "medium" }) })}
                    </span>
                  </span>
                  <Button
                    variant="secondary"
                    size="md"
                    isPending={withdrawing === invitation.id}
                    isDisabled={withdrawing !== null && withdrawing !== invitation.id}
                    aria-label={t("pending.withdrawLabel", { name: invitation.invitee.name })}
                    onPress={() => void withdraw(invitation)}
                  >
                    {t("pending.withdraw")}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </Dialog>
  );
}
