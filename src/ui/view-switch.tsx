"use client";
/**
 * ViewSwitch: which view of the garment is shown (Front · Back · 3D). OWNER: atelier-components. FDS, D-023.
 *
 *   <ViewSwitch aria-label={t("view")} items={[{ id: "front", label: "Front" }, { id: "back", label: "Back" },
 *     { id: "3d", label: "3D", isDisabled: !ready }]} selectedKey={view} onSelectionChange={setView} />
 *
 * - A segmented toggle group (RAC ToggleButtonGroup, single, never empty): one Tab stop, arrow keys move, Enter/Space
 *   switch; the thumb slides (instant under reduced motion).
 * - appearance "floating" (default): compact, on identity's selective glass, for sitting over a canvas or flat
 *   (flats.md §7: top centre of the stage, 16 px down: `absolute top-4 left-1/2 -translate-x-1/2`).
 *   "inline": the plain segmented track, for toolbars and panels.
 * - 44 px tall on touch screens.
 */
import type { Key } from "react-aria-components";
import type { ReactNode } from "react";
import { cx } from "./cx";
import { ToggleButton, ToggleButtonGroup } from "./toggle-button";

export interface ViewSwitchItem {
  id: string;
  label: string;
  icon?: ReactNode;
  /** Not available for this garment or not ready yet. */
  isDisabled?: boolean;
}

export interface ViewSwitchProps {
  "aria-label": string;
  items: ViewSwitchItem[];
  selectedKey: string;
  onSelectionChange: (id: string) => void;
  appearance?: "floating" | "inline";
  className?: string;
}

export function ViewSwitch({
  "aria-label": label,
  items,
  selectedKey,
  onSelectionChange,
  appearance = "floating",
  className,
}: ViewSwitchProps) {
  return (
    <div
      className={cx(
        "inline-flex [--ui-h-sm:32px] pointer-coarse:[--ui-h-sm:44px]",
        appearance === "floating" && "ui-glass rounded-pill p-1",
        className,
      )}
    >
      <ToggleButtonGroup
        aria-label={label}
        variant="segmented"
        selectionMode="single"
        disallowEmptySelection
        selectedKeys={[selectedKey]}
        onSelectionChange={(keys: Set<Key>) => {
          const [k] = keys;
          if (k != null) onSelectionChange(String(k));
        }}
      >
        {items.map((item) => (
          <ToggleButton key={item.id} id={item.id} size="sm" icon={item.icon} isDisabled={item.isDisabled}>
            {item.label}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
    </div>
  );
}
