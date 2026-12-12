"use client";
/**
 * Discover's view switch (each view is a URL, so it is navigation, not tabs) and its filters.
 * Native selects: accessible, keyboard-friendly and use the platform picker on phones.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { PROJECT_ROLES, type ProjectRole } from "@/contracts/roles";
import { SKILLS, type SkillId } from "@/contracts/skills";
import { cx, frameClass } from "@/features/shell/editorial";
import { useRoleLabels, useSkillLabels } from "@/features/shell/labels";
import { DISCOVER_VIEWS, discoverHref, filtersFor, type DiscoverParams } from "./params";

export function FilterBar({ params, categories }: { params: DiscoverParams; categories: string[] }) {
  const t = useTranslations("discover");
  const roles = useRoleLabels();
  const skills = useSkillLabels();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const show = filtersFor(params.view);
  const activeCount =
    (show.role && params.role ? 1 : 0) + (show.skill && params.skill ? 1 : 0) + (show.category && params.category ? 1 : 0);

  function update(next: Partial<DiscoverParams>) {
    startTransition(() => {
      router.replace(discoverHref({ ...params, ...next }), { scroll: false });
    });
  }

  const filters = (
          <div className="flex flex-wrap items-end gap-x-6 gap-y-3" role="group" aria-label={t("filters.label")}>
            {show.role ? (
              <FilterSelect
                label={t("filters.role")}
                value={params.role ?? ""}
                anyLabel={t("filters.any")}
                options={PROJECT_ROLES.map((r) => ({ value: r, label: roles.name(r) }))}
                onChange={(v) => update({ role: (v || null) as ProjectRole | null })}
              />
            ) : null}
            {show.skill ? (
              <FilterSelect
                label={t("filters.skill")}
                value={params.skill ?? ""}
                anyLabel={t("filters.any")}
                options={SKILLS.map((s) => ({ value: s, label: skills.name(s) }))}
                onChange={(v) => update({ skill: (v || null) as SkillId | null })}
              />
            ) : null}
            {show.category && categories.length > 0 ? (
              <FilterSelect
                label={t("filters.category")}
                value={params.category ?? ""}
                anyLabel={t("filters.any")}
                options={categories.map((c) => ({ value: c, label: c }))}
                onChange={(v) => update({ category: v || null })}
              />
            ) : null}
            {activeCount > 0 ? (
              <button
                type="button"
                onClick={() => update({ role: null, skill: null, category: null })}
                className="h-8 text-ui-sm text-ink-2 underline decoration-line-strong underline-offset-4 hover:text-ink hover:decoration-ink"
              >
                {t("filters.clear")}
              </button>
            ) : null}
          </div>
  );

  return (
    <div className="sticky top-14 z-30 border-y border-line bg-bg" aria-busy={pending || undefined}>
      <div className={cx(frameClass, "flex flex-col gap-3 py-3 lg:flex-row lg:items-center lg:gap-10")}>
        <nav
          aria-label={t("views.label")}
          className="overflow-x-auto [mask-image:linear-gradient(to_right,black_88%,transparent)] lg:[mask-image:none]"
        >
          <ul className="flex min-w-max items-center gap-1">
            {DISCOVER_VIEWS.map((view) => {
              const current = params.view === view;
              return (
                <li key={view}>
                  <Link
                    href={discoverHref({ ...params, view })}
                    scroll={false}
                    aria-current={current ? "page" : undefined}
                    className={cx(
                      "inline-flex h-8 items-center px-2.5 text-ui-sm tracking-caps uppercase transition-colors duration-[var(--a-dur-1)] ease-atelier-out",
                      current ? "bg-ink text-ink-inverse" : "text-ink-2 hover:text-ink",
                    )}
                  >
                    {t(`views.${view}`)}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {show.role || show.skill || show.category ? (
          <>
            {/* Phones: one disclosure instead of three full-width selects eating the first screen. */}
            <details className="group lg:hidden">
              <summary className="flex h-9 cursor-pointer list-none items-center justify-between border-t border-line text-ui-sm tracking-caps text-ink uppercase marker:hidden">
                <span>
                  {t("filters.label")} · {activeCount}
                </span>
                <span aria-hidden="true" className="transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <div className="pt-3 pb-2">{filters}</div>
            </details>
            <div className="hidden lg:ml-auto lg:block">{filters}</div>
          </>
        ) : null}
      </div>
    </div>
  );
}

function FilterSelect({
  label,
  value,
  anyLabel,
  options,
  onChange,
}: {
  label: string;
  value: string;
  anyLabel: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="font-mono text-label text-ink-3 uppercase">{label}</span>
      <span className="relative">
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={cx(
            "h-8 min-w-40 appearance-none rounded-none border-0 border-b bg-transparent pr-7 pl-0 text-ui-md text-ink",
            value ? "border-ink" : "border-line-strong",
            "hover:border-ink focus:border-ink",
          )}
        >
          <option value="">{anyLabel}</option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <span aria-hidden="true" className="pointer-events-none absolute top-1/2 right-1 -translate-y-1/2 text-ui-xs text-ink-3">
          ▾
        </span>
      </span>
    </label>
  );
}
