"use client";
/**
 * Team formation for a brief: (1) create the project with your own roles, (2) fill the roles the brief needs by
 * inviting people found through verified evidence for that role. Every step calls the platform API for real.
 */
import NextLink from "next/link";
import { useTranslations } from "next-intl";
import { useState, useTransition, type FormEvent } from "react";
import { Form } from "react-aria-components";
import type { BriefDTO, TalentCardDTO } from "@/contracts/domain";
import { PROJECT_ROLES, type ProjectRole } from "@/contracts/roles";
import { requestJson } from "@/features/shell/api-client";
import { cx, Eyebrow } from "@/features/shell/editorial";
import { useRoleLabels } from "@/features/shell/labels";
import { Monogram } from "@/features/shell/monogram";
import { routes } from "@/features/shell/routes";
import { Button, Checkbox, CheckboxGroup, InlineAlert, Link, SearchField, Spinner, TextArea, TextField } from "@/ui";
import { buttonStyles } from "@/ui/button-styles";

interface CreatedProject {
  id: string;
  title: string;
}

function createdProjectOf(data: unknown): CreatedProject | null {
  if (!data || typeof data !== "object") return null;
  const obj = ("project" in data && data.project && typeof data.project === "object" ? data.project : data) as {
    id?: unknown;
    title?: unknown;
  };
  return typeof obj.id === "string" ? { id: obj.id, title: typeof obj.title === "string" ? obj.title : "" } : null;
}

export function StartProject({ brief, viewerId }: { brief: BriefDTO; viewerId: string }) {
  const t = useTranslations("house.brief.start");
  const tf = useTranslations("auth.field");
  const roles = useRoleLabels();
  const [project, setProject] = useState<CreatedProject | null>(null);
  const [myRoles, setMyRoles] = useState<ProjectRole[]>([]);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();
  const needed = brief.requiredRoles;
  const roleOrder: ProjectRole[] = [
    ...needed.map((r) => r.role),
    ...PROJECT_ROLES.filter((r) => r !== "brand_rep" && r !== "mentor" && !needed.some((n) => n.role === r)),
  ];

  function onCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setFailed(false);
    startTransition(async () => {
      const res = await requestJson<unknown>("/api/projects", {
        method: "POST",
        body: {
          title: String(data.get("title") ?? "").trim(),
          description: String(data.get("description") ?? "").trim(),
          visibility: "brief",
          briefId: brief.id,
          myRoles,
        },
      });
      const created = res.ok ? createdProjectOf(res.data) : null;
      if (!created) {
        setFailed(true);
        return;
      }
      setProject(created);
    });
  }

  return (
    <div className="grid grid-cols-1 gap-x-6 gap-y-14 lg:grid-cols-12">
      <section aria-labelledby="step-project" className="lg:col-span-5">
        <Eyebrow>01</Eyebrow>
        <h2 id="step-project" className="mt-2 font-display text-display-sm">
          {t("steps.project")}
        </h2>
        {project ? (
          <div role="status" className="mt-6 border-t border-line pt-5">
            <p className="font-display text-display-xs">{project.title}</p>
            <p className="mt-2 text-body-sm text-ink-2">{t("created")}</p>
          </div>
        ) : (
          <Form onSubmit={onCreate} className="mt-6 flex flex-col gap-5" aria-busy={pending}>
            <TextField
              name="title"
              size="lg"
              label={t("projectTitle")}
              description={t("projectTitleHint")}
              isRequired
              maxLength={120}
              validate={(v) => (v.trim() ? null : tf("required"))}
            />
            <TextArea name="description" label={t("description")} maxLength={2000} />
            <CheckboxGroup
              label={t("myRoles")}
              description={t("myRolesHint")}
              value={myRoles}
              onChange={(v) => setMyRoles(v.slice(0, 4) as ProjectRole[])}
              isRequired
              validate={(v) => (v.length > 0 ? null : tf("required"))}
            >
              <div className="grid grid-cols-1 gap-x-6 gap-y-2.5 sm:grid-cols-2">
                {roleOrder.map((role) => (
                  <Checkbox key={role} value={role} isDisabled={myRoles.length >= 4 && !myRoles.includes(role)}>
                    {roles.name(role)}
                  </Checkbox>
                ))}
              </div>
            </CheckboxGroup>
            <p className="text-ui-md text-ink-2">{t("visibility")}</p>
            {failed ? <InlineAlert tone="danger">{t("createFailed")}</InlineAlert> : null}
            <div>
              <Button type="submit" variant="primary" size="lg" isPending={pending}>
                {pending ? t("creating") : t("create")}
              </Button>
            </div>
          </Form>
        )}
      </section>

      <section aria-labelledby="step-team" className={cx("lg:col-span-7", !project && "opacity-60")}>
        <Eyebrow>02</Eyebrow>
        <h2 id="step-team" className="mt-2 font-display text-display-sm">
          {t("steps.team")}
        </h2>
        <p className="mt-2 font-mono text-label text-ink-2 uppercase">{t("needed")}</p>
        <ul className="mt-3 border-t border-line">
          {needed.map((r) => (
            <RoleSlot
              key={r.role}
              role={r.role}
              count={r.count}
              mine={myRoles.includes(r.role)}
              projectId={project?.id ?? null}
              viewerId={viewerId}
            />
          ))}
        </ul>
        {project ? (
          <NextLink href={routes.project(project.id)} className={cx(buttonStyles({ variant: "primary", size: "lg" }), "mt-8")}>
            {t("goToProject")}
          </NextLink>
        ) : null}
      </section>
    </div>
  );
}

function RoleSlot({
  role,
  count,
  mine,
  projectId,
  viewerId,
}: {
  role: ProjectRole;
  count: number;
  mine: boolean;
  projectId: string | null;
  viewerId: string;
}) {
  const t = useTranslations("house.brief.start");
  const tp = useTranslations("discover.person");
  const roles = useRoleLabels();
  const [results, setResults] = useState<TalentCardDTO[] | null>(null);
  const [searchFailed, setSearchFailed] = useState(false);
  const [invited, setInvited] = useState<Record<string, "sending" | "sent" | "failed">>({});
  const [searching, startSearch] = useTransition();
  // Only people who have joined fill a slot; invitations are pending until accepted (no fabricated progress).
  const filled = mine ? 1 : 0;
  const pending = Object.values(invited).filter((s) => s === "sent").length;

  function search(q: string) {
    setSearchFailed(false);
    startSearch(async () => {
      const params = new URLSearchParams({ role, limit: "8" });
      if (q.trim()) params.set("q", q.trim());
      const res = await requestJson<TalentCardDTO[] | { results: TalentCardDTO[] }>(`/api/talent?${params}`);
      if (!res.ok) {
        setSearchFailed(true);
        return;
      }
      const list = Array.isArray(res.data) ? res.data : res.data.results;
      setResults(list.filter((p) => p.user.id !== viewerId));
    });
  }

  async function invite(userId: string) {
    if (!projectId) return;
    setInvited((s) => ({ ...s, [userId]: "sending" }));
    const res = await requestJson(`/api/projects/${encodeURIComponent(projectId)}/invitations`, {
      method: "POST",
      body: { userId, roles: [role], message: "" },
    });
    setInvited((s) => ({ ...s, [userId]: res.ok ? "sent" : "failed" }));
  }

  return (
    <li className="border-b border-line py-4">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <p className="text-body-md text-ink">
          {roles.name(role)}
          {mine ? <span className="ml-2 font-mono text-label text-ink-2 uppercase">{t("yourself")}</span> : null}
        </p>
        <p className="font-mono text-ui-sm text-ink-2">
          {t("filled", { filled: Math.min(filled, count), count })}
          {pending > 0 ? ` · ${t("pending", { count: pending })}` : null}
        </p>
      </div>
      {projectId ? (
        <SearchField
          className="mt-3 max-w-md"
          label={t("search", { role: roles.short(role) })}
          onSubmit={search}
          isDisabled={searching}
        />
      ) : null}
      {searching ? <Spinner className="mt-3" /> : null}
      {searchFailed ? <InlineAlert tone="danger" className="mt-3">{t("searchFailed")}</InlineAlert> : null}
      {results ? (
        results.length === 0 ? (
          <p className="mt-3 text-ui-md text-ink-2">{t("searchEmpty")}</p>
        ) : (
          <>
            <p className="mt-3 text-ui-sm text-ink-2">{t("searchHint")}</p>
            <ul className="mt-2 flex flex-col">
              {results.map((p) => {
                const state = invited[p.user.id];
                return (
                  <li key={p.user.id} className="flex flex-wrap items-center gap-3 py-2">
                    <Monogram name={p.user.name} avatarUrl={p.user.avatarUrl} size={28} />
                    <span className="min-w-0 flex-1">
                      <Link href={routes.folio(p.user.handle)} variant="quiet">
                        {p.user.name}
                      </Link>
                      <span className="block font-mono text-ui-xs text-ink-2">
                        {tp("basedOn", { items: p.verifiedItems, projects: p.verifiedProjects })}
                      </span>
                    </span>
                    {state === "sent" ? (
                      <span role="status" className="font-mono text-label text-success uppercase">
                        {t("invited")}
                      </span>
                    ) : (
                      <Button
                        size="sm"
                        isPending={state === "sending"}
                        onPress={() => invite(p.user.id)}
                        aria-label={t("invite", { name: p.user.name })}
                      >
                        {state === "sending" ? t("inviting") : t("inviteShort")}
                      </Button>
                    )}
                    {state === "failed" ? (
                      <span role="alert" className="w-full text-ui-md text-danger">
                        {t("inviteFailed")}
                      </span>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </>
        )
      ) : null}
    </li>
  );
}
