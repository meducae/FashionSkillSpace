# ATELIER 3D — Design system v1 · "Paper, Ink & Studio"

Owner: `atelier-identity`. Source of truth for values: `src/styles/tokens.css`, `src/styles/globals.css`,
`src/styles/fonts.ts`, `src/icons`. Research behind every choice: `docs/research/typography-icons.md`,
`docs/research/design-references.md`, specimens in `docs/research/design-specimens/`.

---

## 1. Direction

**Observe fashion on paper, make it in the studio.** ATELIER 3D has two materials:

- **Paper & ink** is the public, editorial world (landing, discover, Folio, house, studio). It works like a fashion
  editorial: a condensed Didone masthead, credits set like a magazine masthead, generous photography, hairline rules.
- **The studio** is the atelier workspace. It is a neutral dark room built for colour-accurate work on a garment:
  dense, quiet and precise, where the garment is the only colourful thing in the room.
- **The cutting table** supplies the functional marks: notches, grain lines, chalk lines and measurements in mono.
  They are used only where they mean something (pattern view, version markers, AI proposals, measurements),
  never as decoration.

Moving from paper into the studio is the brand's signature transition (brief §09): *from observing fashion to making it*.

Three directions were explored as specimens (`design-specimens/dir-*.jpg`), and this one synthesises them:

| Direction | Kept | Rejected because |
|---|---|---|
| Masthead (paper & ink, condensed Didone) | Type system, masthead credits, paper surfaces | Pure magazine pastiche when used everywhere |
| Cutting table (kraft, dot paper, wide grotesk, tape yellow) | Notches, grain line, chalk lines, mono measurements | Kraft dulls photography; the wide display reads as tech or streetwear; yellow selection clashes with fabrics |
| Darkroom (all-black, couture serif) | The neutral studio for the workspace; spotlit 3D moments | An all-dark public site is the "black screen with white text" the brief forbids |

## 2. Principles

1. **The garment is the colour.** The UI chrome is paper, ink or neutral grey. Colour belongs to garments,
   fabrics, photography and a few semantic signals.
2. **Credits are the ornament.** Our richest typography is attribution: who designed, who sewed, who signed off.
   It is set like an editorial masthead, because contribution is the product.
3. **Evidence, not activity.** Never visualise counts of activity. Show verified items, who verified them, and the
   brief and criteria behind them.
4. **One accent, used rarely.** Madder red marks the Line, the current item and a handful of editorial moments.
   If a screen has more than about three madder marks, remove some.
5. **Craft marks carry meaning.** A notch, a grain line or a chalk line appears only where it encodes something
   (alignment, direction, proposal). This is never decoration.
6. **Dense where people work, generous where people look.** Workspace text is 12–13 px, rows are 26 px and
   panels are hairline-separated. Editorial pages breathe, but never into empty marketing space.
7. **Motion explains.** Every animation communicates state, space or hierarchy (brief §09). The studio moves fast
   and quietly; the editorial moves slowly and rarely.

## 3. Surfaces

| Surface | Selector | Use | Character |
|---|---|---|---|
| Editorial (paper) | `:root` (default), `[data-surface="editorial"]` | Public, discover, briefs, houses, Folio, studio home, auth, project page, review page | Warm paper `#f3f1ec`, ink `#141312`, hairlines |
| Atelier (studio) | `[data-surface="atelier"]` | The 3D workspace, full-screen viewers, the compare stage | True neutral greys (`#111`, `#181818`, `#222`) with no tint, so fabric colour is judged correctly |
| Paper island | `[data-surface="editorial"]` inside the atelier | Lookbook or brief preview inside the workspace | Light values re-declared |

Set `data-surface` on the element that also sets `bg-bg text-ink`. `color-scheme` follows the surface, so native
scrollbars and form controls match. The sign-off review page uses paper, but places its compare stage on an
`atelier` island: reviewers judge colour on neutral grey.

## 4. Typography

| Role | Utility | Face | Notes |
|---|---|---|---|
| Display / editorial | `font-display` | **Noto Serif Display** (variable: wght 200–700, wdth 62.5–100, italic) | High-contrast Didone. Mastheads use the condensed widths `font-stretch-extra-condensed` (62.5 %) or `font-stretch-condensed` (75 %) at weight 300. Headlines use normal width, weight 300–400. |
| Text / UI | `font-text` | **Onest** (variable 100–900) | Every UI string and all reading text. There is no italic; never fake one. Use `tabular-nums` for numbers in tables. |
| Data | `font-mono` | **Atelier Mono** (IBM Plex Mono subset: 300/400/500 + italic) | Version ids (`V07`), hashes, measurements (`24.0 cm`), timestamps, shortcuts, credits labels, issue lines |

All three cover English, Uzbek Latin (ʻ U+02BB, ʼ U+02BC), Russian and Uzbek Cyrillic (Ўў Ққ Ғғ Ҳҳ).
Uzbek copy must use ʻ/ʼ, not ' or ‘ (architecture §8).

### Scale (tokens in `globals.css`; each is also a CSS variable)

| Utility | Size / line | Use |
|---|---|---|
| `text-display-2xl` | 72→240 px / 0.86 | Landing masthead only (one per page) |
| `text-display-xl` | 60→144 px / 0.92 | Folio name, house name, landing chapters |
| `text-display-lg` | 48→88 px / 0.98 | Page titles on editorial pages |
| `text-display-md` | 36→56 px / 1.04 | Section titles |
| `text-display-sm` | 28→36 px / 1.1 | Sub-sections, brief titles in lists |
| `text-display-xs` | 24 px / 1.15 | Card titles on editorial pages; dialog titles |
| `text-body-lg` | 19/30 | Lede paragraphs |
| `text-body-md` | 16/26 | Reading text (max `--a-measure` = 68ch) |
| `text-body-sm` | 14/22 | Secondary reading text, captions |
| `text-ui-lg` | 14/20 | Editorial-density controls, panel titles |
| `text-ui-md` | 13/18 | Workspace inputs, menus, emphasised rows |
| `text-ui-sm` | 12/16 | **Default workspace text** |
| `text-ui-xs` | 11/14 | Metadata only (never body text) |
| `text-label` | 11/16, +0.08em, 500 | Tracked labels; add `uppercase` for section labels |

Rules:
- Display sizes (`text-display-*`) are `font-display` only. Text and UI sizes are `font-text` or `font-mono`.
- **Italic is meaning, not decoration.** The display italic marks a name, a quoted brand or *the Line*. A big serif
  headline with one italic word is the most common fashion-website cliché (Awwwards fashion category,
  inspected 2026-12-13); use it at most once per page.
- Tracking: display sizes carry negative tracking in the token. Caps labels use `tracking-caps`. Never track
  lowercase text.
- Numbers that change (values, counts, prices) use `tabular-nums`. Identifiers use `font-mono`.
- Identifiers: versions are `V6` (capital V, no zero padding); hashes show the first 7 characters (`3f2a9c1`);
  colours are uppercase hex (`#7A2E2A`). All are set in `font-mono`.

## 5. Colour

### Roles (values per surface in `tokens.css`)

| Token | Paper | Studio | Use |
|---|---|---|---|
| `bg` / `surface` / `surface-2` | `#f3f1ec` / `#fbfaf7` / `#e8e5de` | `#111111` / `#181818` / `#222222` | Page, raised plane, pressed or secondary plane |
| `ink` / `ink-2` / `ink-3` | `#141312` / `#45423d` / `#64615b` | `#ecebe8` / `#b5b4b0` / `#94938f` | Primary, secondary and tertiary text (all ≥ 4.5:1 on every plane) |
| `line` | `#d9d5cc` | `#2a2a2a` | Quiet hairline rules. **Never** the only boundary of a control. |
| `line-strong` | `#827d74` | `#6e6e6b` | Control boundaries: inputs, checkboxes, switch tracks (≥ 3:1) |
| `accent` (madder) | `#8e2c1a` | `#e07a5f` | The Line, the current item, editorial moments. **Scarce.** Never a status, never a large fill. |
| `focus` = `selection` (chalk blue) | `#2546c9` | `#7d95ff` | Focus ring, selected item, selected part in 3D |
| `success` / `warning` / `danger` / `info` | `#2a6a3b` / `#835800` / `#b0213f` / `#28598c` | `#6cc48b` / `#e2b552` / `#ff7d8e` / `#86b6ec` | Approved / changes requested / destructive or error / neutral info |
| `ai` (verdigris) | `#256a62` | `#76c6b9` | Marks AI-attributed content. Always paired with the text "AI" and the `ai` icon. |
| `presence-1…6` | darker set | lighter set | Collaborator rings and dots (≥ 3:1 everywhere). Always paired with a name or initials. |
| `viewport` | `#e3e0d9` | `#2a2a2a` | Neutral stage behind 3D (`bg-viewport`) |
| `scrim` | ink 42 % | black 56 % | Overlay dimming behind modals (`bg-scrim`) |

Why these hues:
- **Madder** is the natural red dye of Central Asian ikat (the host country's textile heritage). It is a deep,
  brownish red, deliberately distinct from the crimson `danger`.
- **Chalk blue** is the tailor's chalk and the professional-tool convention for selection.
- **Verdigris** is a quiet, non-purple machine colour that is neither "magic" nor a status.

### Rules
- Contrast is verified with `npx tsx scripts/qa-contrast.ts` (0 findings at v1). Any new value must keep it at 0.
- Colour is never the only signal. Status carries an icon and a word; presence carries a name; AI carries "AI".
- No gradients on UI chrome, no glassmorphism, no purple, no glow.
- Shadows are only `shadow-overlay`, and only on popovers, menus and dialogs.
- Radii: `rounded-none` (editorial images, panels, rules), `rounded-xs` 2 px (chips, swatches),
  `rounded-sm` 4 px (inputs, buttons, menus), `rounded-pill` (avatars, presence dots, segmented toggles only).
  Never round an editorial photograph.
- Fabric swatches show real colour with a 1 px inner ring (`line` at low alpha) so pale fabrics stay visible.

## 6. Layout

**Editorial grid.** 12 columns, `--a-grid-gap` gutters (16→32 px), and `--a-page-margin` side margins
(16 px at 390 px, 40 px from 1440 px). Compositions are asymmetric, e.g. 5/7, 4/3/5 or 7/5. Avoid centred hero
blocks and equal three-card rows (bento) — pick the one thing that matters on each band. Mark section starts
with a full-width 1 px `ink` rule over a mono issue line (`Nº 01 — …`), as in the masthead specimen. Photography
runs full-bleed or edge-aligned and is never boxed in cards. Captions are set in mono under the image with source
and licence. Mobile: one column, but keep the hierarchy (masthead → lede → image → credits).

**Workspace frame** (`dir-masthead.jpg`, middle board):
- top bar 40 px (`--a-toolbar-h`)
- tool rail 44 px
- left panel (Parts / Look / Library), resizable 220–360 px
- viewport: always the largest area
- right inspector, resizable 260–380 px
- bottom version filmstrip, collapsible, about 132 px

Panel headers are 32 px (`--a-panel-header-h`). Panels are separated by hairlines, never by cards or gaps.
Nothing marketing-like appears in the workspace.

**Density.** Workspace rows are 26 px, controls 24–28 px, with 8–12 px panel padding. Editorial controls are
40–48 px tall. Touch targets on mobile editorial pages are ≥ 44 px.

## 7. Motion

| Context | Durations | Easing | What moves |
|---|---|---|---|
| Workspace | 120–180 ms (`--a-dur-1/2`), 280 ms (`--a-dur-3`) for panels | `ease-atelier-out` | Selection outline, material application (≤ 180 ms crossfade on the swatch, instant in 3D), panel open/close, toast in, version switch (crossfade of preview, no slide), compare wipe (follows the pointer, no easing) |
| Product pages | 180–480 ms | `ease-atelier-out` | Disclosure, tabs indicator, image reveal on load |
| Landing / editorial | 480–1200 ms (`--a-dur-4/5/6`) | `ease-atelier-editorial` | Scroll-linked reveals, the signature sequence (GSAP, landing only) |

- Nothing loops in the workspace. Loading states show real progress (architecture §6). A spinner is only for
  truly unknown durations.
- `prefers-reduced-motion`: transitions collapse to opacity changes or none (globals.css enforces durations
  ≈ 0). The landing sequence shows its final frame and a static caption.
- Never animate layout properties in the workspace; animate transform and opacity only, and keep the viewport
  at 60 fps.

## 8. Iconography

`import { Icon } from "@/icons"` → `<Icon name="adopt" size={16} />`

- Set: **Phosphor 2.1.1 (MIT)** as local path data, plus five ATELIER glyphs on the same grid:
  `dress-form`, `fabric` (pinked swatch), `pattern` (bodice block with notch and grain line), `orbit` and
  `ai` (the letters A I — never a sparkle).
- Optical weight: regular at 12–20 px and light at 24 px and up, giving a rendered stroke of about 1–1.25 px
  everywhere.
- Sizes: 16 in the workspace, 20 in editorial controls, 24 in editorial feature lists. No icon above 32 px.
- Names are semantic (`request-changes`, `adopt`, `fit-note`). The full list is `iconNames`.
- An icon next to visible text is decorative (default `aria-hidden`). An icon-only button needs a `label` on
  the button (`IconButton` from `src/ui`) and a tooltip showing the shortcut.
- States come from the parent's colour: `ink-3` at rest, `ink` on hover, `selection` when active. Never use a
  coloured icon background tile, and no emoji anywhere.

## 9. Imagery

- Fashion content is the visual: garments, fabrics, ateliers, pattern pieces, and our own 3D renders.
  No stock smiles, no abstract AI blobs.
- Sources: CC0 museum open access (The Met Open Access is verified CC0, e.g. 19th-century silk ikat
  robes on dress forms), Unsplash/Pexels under their licences, and beauty renders of our library garments.
  Every image is recorded in `public/images/CREDITS.md` and captioned in mono where shown editorially.
- Treatment: no rounded corners, no drop shadows, no duotone filters on garments (colour accuracy).
  Halftone/dither is allowed only inside the landing signature sequence.
- Seed or demo content shows the "Demo data" label (`common.demoData`) wherever it appears.

## 10. Do / Don't

| Do | Don't |
|---|---|
| Hairline rules and alignment to structure the page | Cards with shadows, bento grids, stacked rounded boxes |
| One madder mark that means "the Line" or "current" | Madder buttons, madder backgrounds, madder status |
| Credits in a masthead: role · person · version | Activity counters, streaks, "views", like counts |
| Mono for ids, measurements, hashes, timestamps | Mono for paragraphs |
| "AI" label + verdigris marker + "Visual review — not a fit validation" | Sparkles, purple, gradients, "magic" |
| Condensed light Didone for one masthead per page | Display type in the workspace; serif at 12 px |
| Real garment photography or renders, captioned with source | Stock people, illustrations of "fashion", placeholder grey boxes |
| Neutral grey around the 3D viewport | Tinted or gradient viewport backgrounds |
| Keyboard focus ring in chalk blue on every control | Removing outlines; hover-only affordances |
| Fast, quiet workspace motion; slow, rare editorial motion | Continuous animation, parallax in the workspace, bouncy springs |

## 11. 3D stage and colour accuracy (direction for codex-engine)

The viewport is where people judge colour and fabric, so the stage must not lie about colour.

- **Tone mapping:** `NeutralToneMapping` (Khronos PBR Neutral, `three` r187 constant). It is designed so base
  colours under neutral light come out close to their sRGB value. Not ACES Filmic, which shifts hue and
  saturation, and not AgX, which desaturates highlights. Output colour space is sRGB. Base colours are entered as
  sRGB hex and converted by three's colour management.
- **Default light:** a neutral, untinted studio (RoomEnvironment or a neutral CC0 studio HDRI), exposure 1.0.
  Coloured or sunset environments are presentation choices the photographer makes explicitly, never the default.
- **Default stage:** `--a-viewport` (#2a2a2a in the atelier, #e3e0d9 for paper previews) with a soft contact shadow.
  No gradients, no vignette, no bloom in the workspace. `DEFAULT_PRESENTATION.background` is `#2a2a2a`, stored
  lowercase because that is the canonical form for hashing; it is displayed uppercase. On paper pages (Folio,
  Discover, house) show garments with `<AtelierViewer background="#e3e0d9" />`. This is a display-only override
  and never changes the design state.
- **Selection:** a 2 px screen-space outline in chalk blue (`--a-selection`, #7d95ff on the atelier). Never use
  a fabric-like colour for it.
- **Pins:** a circle in the author's presence colour, with its number in Atelier Mono and a 1 px `bg` ring so it
  reads on any fabric.
- **Compare:** the same camera, light and exposure on both sides. A 1 px ink split line with a grip. V-labels in
  mono on `surface/80`.
- **Acceptance check:** render a flat swatch plane with base colour #7A2E2A (madder shell) at roughness 0.62
  under the default environment. The sampled lit-face colour should stay within ΔE00 ≈ 5 of the swatch.
  Treat larger drift as a bug.

## 12. Brand marks

- **Wordmark:** "ATELIER" in condensed Noto Serif Display, with "3D" in Atelier Mono as a top-aligned edition
  mark (fashion × technology). Use `<Wordmark height />` from `@/icons/wordmark`; it picks the large master
  at ≥ 32 px and the small one below. Static SVGs are in `public/brand/`. Usage rules: `public/brand/README.md`.
- **App icon:** "A" + "3D" in paper on ink. The 16 px tab icon is a heavier bare "A".
- The landing masthead *is* the wordmark (large master). Do not re-type the brand name in display type.

## 13. Changelog
- v1 (2026-12-13): direction, fonts, tokens, type scale, icons (identity, M1).
- v1.1 (2026-12-13): wordmark and app icons; Atelier Mono gains ⌘⇧⌥⌃⏎⌫⎋⇥ (from Fira Code, OFL); imagery
  (The Met CC0) with manifest and credits; identifier formatting rule (V6, 7-character hashes, uppercase hex).
