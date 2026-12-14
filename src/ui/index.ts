/**
 * ATELIER component system — OWNER: atelier-components. See src/ui/README.md for the API.
 * Import from "@/ui" in client components; in server components prefer the per-file path ("@/ui/button").
 */
export { cx } from "./cx";
export { focusRing, focusRingInset, focusRingStatic, groupFocusRing, nativeFocusRing } from "./focus";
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
export type { TabListProps } from "./tabs";
export { Disclosure, DisclosureGroup, DisclosurePanel } from "./disclosure";
export { PanelHeader, PanelSection, PropertyList, PropertyRow } from "./panel";
export { ResizeHandle } from "./resize-handle";

// feedback
export { Spinner } from "./spinner";
export { ProgressBar, Meter } from "./progress";
export type { MeterProps, ProgressBarProps } from "./progress";
export { Skeleton, SkeletonText, EmptyState, InlineAlert } from "./states";
export type { AlertTone, EmptyStateProps, InlineAlertProps } from "./states";
export { ErrorState } from "./error-state";
export type { ErrorStateProps } from "./error-state";
export { StatusTag, DemoDataBadge } from "./status";
export type { BuiltInStatus, StatusTagProps, StatusTone } from "./status";
export { Avatar, AvatarStack, presenceClasses, presenceIndex } from "./avatar";
export type { AvatarProps, AvatarSize, AvatarStackProps, AvatarStackUser, PresenceIndex } from "./avatar";
export { toast, toastQueue, Toaster } from "./toast";
export type { ToastOptions, ToastTone, ToasterProps } from "./toast";

// inputs
export { Label, Description, FieldError, fieldLayout, fieldShell } from "./field";
export type { FieldSize, LabelPosition } from "./field";
export { TextField, TextArea, SearchField } from "./text-field";
export type { SearchFieldProps, TextAreaProps, TextFieldProps } from "./text-field";
export { NumberField } from "./number-field";
export type { NumberFieldProps } from "./number-field";
export { scrubValue } from "./scrub";
export { Slider } from "./slider";
export type { SliderProps } from "./slider";
export { Select, SelectItem, ComboBox, ComboBoxItem } from "./select";
export type { ComboBoxProps, SelectProps } from "./select";
export { ListBox, ListBoxItem, ListBoxSection } from "./list-box";
export type { ListBoxItemProps } from "./list-box";
export { Checkbox, CheckboxGroup, Switch, RadioGroup, Radio } from "./choice";
export type { CheckboxGroupProps, CheckboxProps, RadioGroupProps, SwitchProps } from "./choice";
export { ColorPicker, ColorSwatchButton, toHex } from "./color-picker";
export { swatchRing } from "./swatch";
export type { ColorPickerProps, ColorSwatchButtonProps, PaletteEntry } from "./color-picker";

// overlays
export { Popover } from "./popover";
export type { PopoverProps } from "./popover";
export { Menu, MenuItem, MenuSection, MenuSeparator, MenuTrigger, SubmenuTrigger } from "./menu";
export type { MenuItemProps, MenuProps } from "./menu";
export { AlertDialog, Dialog, DialogTrigger, Modal, Sheet } from "./dialog";
export type { AlertDialogProps, DialogProps, ModalProps, SheetProps } from "./dialog";

// navigation & collections
export { Breadcrumb, Breadcrumbs } from "./breadcrumbs";
export { Tree, TreeItem } from "./tree";
export type { TreeItemProps } from "./tree";
export { GridList, GridListItem } from "./grid-list";
export type { GridListItemSoftProps as GridListItemProps, GridListProps } from "./grid-list";
export { MaterialTile } from "./material-tile";
export type { MaterialTileProps } from "./material-tile";
export { ContextualToolbar, FloatingToolbar } from "./floating-toolbar";
export type { ContextualToolbarProps, FloatingToolbarProps } from "./floating-toolbar";
export { LocaleSwitcher } from "./locale-switcher";

// phones & staged flows (UX v3, D-022)
export { BottomSheet } from "./bottom-sheet";
export type { BottomSheetProps, BottomSheetRenderProps, SnapPoint } from "./bottom-sheet";
export { BottomNav, BottomNavItem } from "./bottom-nav";
export type { BottomNavItemProps, BottomNavProps } from "./bottom-nav";
export { CreateMenu } from "./create-menu";
export type { CreateMenuItem, CreateMenuProps } from "./create-menu";
export { SwatchRail } from "./swatch-rail";
export type { SwatchItem, SwatchRailProps } from "./swatch-rail";
export { Stepper } from "./stepper";
export type { StepperProps, StepperStep } from "./stepper";
export { ActionBar } from "./action-bar";
export type { ActionBarProps } from "./action-bar";
export { useKeyboardOpen, useVisualViewport } from "./use-visual-viewport";
export type { ViewportBox } from "./use-visual-viewport";

// fashion design system (FDS, D-023)
export { OptionTiles } from "./option-tiles";
export type { OptionTile, OptionTilesProps } from "./option-tiles";
export { MeasureSlider } from "./measure-slider";
export type { MeasureSliderProps, MeasureStop } from "./measure-slider";
export { ViewSwitch } from "./view-switch";
export type { ViewSwitchItem, ViewSwitchProps } from "./view-switch";
