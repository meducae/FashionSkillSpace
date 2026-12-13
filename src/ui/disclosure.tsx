"use client";
/**
 * Disclosure / DisclosureGroup — collapsible sections (inspector groups, brief details).
 * Height animates with RAC's --disclosure-panel-height (180 ms); collapsed content stays findable (until-found).
 */
import {
  Button,
  Disclosure as RACDisclosure,
  DisclosureGroup as RACDisclosureGroup,
  DisclosurePanel as RACDisclosurePanel,
  Heading,
  composeRenderProps,
  type DisclosureGroupProps,
  type DisclosurePanelProps,
  type DisclosureProps as RACDisclosureProps,
} from "react-aria-components";
import type { ReactNode } from "react";
import { cx } from "./cx";
import { Glyph } from "./glyphs";

export interface DisclosureProps extends Omit<RACDisclosureProps, "children"> {
  title: ReactNode;
  /** Controls shown at the right of the header (outside the toggle button). */
  actions?: ReactNode;
  /** Heading level of the title. */
  level?: 2 | 3 | 4 | 5 | 6;
  children: ReactNode;
}

export function Disclosure({ title, actions, level = 3, children, className, ...props }: DisclosureProps) {
  return (
    <RACDisclosure
      {...props}
      className={composeRenderProps(className, (cn) => cx("group/disclosure", cn))}
    >
      <div className="flex min-h-(--ui-h-md) items-center gap-1 pr-(--ui-panel-px)">
        <Heading level={level} className="m-0 min-w-0 flex-1">
          <Button
            slot="trigger"
            className={cx(
              "flex w-full min-w-0 cursor-default items-center gap-1.5 rounded-(--ui-r-row) py-1.5 pl-(--ui-panel-px) text-left font-text font-semibold data-hovered:bg-(color:--ui-tone-1)",
              "text-(length:--ui-fs-sm) text-ink-2 transition-colors duration-(--a-dur-1) data-hovered:text-ink",
              "group-data-expanded/disclosure:text-ink focus-visible:-outline-offset-2",
            )}
          >
            <Glyph
              name="chevron-right"
              className="size-3 shrink-0 text-ink-3 transition-transform duration-(--a-dur-2) ease-atelier-out group-data-expanded/disclosure:rotate-90"
            />
            <span className="truncate">{title}</span>
          </Button>
        </Heading>
        {actions ? <div className="flex shrink-0 items-center gap-0.5">{actions}</div> : null}
      </div>
      <DisclosurePanel>{children}</DisclosurePanel>
    </RACDisclosure>
  );
}

export function DisclosurePanel({ className, ...props }: DisclosurePanelProps) {
  return (
    <RACDisclosurePanel
      {...props}
      className={composeRenderProps(className, (cn) =>
        cx(
          "h-(--disclosure-panel-height) overflow-clip transition-[height] duration-(--a-dur-2) ease-atelier-out",
          // Workspace: never animate layout properties (design-system §7) — sections open instantly.
          "in-data-[density=workspace]:transition-none",
          cn,
        ),
      )}
    />
  );
}

export function DisclosureGroup({ className, ...props }: DisclosureGroupProps) {
  return <RACDisclosureGroup {...props} className={composeRenderProps(className, (cn) => cx("flex flex-col", cn))} />;
}
