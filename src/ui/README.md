# ATELIER component system — `src/ui`

Owner: **atelier-components**. Behaviour and accessibility come from **react-aria-components 1.23**; every visual comes
from ATELIER tokens (`src/styles/tokens.css`, owned by atelier-identity) plus a thin component layer (`src/ui/ui.css`).
Live specimens of every component in every state, on both surfaces: **`/internal/design`** (dev only; 404 in production
unless `ATELIER_INTERNAL_ROUTES=1`).

```ts
import { Button, IconButton, Surface, toast } from "@/ui";        // client components
import { StatusTag } from "@/ui/status";                           // server components: prefer per-file imports
import { buttonStyles } from "@/ui/button-styles";                 // style a plain <a>/<Link> as a button (server-safe)
```

## Rules of use

- **Surface.** Wrap the workspace root in `<Surface kind="atelier">` (dark tokens + compact density). Overlays
  (menus, selects, tooltips, dialogs) are portaled to `<body>`; they read the Surface context and render dark/compact too.
  A raw `data-surface` attribute alone leaves overlays light. `SurfaceProvider` = context only, for elements that set
  the attributes themselves. `data-density="editorial|workspace"` overrides density locally.
- **Density.** Sizes are density-aware: `md` is 40px on paper and 28px in the atelier. Use `size="sm"` for dense
  inspector rows (24px).
- **className** is for layout (margin, width, grid placement). Don't override colours or sizes with it — use variants.
- **Icons** are `ReactNode` props (`icon`, `iconEnd`): pass `<Icon name="…" />` from `@/icons`. Built-in glyphs
  (chevrons, check, close…) come from `src/ui/glyphs.tsx`, which switches to `@/icons` when it lands.
- **Strings.** Built-in strings (close, retry, clear search, scrub hint…) are localised in `messages/<locale>/ui.json`.
  Everything you pass (labels, titles) must come from your own namespace.
- **Focus.** Never `outline-none`/`outline-hidden` + a bare `outline-2` (Tailwind 4.3 keeps the style `none`). Use
  `focusRing`, `focusRingInset`, `groupFocusRing` (parent marked `group/focus`) or `nativeFocusRing` from `@/ui`.
- **Named groups only.** Inside components, Tailwind groups are named (`group/choice`, `group/row`, `group/tile`…).
  A bare `group` leaks hover/selected state into every nested control. Do the same in feature code.
- **Shortcuts.** One notation everywhere: `"mod+shift+z"` (`mod` = ⌘ on Apple, Ctrl elsewhere). Tooltips and menus
  only *display* shortcuts. Bind them with `matchShortcut(event, "mod+z", usePlatform())` so the key that works is
  exactly the one shown.
- **Truthful states.** `isPending` only while a real request is in flight. `ProgressBar` only with real values.
  `Spinner` only when the duration is genuinely unknown. Seeded records always show `<DemoDataBadge />`
  (or `<StatusTag status="seed" />`).

## Components

| Group | Exports | Notes |
|---|---|---|
| Surface | `Surface`, `SurfaceProvider`, `useSurface`, `useSurfaceAttributes` | `kind="atelier" \| "editorial"`, optional `density` |
| Actions | `Button` | `variant` primary · secondary (default) · quiet · danger (quiet at rest) · danger-strong (AlertDialog confirm only) · link; `size` xs–lg; `icon`, `iconEnd`, `isPending` |
| | `IconButton` | **required `label`** (aria-label + tooltip), `icon`, `shortcut`, `variant`, `tooltipPlacement` |
| | `ToggleButton`, `ToggleButtonGroup` | group `variant="segmented" \| "rail"`, travelling indicator; `iconOnly` + `label` (required) + `shortcut` → tooltip; `appearance="plain"` for per-row toggles (visibility, lock) |
| | `Toolbar`, `ToolbarGroup`, `ToolbarSeparator` | arrow-key roving focus; `orientation="vertical"` for tool rails |
| | `Link` | Next router via RAC RouterProvider, prefetch on hover/focus; `variant` inline · quiet; `isExternal` |
| | `Tooltip`, `TooltipTrigger`, `Kbd` | `<Tooltip shortcut="mod+k">`; `<Kbd shortcut variant="plain\|cap">` |
| Inputs | `TextField`, `TextArea`, `SearchField` | `label`, `description`, `errorMessage`, `labelPosition="top\|side"`, `size`; TextField `prefix`/`suffix`; TextArea grows with content |
| | `NumberField` | **label scrubbing**: drag the label (Shift ×10, Alt ×0.1, Esc restores); `unit`, `onScrubStart`/`onScrubEnd`, `showSteppers` (default on paper only) |
| | `Slider` | single value; `valueField` = inline editable number; `labelPosition` |
| | `Select`/`SelectItem`, `ComboBox`/`ComboBoxItem`, `ListBox`/`ListBoxItem`/`ListBoxSection` | items take `icon`, `description`; sections take `title` |
| | `Checkbox`, `CheckboxGroup`, `Switch`, `RadioGroup`, `Radio` | `Switch labelFirst` for settings rows |
| | `ColorPicker`, `ColorSwatchButton` | value/onChange in lowercase `#rrggbb`; `palette` swatches; EyeDropper only where supported; `onChangeEnd` for undo steps |
| Overlays | `Popover`, `Menu`, `MenuItem`, `MenuSection`, `MenuSeparator`, `MenuTrigger`, `SubmenuTrigger` | `Menu` brings its own Popover; items take `icon`, `shortcut`, `description`, `tone="danger"` |
| | `DialogTrigger`, `Modal`, `Sheet`, `Dialog`, `AlertDialog` | `Dialog title description footer`; `Sheet side="end"`; `AlertDialog confirmLabel tone onConfirm` (return a promise → pending until it settles) |
| | `toast()`, `toast.success()`, `toast.error()`, `toast.dismiss()`, `Toaster` | Toaster is mounted in `src/app/providers.tsx`. Errors persist; an `action` gives 8 s |
| Structure | `Tabs`, `TabList`, `Tab`, `TabPanel` | travelling indicator, measured from the selected tab (not RAC SharedElement, which can stick under StrictMode) |
| | `Disclosure`, `DisclosureGroup`, `DisclosurePanel` | `title`, `actions`, animated height |
| | `Breadcrumbs`, `Breadcrumb`, `Separator` | |
| | `Tree`, `TreeItem` | `title`, `icon`, `meta`, `actions` (revealed on hover/focus/selection) |
| | `GridList`, `GridListItem` | `layout="grid"` + `columns` (min tile px) or `layout="stack"` |
| Workspace kit | `PanelHeader`, `PanelSection`, `PropertyList`, `PropertyRow`, `ResizeHandle` | ResizeHandle = drop-in for react-resizable-panels `<Separator>` |
| Feedback | `ProgressBar`, `Meter`, `Spinner`, `Skeleton`, `SkeletonText` | real values only |
| | `StatusTag`, `DemoDataBadge` | `status` draft · open · approved · changes_requested · withdrawn · superseded · seed, or `tone` + children |
| | `Avatar`, `AvatarStack`, `presenceIndex`, `presenceClasses` | the same person always gets the same presence colour; `Avatar stacked` = separator ring |
| | `EmptyState`, `ErrorState`, `InlineAlert` | ErrorState `onRetry` + `isRetrying`; InlineAlert tone info · success · warning · danger · ai |
| Locale | `LocaleSwitcher` | UZ · RU · EN via the `setLocale` server action + `router.refresh()` |
| Utils | `swatchRing` (1px inset ring for every colour chip), `cx`, `buttonStyles`, `fieldLayout`, `fieldShell`, `formatShortcut`, `parseShortcut`, `ariaKeyShortcuts`, `matchShortcut`, `usePlatform`, `scrubValue`, `toHex` | |

## v2 Soft UI (redesign brief §06–§07, D-components-9)

- Radii come from identity's `--radius-*` tokens via density-aware `--ui-r-*` variables. Use `rounded-(--ui-r-field)`
  etc. in feature code that needs to match a control.
- Tonal fills: `bg-(color:--ui-tone-1..4)` (ink mixed into transparency) instead of outlines.
- Buttons: primary (ink pill) · secondary (tonal) · tertiary/quiet · danger · danger-strong (confirm only) ·
  **contextual** (toolbars).
- **FloatingToolbar** (`glass` default) · **ContextualToolbar** (`isOpen`, `contextKey`) · **MaterialTile**
  (inside `GridListItem indicator="content"`; `tint` previews a tintable fabric in the part's colour by multiplying
  the thumbnail).
- Tabs: `TabList variant="segmented"` (default) | `"underline"`. Popover: `shape="menu" | "popover"`.
- `.ui-glass`: identity's `--a-glass` tint; ONLY for controls floating over the 3D viewport or photography.
- Primary = inverse pill (warm off-white on dark planes); secondary = surface-2 fill; fields = surface-2, no border.
- **DemoDataBadge** = the one sample-data marker (D-019): the inline word "Demo" at the metadata line's size, a button
  that explains sample data in a popover. Put it inside the metadata line of every seeded record.

## Phones and staged flows (UX v3, D-022, D-components-11)

| Component | Use | Key props |
|---|---|---|
| `BottomSheet` | Panels on phones: studio parts, colour and fabric, notes, versions; action sheets | `snapPoints` (0–1 of the container · px · `"content"`), `snap`/`onSnapChange`, `modal` + `modalFromSnap` (non-modal below, so the canvas stays live), `isDismissable`, `portal={false}` (inside a positioned container), `safeArea`, `onHeightChange` + `--ui-sheet-h`, `title`, `footer`. Works inside `<DialogTrigger>` |
| `BottomNav`, `BottomNavItem` | The phone's main navigation | `aria-label`, `hideFrom` md · lg · false; items `href`, `icon` (24), `isCurrent`. Equal slots; slides away while the keyboard is open; pages pad with `pb-(--ui-bottom-nav-h)` |
| `CreateMenu` | The single Create entry point | `items` { id, label, description, icon, href \| onAction }, `appearance` header (popover) · bottom-nav (slot + action sheet), `onAction(id)` runs after close with focus back on Create |
| `SwatchRail` | One row of colours or fabrics | `items` { id, name, color \| src + tint, meta }, `label`, `selectedKey`, `size` sm 44 · md 56, `shape`, `showNames` + `nameLines` 1–3 (3 for fabric rails: fits every library fabric in en/ru/uz). Arrows select (live preview), typeahead; every option is named. `tint` = colour × the thumbnail's luminance, as the engine applies it |
| `Stepper` | Where you are in a staged flow | `steps`, `current`, `onStepChange`, `isStepReachable`; compact below a 28rem container |
| `ActionBar` | A stage's primary actions | sticky on phones above the keyboard and the BottomNav (`--ui-action-bar-offset`), a plain row from `stickyUntil` |
| `useVisualViewport`, `useKeyboardOpen` | Keyboard-aware layouts | |

Rules:
- Drag only by a sheet's handle or header. Bodies scroll with `overscroll-behavior: contain`. A 3D canvas needs
  `touch-action: none` of its own.
- Touch screens (`pointer: coarse`) get 44 px md controls and list rows on both densities; checkbox, radio and switch
  rows are 44 px tall. Use `size="md"` for icon buttons people tap; xs is for fine pointers.
- Text inputs are at least 16 px on touch, so iOS doesn't zoom on focus. Raw `<input>`s outside `@/ui` should add
  the `ui-input` class.
- Tooltips don't exist on touch: controls on a phone carry visible labels.
- Horizontal tab lists scroll instead of overflowing; a toast sits above the BottomNav and spans the phone's width.

## Garment design (FDS, D-023)

| Component | Use | Key props |
|---|---|---|
| `OptionTiles` | One choice among drawn alternatives (necklines, cuffs, pockets, panels on/off) | `label`, `items` { id, label, thumbnail (SVG flat), isDisabled, disabledReason }, `selectedKey`/`onSelectionChange`, `layout` auto (rail < 640 px, grid above) · grid · rail, `size` sm 88 · md 112. Radio semantics: arrows move and select, disabled options are skipped and show their reason under the tile (also the radio's aria-describedby) |
| `MeasureSlider` | One measurement in cm with named stops | `label`, `minValue`/`maxValue`/`step`, `value`/`onChange`, `onChangeEnd` (release, keyboard step or stop press: push undo there), `stops` { value, label } (ticks + tappable names; chips when they'd collide), `formatOptions` (default cm, short), `isDisabled` + `disabledReason`. On a stop the thumb reads "Hip · 68 cm". 44 px thumb and stops on touch |
| `ViewSwitch` | Front · Back · 3D over a canvas | `aria-label`, `items` { id, label, icon, isDisabled }, `selectedKey`/`onSelectionChange`, `appearance` floating (glass) · inline. 44 px tall on touch |

## Design-system alignment (docs/design-system.md v1)

Radii are sm for controls and pill for segmented toggles. Control boundaries are line-strong (workspace fields: a
bottom rule). The workspace never loops or animates layout: Disclosure opens instantly, Skeleton is static, and
progress uses transforms. Statuses carry icon + word, and AI always shows the `ai` glyph. Icons rest at ink-3; an
active tool is `selection`.

## Tests

`npx vitest run src/ui` covers scrub maths, the shortcut notation and the sheet geometry (snaps, fling, rubber band,
keyboard and safe-area insets). Interaction behaviour (scrubbing, Esc cancel,
overlay surfaces, pending alert, toasts, focus rings; at 390 px with touch: sheet drag, snap, modal switch, focus trap,
scrim, dismissal, rails, nav, Create sheet) was verified in Chrome on `/internal/design` (the "Phones" section). QA's axe and
keyboard gate runs on that page (`designKit` flag).
