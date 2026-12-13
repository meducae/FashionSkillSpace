"use client";
/**
 * Surface & density — OWNER: atelier-components.
 *
 * <Surface kind="atelier"> sets data-surface (tokens: dark workspace) and data-density (compact controls) on a div
 * AND provides a React context. Overlays (Popover, Menu, Tooltip, Modal, Select, BottomSheet…) are portaled to
 * <body>, outside that div; they read the context and stamp the same attributes on their own root, so a menu opened
 * from the workspace is dark and compact too. A raw `data-surface` attribute alone cannot do that.
 * Outside any <Surface> an overlay stamps nothing and takes the page root's plane (:root = obsidian), so a menu on a
 * dark page is a raised dark plane, never a Mist one (identity's ruling: an overlay takes the scheme of the plane it
 * opens from). Wrap a Mist band in <Surface kind="editorial"> (or <SurfaceProvider>) for light overlays there.
 */
import { createContext, useContext, useMemo, type HTMLAttributes, type ReactNode } from "react";
import { cx } from "./cx";

export type SurfaceKind = "editorial" | "atelier";
export type Density = "editorial" | "workspace";

export interface SurfaceValue {
  surface: SurfaceKind;
  density: Density;
}

/** What `useSurface()` reports outside any provider: the root plane's density (editorial); no surface attribute. */
const DEFAULT: SurfaceValue = { surface: "editorial", density: "editorial" };
const SurfaceContext = createContext<SurfaceValue | null>(null);

/** The surface and density in effect (for density-dependent sizing). Outside a provider: editorial density. */
export function useSurface(): SurfaceValue {
  return useContext(SurfaceContext) ?? DEFAULT;
}

/**
 * Attributes for the root element of a portaled overlay so it renders on the surface it was opened from.
 * Spread onto the overlay's outermost element. Empty outside a <Surface>: the overlay inherits :root.
 */
export function useSurfaceAttributes(): { "data-surface"?: SurfaceKind; "data-density"?: Density } {
  const ctx = useContext(SurfaceContext);
  return ctx ? { "data-surface": ctx.surface, "data-density": ctx.density } : {};
}

/** Context only — for code that already sets data-surface / data-density on its own element. */
export function SurfaceProvider({
  kind,
  density,
  children,
}: {
  kind: SurfaceKind;
  density?: Density;
  children: ReactNode;
}) {
  const value = useMemo<SurfaceValue>(
    () => ({ surface: kind, density: density ?? (kind === "atelier" ? "workspace" : "editorial") }),
    [kind, density],
  );
  return <SurfaceContext.Provider value={value}>{children}</SurfaceContext.Provider>;
}

export interface SurfaceProps extends HTMLAttributes<HTMLDivElement> {
  kind: SurfaceKind;
  /** Defaults to `workspace` on the atelier surface and `editorial` otherwise. */
  density?: Density;
}

/** A region on a given surface. Paints its own background and ink so tokens switch visibly. */
export function Surface({ kind, density, className, children, ...rest }: SurfaceProps) {
  const d: Density = density ?? (kind === "atelier" ? "workspace" : "editorial");
  return (
    <SurfaceProvider kind={kind} density={d}>
      <div {...rest} data-surface={kind} data-density={d} className={cx("bg-bg text-ink font-text", className)}>
        {children}
      </div>
    </SurfaceProvider>
  );
}
