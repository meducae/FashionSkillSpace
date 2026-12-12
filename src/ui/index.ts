/**
 * ATELIER component system — OWNER: atelier-components. See src/ui/README.md for the API.
 * Import from "@/ui" in client components; in server components prefer the per-file path ("@/ui/button").
 */
export { cx } from "./cx";
export { Surface, SurfaceProvider, useSurface, useSurfaceAttributes } from "./surface";
export type { Density, SurfaceKind, SurfaceProps } from "./surface";
export { ariaKeyShortcuts, formatShortcut, matchShortcut, parseShortcut } from "./shortcut";
export type { Platform } from "./shortcut";
export { usePlatform } from "./use-platform";

// actions
export { Button } from "./button";
export type { ButtonProps, ButtonSize, ButtonVariant } from "./button";
export { buttonStyles } from "./button-styles";
export { IconButton } from "./icon-button";
export type { IconButtonProps } from "./icon-button";
export { ToggleButton, ToggleButtonGroup } from "./toggle-button";
export type { ToggleButtonGroupProps, ToggleButtonProps } from "./toggle-button";
export { Link } from "./link";
export type { LinkProps } from "./link";
export { Toolbar, ToolbarGroup, ToolbarSeparator } from "./toolbar";
export { Tooltip, TooltipTrigger } from "./tooltip";
export type { TooltipProps } from "./tooltip";
export { Kbd } from "./kbd";

// structure
export { Separator } from "./separator";
export { Tab, TabList, TabPanel, Tabs } from "./tabs";
export { Disclosure, DisclosureGroup, DisclosurePanel } from "./disclosure";
export { PanelHeader, PanelSection, PropertyList, PropertyRow } from "./panel";
export { ResizeHandle } from "./resize-handle";

// feedback
export { Spinner } from "./spinner";
