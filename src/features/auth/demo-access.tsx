"use client";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import type { DemoPersonaDTO } from "@/contracts/domain";
import type { ProjectRole } from "@/contracts/roles";
import { DemoDataMark, Eyebrow } from "@/features/shell/editorial";
import { Button } from "@/ui";
import { useRoleLabels } from "@/features/shell/labels";
import { Monogram } from "@/features/shell/monogram";
import { demoSignIn } from "./api";

type Group = "talent" | "direction" | "houses" | "education";
const GROUP_OF: Record<ProjectRole, Group> = {
  designer: "talent",
  textile_specialist: "talent",
  "3d_artist": "talent",
  stylist: "talent",
  photographer: "talent",
  model: "talent",
  art_director: "direction",
  brand_rep: "houses",
  mentor: "education",
};
const GROUP_ORDER: Group[] = ["talent", "direction", "houses", "education"];

/** Demo personas as a call sheet: who is on set, what they do, one press to step into their role. */
export function DemoAccess({ personas, next }: { personas: DemoPersonaDTO[]; next: string }) {
  const t = useTranslations("auth.demo");
  const roles = useRoleLabels();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [activeHandle, setActiveHandle] = useState<string | null>(null);
  const [failedHandle, setFailedHandle] = useState<string | null>(null);

  function enter(handle: string) {
    setActiveHandle(handle);
    setFailedHandle(null);
    startTransition(async () => {
      const result = await demoSignIn(handle);
      if (result.ok) {
        router.replace(next);
        router.refresh();
        return;
      }
      setFailedHandle(handle);
      setActiveHandle(null);
    });
  }

  // The numbered demo path (demoStep 1, 2, 3…) comes first; everyone else is grouped by what they do.
  const path = personas.filter((p) => p.demoStep != null).sort((a, b) => (a.demoStep ?? 0) - (b.demoStep ?? 0));
  const rest = personas.filter((p) => p.demoStep == null);
  const groups = [
    ...(path.length > 0 ? [{ key: "path" as const, people: path }] : []),
    ...GROUP_ORDER.map((g) => ({ key: g, people: rest.filter((p) => GROUP_OF[p.user.primaryRole] === g) })),
  ].filter((g) => g.people.length > 0);

  return (
    <section aria-labelledby="demo-access-title" className="flex flex-col">
      <div className="flex flex-wrap items-center gap-3">
        <Eyebrow>{t("eyebrow")}</Eyebrow>
        <DemoDataMark />
      </div>
      <h2 id="demo-access-title" className="mt-4 font-display text-display-sm">
        {t("title")}
      </h2>
      <p className="mt-3 max-w-[56ch] text-body-sm text-ink-2">{t("lede")}</p>

      {groups.length === 0 ? (
        <p className="mt-8 border-t border-line pt-6 text-body-sm text-ink-3">{t("empty")}</p>
      ) : (
        <div className="mt-8 flex flex-col gap-10">
          {groups.map((group) => (
            <div key={group.key}>
              <Eyebrow as="h3" className="mb-2">
                {t(`groups.${group.key}`)}
              </Eyebrow>
              <ul className="border-t border-line">
                {group.people.map(({ user, brand, story, demoStep }) => {
                  const busy = pending && activeHandle === user.handle;
                  return (
                    <li key={user.id} className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-3 border-b border-line py-4 sm:grid-cols-[auto_1fr_auto] sm:items-center">
                      {group.key === "path" && demoStep != null ? (
                        <span className="flex size-11 items-center justify-center bg-ink font-display text-display-xs text-ink-inverse">
                          <span aria-hidden="true">{demoStep}</span>
                          <span className="sr-only">{t("step", { n: demoStep })}</span>
                        </span>
                      ) : (
                        <Monogram name={user.name} avatarUrl={user.avatarUrl} size={44} />
                      )}
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-baseline gap-x-3">
                          <span className="font-display text-display-xs">{user.name}</span>
                          <span className="font-mono text-label text-ink-3 uppercase">
                            {roles.short(user.primaryRole)}
                            {brand ? ` · ${brand.name}` : ""}
                          </span>
                        </p>
                        {user.headline ? <p className="mt-0.5 text-body-sm text-ink-2">{user.headline}</p> : null}
                        <p className="mt-1.5 text-ui-md text-ink-3">{story}</p>
                        {failedHandle === user.handle ? (
                          <p role="alert" className="mt-1.5 text-ui-md text-danger">
                            {t("failed")}
                          </p>
                        ) : null}
                      </div>
                      <Button
                        variant="secondary"
                        onPress={() => enter(user.handle)}
                        isPending={busy}
                        isDisabled={pending && !busy}
                        aria-label={t("enterAs", { name: user.name })}
                        className="col-span-2 sm:col-span-1"
                      >
                        {busy ? t("entering") : t("enterAs", { name: user.name.split(" ")[0] ?? user.name })}
                      </Button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
