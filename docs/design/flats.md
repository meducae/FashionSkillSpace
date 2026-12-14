# Technical flats: the ATELIER look

Owner: atelier-identity · 13 Dec 2026 · FDS brief §07/§17 · D-023. For atelier-garment (`drawFlat`), atelier-uiws (the
anatomy editor) and atelier-components (`OptionTiles`). The tokens ship in `src/styles/tokens.css` (§ technical flats),
with colour utilities in `globals.css` (`fill-flat-toile`, `stroke-flat-line`, …). Specimen:
`.sessions/shots/atelier-identity/v3/flat-specimen-{1x,2x}.png`.

## 1. Principle

A flat is a **technical drawing, not a render**: calico toile, graphite ink, flat fills, no shading. The 3D view
carries light and drape. The flat sits on the **same stage as the 3D** (`bg-viewport` plus the §11 radial lift), so
Front · Back · 3D switch without a jump. Inside a Mist band, the stage is the Mist viewport.

- **Coordinates are in cm** (1 user unit = 1 cm). Fabric tiles then use `tileSizeCm` as is, and measure overlays print
  real centimetres.
- **Every stroke uses `vector-effect: non-scaling-stroke`**, so line weights are screen px at any zoom.

## 2. Strokes

| Kind | Token | 1× screens | 2× screens | Mini tile | Notes |
|---|---|---|---|---|---|
| Silhouette | `--a-flat-w-outline` | 1.5 | 1.5 | 1.25 (`-outline-mini`) | round joins |
| Seam (region boundary, construction) | `--a-flat-w-seam` | 1 | 0.75 | 0.75 (`-seam-mini`) | a shared boundary is drawn once |
| Stitch (topstitch) | `--a-flat-w-stitch` + `--a-flat-dash-stitch` | 1, dash 3 2.5 | 0.75, dash 2.5 2 | omit | butt caps, 0.3 cm inside the seam |
| Fold | `--a-flat-w-fold` at `--a-flat-fold-opacity` | 1 at 40 % | 0.75 at 50 % | omit | open paths, round caps |
| Button | rim `--a-flat-w-detail`, fill `--a-flat-hardware` | 1 | 0.75 | filled dot, no rim | radius from geometry; no holes below 2× zoom |
| Zip | rails `--a-flat-w-detail`; teeth = a 3 px stroke, dash 1 1 | 1 | 0.75 | one 1 px line | |
| Selected | core `--a-flat-w-selected` over frame `--a-flat-w-frame` (`--a-flat-line`) over halo `--a-flat-w-halo` | 2 / 4 / 6 | 2 / 4 / 6 | tile ring instead | the frame keeps it ≥ 3:1 on any fill |
| Focus (keyboard) | `--a-flat-w-focus` in `--a-focus` | 3 | 3 | tile ring instead | drawn under the selected outline |

- 1× screens keep secondary lines at 1 px, because sub-pixel lines smear to grey. 2× screens get true hairlines
  (media query in tokens.css).
- With non-scaling strokes, Chromium and WebKit keep dashes in screen px; Firefox scales them, so divide the dash
  array by the CTM scale there.
- **Draw order:** ground → fills → folds → seams → stitches → hardware → region boundaries and silhouette → hover →
  selected halo, frame and core → focus.

## 3. Fills

- **Toile:** `--a-flat-toile` #E2DACA (unbleached calico) for every region without a fabric. Lining and inside views use
  `--a-flat-toile-shade`, hardware uses `--a-flat-hardware`.
- **Insides** (drawFlat's `insides`: the inside back neck, the inside of a V, lining glimpses) are painted after the
  regions: toile-shade on toile, or the region's fabric under a 12 % ink veil. They have seam-weight strokes in the
  region's ink, so a neck opening reads as depth, not as a cut-out showing the stage.
- **Fabric:** an SVG `<pattern patternUnits="userSpaceOnUse">` of the material's `maps.baseColor`, sized
  `tileSizeCm` × `tileSizeCm`.
  - Tintable fabric: multiply by the part colour, using an overlay path in that colour with `mix-blend-mode: multiply`,
    clipped to the region.
  - Non-tintable (ikat, prints): the map as is.
  - A colour with no fabric: the flat colour.
- **Grain:** the pattern's v axis follows the garment's length, like the 3D UVs. Sleeves rotate the pattern with the
  sleeve axis (a per-region transform from `drawFlat`).
- **Never** use a lit thumbnail as a fill. Only the albedo map, and nothing baked in: no shading, AO or folds.
- **Mini flats:** a flat average colour (`defaults.color`, or an ikat's dominant colour). No patterns under 120 px.

## 4. Line ink follows the cloth

Each region picks its ink by the **relative luminance of its fill**: below 0.18, `--a-flat-line-inverse` (#E9E4DA);
otherwise `--a-flat-line` (#24272B). Pattern fills test their average colour. The choice applies to the region's
boundary and to the seams, stitches and folds inside it; button rims follow the region they sit on. A navy body gets
calico lines and stays separate from the dark stage without halos (specimen B). The 0.18 threshold is where black and
white ink have equal contrast.

## 5. Region states (one token set per surface: glacier #8AB4FF on obsidian/carbon, cobalt #2B55D6 on Mist)

- **Rest:** fills and lines as above.
- **Hover** (fine pointers only): the boundary at seam + 0.5 px in `--a-flat-hover` (selection at 60 %), a pointer
  cursor, and the region's name in a glass chip near the pointer after 300 ms. The chip floats over the stage, which
  is the one place glass is allowed.
- **Selected:** three strokes on the region's boundary. A halo `--a-flat-halo` (selection at 28 %, 6 px), then a 4 px
  graphite frame (`--a-flat-line`), then a 2 px `--a-flat-selected` core. Glacier alone is 1.5:1 on toile. With the frame
  it is 10.8:1 against toile, and the glacier core 6.8:1 on navy and 7.7:1 on the stage (WCAG 1.4.11 asks 3:1), so a
  selected pocket on a toile body reads as clearly as a selected navy body. Specimen: `flat-selection-2x.png`, V2.
  **Fills are never tinted**: the fabric colour must stay true while the designer chooses it.
- **Focus:** regions use a roving tabindex in `GARMENT_REGIONS` order; a 3 px `--a-focus` ring sits under the outline.
- **Disabled** (not editable in this mode): 50 % opacity, no hover.
- **Touch:** a tap selects. There's no hover state.
- **Motion:** stroke colour and width 120 ms `ease-atelier-out`, halo in 160 ms, Front↔Back cross-fade 200 ms.
  - Spec edits redraw; never tween between paths with different topology.
  - Reduced motion: no transitions.

## 6. Mini flats in option tiles

- **Crop to the options' region, one crop per group.** The viewBox is the union of every option's region box in that
  OptionTiles group, plus 35 % on each side, fitted to the tile and centred. Every tile in the row then has the same
  scale and framing, so a difference reads as a difference in the garment, not in the zoom. A collar row shows the
  neck and shoulders. Whole-garment collar tiles are unreadable at 88 px (specimen, row D), and per-tile crops zoom
  each option differently (notched lapel vs crew).
  For mirrored pairs (cuffs, sleeve stripes, a pair of hip pockets), build the crop from one side only, the viewer's
  left piece. The union of both sides spans the whole garment, and the cuffs vanish.
- **Context:** `--a-flat-ghost` lines, unfilled, at seam-mini weight.
- **One convention per group.** If any option in the group changes the body's own outline instead of a separate region
  (crew, V-neck, collarless; hems), draw the body solid in every tile of that group, with collar, hood or lapels solid on
  top. Otherwise, ghost the context in every tile. A row must not mix heavy solid-body tiles with light ghosted ones.
- **The option's region:** solid, in toile (or the current fabric's average colour) with a 1.25 px graphite outline.
  The eye goes straight to what the option changes.
- **Tile:** a `surface-2` ground with `rounded-media` corners. The label sits below in `text-ui-sm`, 2 lines, no
  hyphenation.
  - Selected: a 2 px `--a-selection` ring at 2 px offset, like SwatchRail.
  - Disabled: 40 % opacity, with the reason shown in full. Never clamp a reason: it is the only explanation for a
    disabled choice.
- **Garment-type tiles** (T-shirt, shirt, hoodie…): the whole front silhouette in toile.

## 7. Canvas composition

- **1440:**
  - The canvas is about 60 % of the width. The flat is about 72 % of the canvas height, with margins of at least 12 %.
  - ViewSwitch (Front · Back · 3D) floats at the top centre, 16 px down, as glass.
  - Undo, redo and fit sit in a floating toolbar at the bottom centre.
  - The selected region's options sit in the side panel.
- **390:**
  - The canvas is sticky at the top, about 46svh, and the flat fills about 82 % of it. ViewSwitch floats at the top
    centre.
  - Below: an OptionTiles rail showing about 2.5 tiles, then MeasureSliders. The ActionBar sits at the bottom.
- **No labels on the flat at rest.** Names appear on hover and selection only, with no callout lines everywhere.

## 8. Measure overlay

While a MeasureSlider moves, a dimension line appears in `--a-flat-selected`: 1 px, with 5 px end ticks, 1.5 cm outside
the silhouette. Its value shows in a `surface-2` pill in `font-mono text-ui-xs` ("72 cm"). The line fades 600 ms after
release.

## 9. Don't

- No shading, gradients, drop shadows, bevels or hand-drawn wobble.
- No pure black lines, and no hairlines under 1 px on 1× screens.
- No tinted fills for state, and no glow beyond the halo.
- No labels everywhere, and no mono caps.
- No lit photos or thumbnails as fills.

## 10. Review checklist (garment M1)

- Regions are closed paths named exactly as `regionsFor(spec)`.
- A silhouette is provided, or the union of the regions is clean. Shared boundaries are drawn once.
- Detail strokes are typed (seam, stitch, fold, button, zip).
- Units are cm. Front and back are both drawn and mirror-symmetric.
- Mini crops are readable at 88 px.
- Dark fills switch their ink.
