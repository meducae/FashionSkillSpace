# Brief — `atelier-components` (Design engineer · component system) — port 3005 is identity's; use 3008

Your job: the ATELIER component system in `src/ui/**`, built on **react-aria-components** (behaviour + accessibility)
and styled **only** with ATELIER tokens (`src/styles/tokens.css` via the Tailwind utility contract in
`src/styles/globals.css`). No default-library look. Start NOW with the provisional token values; `atelier-identity`
will message you when final fonts/tokens/icons land — then refine visuals.

## You own
`src/ui/**`, `src/app/internal/design/**` (living style guide; guard with `notFound()` unless
`process.env.NODE_ENV !== "production" || process.env.ATELIER_INTERNAL_ROUTES === "1"`), `messages/*/ui.json`
(built-in strings like close/loading/retry, in uz/ru/en).

## Components (each: all states — default/hover/pressed/focus-visible/disabled/invalid/loading; keyboard; ARIA;
reduced motion; two densities: `workspace` compact on the dark `[data-surface="atelier"]` and `editorial` on light)
- Actions: Button (primary · secondary · quiet · danger · link; xs/sm/md/lg; `isPending` real pending state; icon
  slots), IconButton (required `label`, shows Tooltip with optional shortcut), ToggleButton, ToggleButtonGroup
  (segmented), Link (Next-aware through RAC RouterProvider), Toolbar (roving focus, for tool rails).
- Inputs: TextField, TextArea, NumberField with **label scrubbing** (drag horizontally on the label, like pro tools),
  SearchField, Select, ComboBox, Checkbox, Switch, RadioGroup, Slider (+ inline numeric value), **ColorPicker**
  (ColorArea + hue ColorSlider + hex ColorField + swatch row for a brand palette + optional EyeDropper API).
- Overlays: Popover, Tooltip, Menu/MenuTrigger/SubmenuTrigger (with shortcut column), Dialog, Modal, Sheet (side),
  AlertDialog (destructive confirmation), Toast/Toaster (client store + `toast()` API; tell the lead when ready so it
  is mounted in `src/app/providers.tsx`).
- Navigation & structure: Tabs (with moving indicator), Disclosure/DisclosureGroup (inspector sections), Breadcrumbs,
  Separator, Tree (parts/layers), GridList (asset/fabric grids with selection), ListBox.
- Feedback & data: ProgressBar/Meter (real values only), Spinner (only when duration is genuinely unknown), Skeleton,
  StatusTag (open · approved · changes requested · draft · seed), Avatar, AvatarStack (presence, uses presence
  tokens), Kbd, EmptyState, ErrorState (with retry), InlineAlert, DemoDataBadge (`common.demoData`).
- Workspace panel kit: PanelHeader, PanelSection, PropertyRow (dense label/value grid), ResizeHandle styling for
  `react-resizable-panels` (accessible, visible on focus/hover only).
- LocaleSwitcher (UZ · RU · EN) using the server action `setLocale` from `src/i18n/actions.ts` + `router.refresh()`.
Icons: components take `icon` as a ReactNode prop so they do not depend on the icon set; use `src/icons` when it exists.

## Style guide
`/internal/design`: tokens (colour, type scale, spacing, motion), and every component in every state on both surfaces,
plus a dense "inspector" composition sample. Screenshot both surfaces via the render service and critique them.

## Quality bar
Precise, quiet, tactile. Hairline rules over boxes, restrained radii (`rounded-none|xs|sm`), shadows only on overlays,
motion 120–280 ms with `ease-atelier-out`, nothing bouncy in the workspace. Think Figma/Linear/Blender craft with fashion
editorial typography. Unit-test non-trivial logic (e.g. NumberField scrubbing maths). Report milestones to the lead and
announce APIs to atelier-uiws, atelier-uipub and atelier-ai as soon as each component group is usable.
