"use client";
/**
 * Discover's view switch (each view is a URL, so it is navigation, not tabs) and its filters.
 * Native selects: accessible, keyboard-friendly and use the platform picker on phones.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, useTransition, type CSSProperties } from "react";
import { PROJECT_ROLES, type ProjectRole } from "@/contracts/roles";
import { SKILLS, type SkillId } from "@/contracts/skills";
import { Icon } from "@/icons";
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
  // Phones: the view tabs scroll sideways; bring the current one into view (without moving the page) so a clipped
  // row always reads as "more to scroll" with the selection visible (QA-038).
  const viewsRef = useRef<HTMLElement>(null);
  // Position-aware edge fade: each side fades only while there is more row beyond it (none when everything fits).
  const [edges, setEdges] = useState({ start: true, end: true });
  useEffect(() => {
    const nav = viewsRef.current;
    if (!nav) return;
    const measure = () =>
      setEdges({ start: nav.scrollLeft <= 1, end: nav.scrollLeft + nav.clientWidth >= nav.scrollWidth - 1 });
    measure();
    nav.addEventListener("scroll", measure, { passive: true });
    const resize = new ResizeObserver(measure);
    resize.observe(nav);
    return () => {
      nav.removeEventListener("scroll", measure);
      resize.disconnect();
    };
  }, []);
  const fade =
    edges.start && edges.end
      ? undefined
      : `linear-gradient(90deg, ${edges.start ? "#000" : "transparent"}, #000 24px, #000 calc(100% - 24px), ${edges.end ? "#000" : "transparent"})`;
  const fadeStyle: CSSProperties | undefined = fade ? { maskImage: fade, WebkitMaskImage: fade } : undefined;
  useEffect(() => {
    const nav = viewsRef.current;
    const active = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !active) return;
    const left = active.offsetLeft - 16;
    const right = active.offsetLeft + active.offsetWidth + 24;
    if (left < nav.scrollLeft || right > nav.scrollLeft + nav.clientWidth) nav.scrollLeft = Math.max(0, left);
  }, [params.view]);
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
          ref={viewsRef}
          aria-label={t("views.label")}
          className="snap-x snap-proximity overflow-x-auto scroll-px-4"
          style={fadeStyle}
        >
          <ul className="flex min-w-max items-center gap-1 rounded-pill bg-surface p-1">
            {DISCOVER_VIEWS.map((view) => {
              const current = params.view === view;
              return (
                <li key={view} className="snap-start">
                  <Link
                    href={discoverHref({ ...params, view })}
                    scroll={false}
                    aria-current={current ? "page" : undefined}
                    className={cx(
                      "inline-flex h-8 items-center rounded-pill px-4 text-ui-md transition-colors duration-[var(--a-dur-1)] ease-atelier-out outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-focus",
                      current ? "bg-surface-2 text-ink" : "text-ink-2 hover:text-ink",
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
              <summary className="flex h-10 cursor-pointer list-none items-center justify-between rounded-field bg-surface px-3.5 text-ui-md text-ink outline-none marker:hidden focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-focus [&::-webkit-details-marker]:hidden">
                <span>
                  {t("filters.label")} · {activeCount}
                </span>
                <Icon name="chevron-down" size={16} className="transition-transform group-open:rotate-180 motion-reduce:transition-none" />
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
      <span className="text-ui-md text-ink-3">{label}</span>
      <span className="relative">
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={cx(
            "h-9 min-w-40 appearance-none rounded-field border-0 bg-surface-2 pr-9 pl-3.5 text-ui-md text-ink transition-colors",
            "hover:bg-surface-2/80 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-focus",
            value ? "text-ink" : "text-ink-2",
          )}
        >
          <option value="">{anyLabel}</option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <Icon name="chevron-down" size={16} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-ink-3" />
      </span>
    </label>
  );
}
