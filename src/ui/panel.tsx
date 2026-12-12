"use client";
/**
 * Workspace panel kit — dense, hairline-ruled structure for inspectors and side panels.
 *   PanelHeader  — 32px title bar with trailing actions
 *   PanelSection — collapsible group (a Disclosure, expanded by default)
 *   PropertyList / PropertyRow — read-only label/value pairs in a 2-column grid (a <dl>)
 * Editable rows: give fields labelPosition="side"; they share the label column width (--ui-label-col).
 */
import type { HTMLAttributes, ReactNode } from "react";
import { cx } from "./cx";
import { Disclosure, type DisclosureProps } from "./disclosure";

export interface PanelHeaderProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  title: ReactNode;
  /** Small secondary text after the title, set in mono (a version id "V12", a count). */
  meta?: ReactNode;
  actions?: ReactNode;
  level?: 2 | 3 | 4;
}

export function PanelHeader({ title, meta, actions, level = 2, className, ...rest }: PanelHeaderProps) {
  const H = `h${level}` as "h2";
  return (
    <div
      {...rest}
      className={cx(
        "flex h-(--a-panel-header-h) shrink-0 items-center gap-2 border-b border-line px-(--ui-panel-px)",
        className,
      )}
    >
      <H className="m-0 min-w-0 truncate font-text text-(length:--ui-fs-sm) font-semibold text-ink">{title}</H>
      {meta ? <span className="shrink-0 font-mono text-(length:--ui-label-fs) text-ink-3">{meta}</span> : null}
      <span className="flex-1" />
      {actions ? <div className="-mr-1 flex shrink-0 items-center gap-0.5">{actions}</div> : null}
    </div>
  );
}

export type PanelSectionProps = DisclosureProps;

export function PanelSection({ defaultExpanded = true, children, ...props }: PanelSectionProps) {
  return (
    <Disclosure defaultExpanded={defaultExpanded} {...props}>
      <div className="flex flex-col gap-1 px-(--ui-panel-px) pt-0.5 pb-3">{children}</div>
    </Disclosure>
  );
}

export function PropertyList({ className, children, ...rest }: HTMLAttributes<HTMLDListElement>) {
  return (
    <dl
      {...rest}
      className={cx(
        "m-0 grid grid-cols-[var(--ui-label-col,88px)_minmax(0,1fr)] items-baseline gap-x-3 gap-y-1.5",
        className,
      )}
    >
      {children}
    </dl>
  );
}

export interface PropertyRowProps {
  label: ReactNode;
  /** The value; or pass children for richer content. */
  value?: ReactNode;
  children?: ReactNode;
  /** Render the value in the mono face (hashes, ids, codes). */
  mono?: boolean;
}

export function PropertyRow({ label, value, children, mono = false }: PropertyRowProps) {
  return (
    <>
      <dt className="min-w-0 truncate text-(length:--ui-label-fs) text-ink-3">{label}</dt>
      <dd
        className={cx(
          "m-0 min-w-0 text-(length:--ui-fs-sm) text-ink tabular-nums",
          mono ? "truncate font-mono" : "font-text",
        )}
      >
        {value ?? children}
      </dd>
    </>
  );
}
