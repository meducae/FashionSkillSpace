"use client";
/**
 * Surface & density — OWNER: atelier-components.
 *
 * <Surface kind="atelier"> sets data-surface (tokens: dark workspace) and data-density (compact controls) on a div
 * AND provides a React context. Overlays (Popover, Menu, Tooltip, Modal, Select, Toast…) are portaled to <body>,
 * outside that div; they read the context and stamp the same attributes on their own root, so a menu opened
 * from the workspace is dark and compact too. A raw `data-surface` attribute alone cannot do that.
 */
import "./ui.css";
import { createContext, useContext, useMemo, type HTMLAttributes, type ReactNode } from "react";
import { cx } from "./cx";

export type SurfaceKind = "editorial" | "atelier";
export type Density = "editorial" | "workspace";

export interface SurfaceValue {
  surface: SurfaceKind;
  density: Density;
}

const DEFAULT: SurfaceValue = { surface: "editorial", density: "editorial" };
const SurfaceContext = createContext<SurfaceValue>(DEFAULT);

export function useSurface(): SurfaceValue {
  return useContext(SurfaceContext);
}

/**
 * Attributes for the root element of a portaled overlay so it renders on the surface it was opened from.
 * Spread onto the overlay's outermost element.
 */
export function useSurfaceAttributes(): { "data-surface": SurfaceKind; "data-density": Density } {
  const { surface, density } = useSurface();
  return { "data-surface": surface, "data-density": density };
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
