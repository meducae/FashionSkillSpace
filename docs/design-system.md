# ATELIER 3D — Design system v2 · "Cold Atelier"

Owner: `atelier-identity`. Supersedes v1 "Paper, Ink & Studio" (D-018; v1 text kept in git history).
Source of truth for values: `src/styles/{tokens.css, globals.css, fonts.ts}`, `src/icons`, `public/brand`,
`public/images`. Specimens: `docs/research/design-specimens/v2-*.jpg`. Brief:
`docs/brief/ATELIER-3D-redesign-brief.md`. References: `docs/brief/references/`.

---

## 1. Direction

**High Fashion Editorial × Soft Premium UI × Immersive 3D Studio.** Two directions were rendered (`v2-direction-A.jpg`
"Obsidian Campaign", `v2-direction-B.jpg` "Steel & Mist").

**A is the system.** From B we borrow:
- type/subject layering with cut-outs
- a mist band for rhythm
- steel atmosphere in the transition into the studio

| From the references | Becomes in ATELIER |
|---|---|
| FRISKEY: full-bleed photography, motion trails, grain, cold blue × warm skin | Campaign pages built on graded photography (one grade, §7); motion blur and displacement live in landing motion, not baked into files |
| FRZN: cold desaturated world, one garment hero, consistent presentation | The carbon studio and the cool 3D stage; discovery presents every piece the same way |
| UNBORDERED: oversized heavy grotesk layered with the subject, asymmetry, negative space | `font-display` (Pliant) at 800–900, set uppercase and huge, with the subject cut out in front of the letters |
| **Our twist** | Every control is soft and tactile (§5). The 3D garment is the hero of the product. One warm signal only. |

**Rules of thumb.** Bold with art direction, soft with controls, ruthless with text. Photography and garments carry
the colour. The chrome is obsidian, carbon, steel and mist.

## 2. Surfaces

| Surface | Selector | Use |
|---|---|---|
| **Obsidian** (default) | `:root` | Campaign pages, discovery, Folio, house, auth, studio home, project and review pages |
| **Carbon** | `[data-surface="atelier"]` | The 3D studio and any compare stage. Near-neutral greys, so fabric is judged correctly. |
| **Mist** | `[data-surface="editorial"]` | One or two light, cool bands per page for rhythm (evidence, stats, long reading). Never the whole site. |

Separate planes with **tonal steps** (bg → surface → surface-2) instead of outlines. `line` is a quiet tonal rule.
`line-strong` is only for a control that needs a boundary (≥ 3:1).

## 3. Typography

| Role | Utility | Face | Use |
|---|---|---|---|
| Display | `font-display` | **Pliant** (OFL 2026, Non Foundry; variable wght 100–900, wdth 100–125, italic) | Campaign headlines at 800–900, uppercase, `font-stretch` 112–122 %; page and section titles at 600–700; big numerals |
| Text | `font-text` | **Onest** (variable 100–900) | Every product string and all reading text. `tabular-nums` for numbers. |
| Technical | `font-mono` | **Atelier Mono** (IBM Plex Mono subset + ⌘⇧⌥⌃⏎⌫⎋⇥ from Fira Code) | Only for version ids (`V7`), hex, hashes, measurements and shortcuts. **Never decorative microcopy.** |

- Coverage: English, Russian (native Cyrillic, incl. Uzbek Cyrillic) and Uzbek Latin ʻ ʼ, all designed glyphs.
- Rejected for coverage: Satoshi, General Sans, Switzer, Clash (no Cyrillic and no ʻʼ), TikTok Sans and Manrope
  (no ʻʼ). See `docs/research/typography-icons.md`.

Scale: `text-display-2xl…xs`, `text-body-*`, `text-ui-*`, `text-label`, unchanged names. Display tracking is
tightened for heavy sans.
Phones (< 40rem) get one step more for reading text: `ui-md` 14, `ui-lg` 15, `body-sm` 15 (D-identity-7). `ui-sm`,
`ui-xs`, `label` and display stay.

Composition:
- **The campaign headline** is "MAKE IT. PROVE IT." / «Создай. Докажи.» / «Yarat. Isbotla.»: two beats, 800–900,
  stretch 118 %, line-height 0.84, `text-display-2xl`. Store sentence case; uppercase is CSS.
- **Layering rule.** When a headline carries meaning, every letter must stay readable. The type goes *in front of*
  the subject where they cross (FRISKEY order), with a faint shadow. The subject may pass in front of type (UNBORDERED
  order) only where nothing meaningful is hidden: a brand wordmark at huge scale, or a decorative repeat. The figure
  and type still interlock through the light pool and overlap. Decided 13 Dec with uipub and product (v2d).
- Cyrillic must look as strong as Latin. Always check the RU version: it is longer, so let the line wrap into a
  third beat rather than shrinking the type.
- No uppercase mono "system labels", no `Nº 01`, no roman numerals as decoration (redesign rule 1).
- Product type is soft: Onest 400–500. Labels are sentence case, `text-ui-sm` / `text-ui-md`. No letter-spaced caps
  in product UI.
- Identifiers: `V7` (no padding), 7-character hashes, uppercase hex, in mono.

## 4. Colour

| Token | Obsidian | Carbon | Mist | Role |
|---|---|---|---|---|
| bg / surface / surface-2 | #0B0C0E / #141619 / #1D2024 | #101215 / #171A1E / #20242A | #E7EAEE / #F5F6F8 / #D8DDE3 | Planes |
| ink / ink-2 / ink-3 | #ECEEF0 / #B4BAC2 / #8A929C | (same) / #8F97A1 | #0B0C0E / #3A4048 / #58606A | Text (≥ 4.5:1 on all planes) |
| surface-inverse / ink-inverse | #F2EFE9 / #0B0C0E | same | #0B0C0E / #ECEEF0 | **Primary action** (warm off-white pill) |
| accent (**ember**) | #FF6B35 | #FF6B35 | #A63A0C | **The one warm signal**: the Line, live/current state, one moment per screen |
| focus = selection (**glacier**) | #8AB4FF | #8AB4FF | #2B55D6 | Focus ring, selected item, selected part in 3D |
| success / warning / danger / info | #6FCF97 / #F0C05A / #FF6B81 / #8FBCEA | same | #1F6B40 / #7A5500 / #B01F45 / #255A8C | Status, always with icon and word |
| ai (verdigris) | #78CDBF | same | #1F6A60 | AI-attributed content, always with the "AI" mark |
| steel / steel-2 | #3A4856 / #6E8295 | — | — | Atmosphere behind garments and campaign bands. **Not for text.** |
| viewport | #1E2227 | #1E2227 | #D3D9E0 | 3D stage |
| glass / glass-line | rgb(20 22 25/.68) / white 8 % | rgb(23 26 30/.70) | rgb(245 246 248/.72) | Floating controls only (§5) |

Contrast is verified: `npx tsx scripts/qa-contrast.ts` reports 0 findings, and mist was checked separately.
- No purple, no neon gradients, no glow.
- Gradients appear only as photographic atmosphere (steel → obsidian), never on controls.

## 5. Soft UI — radius, depth, glass

**Radius system** (CSS variables + `rounded-*` utilities). Density scales them; `src/ui/ui.css` owns that.

| Token | px | Use |
|---|---|---|
| `--radius-control` | 12 | Small contextual controls, chips, swatch buttons |
| `--radius-field` | 16 | Inputs, selects, number fields |
| `--radius-search` | pill | Search fields |
| `--radius-button` | 14 | Secondary buttons. **Primary is a pill** (`rounded-pill`). |
| `--radius-menu` | 18 | Dropdown menus |
| `--radius-popover` | 20 | Popovers, tooltips with content |
| `--radius-dialog` | 28 | Dialogs, sheets |
| `--radius-toolbar` | 22 | Floating and contextual toolbars |
| `--radius-composer` | 28 | The AI composer |
| `--radius-surface` | 24 | Floating panels, studio panels, large containers |
| `--radius-media` | 16 | Images *inside product UI* (version thumbnails, material tiles) |

Editorial photography stays **full-bleed or sharp** (`rounded-none`). Never nest rounded containers without a reason.
**Radius budget.**
- **Public, editorial and auth pages** (landing, discover, briefs, houses, Folio, sign-in and sign-up): at most four
  distinct radii (none, control, field, pill), plus menu, popover and dialog when they are open.
- **Product and studio surfaces** (studio, project, review): any radius from the token set (control, field, button,
  toolbar, surface, media, pill, plus overlays), but nothing else.
- **Everywhere:** no raw px or arbitrary `rounded-[…]` values. The radius follows the element's role, not taste.
- **Rulings (13 Dec, from the QA radius audit):**
  - Every call to action on public pages is a pill, including the header "Join".
  - Inline focus rings (text links, the "Demo" marker) use `rounded-control`.
  - Avatars, including initials avatars, are always circles (`rounded-pill`).
  - **Small marks under 28 px** (keyboard keycaps, 20 px render thumbnails) use `rounded-mark` (6 px). A 12–16 px
    radius on a 20 px element is clamped by the browser into a circle and reads as an avatar or dot. Circles stay
    reserved for avatars, presence and status dots.
  - `rounded-xs` and `rounded-sm` are legacy and must not appear on v2 surfaces.
  - The QA scan rule `ui/raw-radius` enforces "tokens only".

**Photography honesty:** campaign photographs are atmosphere. They never stand in for a project, piece, version or
person. A piece without a rendered preview shows its dominant-colour strip from its design state, or no image.

**Buttons:**
- **Primary:** one per view; a pill, `bg-surface-inverse text-ink-inverse`, weight 600.
- **Secondary:** a `surface-2` fill.
- **Tertiary:** text only.
- **Destructive:** danger text at rest; filled only in the confirm.
- **Contextual:** glass, on the stage.
- Press is `scale(.98)` with `ease-atelier-spring`. Hover is one tonal step. Focus is the glacier ring with a 2 px
  offset.

**Inputs:** a soft filled `surface-2` with no border, comfortable padding (12–14 px) and `rounded-field`. The focus
ring is glacier. Invalid fields get a danger ring plus an icon and message. Leading and trailing icons are in ink-3.

**Depth:**
- `shadow-float` for floating toolbars and popovers.
- `shadow-overlay` for dialogs.
- Anything else on the page: tonal steps, no shadow.

**Selective glass:** `bg-glass` + `border-glass-line` (1 px inner edge), blur 16–20 px + saturate(1.2).
- **Only** on controls that float over the 3D stage or over photography: the floating toolbar, the contextual
  toolbar, viewport overlays (badges, pins' labels), and the docked AI composer over the stage.
- Never on panels, cards, menus on solid surfaces, or dialogs.
- Solid `surface` under `prefers-reduced-transparency`.

## 6. Sample-data marker (D-019)

- **Form:** the single word `common.demoShort` ("Demo" / "Демо" / "Demo"), inline in the record's existing
  metadata line, at the same size as that line, in `text-ink-3`, sentence case.
- **No** border, fill, caps or badge.
- It is a button: on hover or focus it gets an underline in `line-strong`; on press it opens a popover with
  `common.demoExplain`. Its accessible name is `common.demoData`.
- Show it once per record. Detail pages show it once in the header meta line. Example: "TOLA · Tashkent · Demo".

## 7. Photography

- **Source:** licensed only (`public/images/CREDITS.md`, manifest `public/images/images.json` → `campaign`). The
  v2 set is 13 StockSnap CC0 photographs of people in outerwear, tailoring and motion. No AI-generated imagery.
  The Met CC0 ikat images remain as **textile detail** (discovery, house and brief context), never the campaign
  hero.
- **One grade, "Cold Atelier":** matte obsidian blacks, steel-blue shadows, cool-neutral highlights, 30 %
  desaturation with skin kept faintly warm, gentle S-curve. Every campaign image goes through the same script.
  Never grade a garment's own colours in product contexts (studio, versions); those must stay accurate.
- **Grain:** the `.a-grain` overlay utility (static, 7 % overlay; hidden under reduced transparency). It is not
  baked into files, which keeps them at 40–255 KB.
- **Cut-outs:** for type/subject layering, use a transparent PNG/WebP of the subject (rembg) placed *over* the
  headline, with the photo *under* it. Keep layering to one moment per page.
- **Known limitation:** sources are 960 px renditions upscaled 2×, which is fine full-bleed with grain at 1×–1.5×
  DPR. Replace the hero with founder-supplied photography or our own 3D garment renders when available.

## 8. Iconography

Phosphor 2.1.1 (MIT) + 5 ATELIER glyphs, unchanged API (`<Icon name size label />`). This was re-evaluated for
soft UI: Phosphor's round caps and joins already read soft, which a hard-cornered set would not.
- In the studio: 20 px icons in 36–44 px soft buttons (`rounded-control`). The active tool gets a glacier tint fill
  (`bg-selection/15 text-selection`).
- On the landing: icons are used sparingly. Typography and imagery lead.

## 9. Motion

| Context | Character | Tools |
|---|---|---|
| **Landing** | Expressive, cinematic, scroll-linked (never hijacked). It may use image displacement, directional motion blur, RGB separation, grain, dither reveal, type masking, parallax, and perspective galleries. | Motion (`useScroll`, `useTransform`), Paper Shaders (Apache-2.0: ImageDithering, HalftoneDots, LensDistortion), custom WebGL. **No GSAP** (D-015). |
| **Product pages** | 180–480 ms reveals and hover states. The image-to-detail shared-element transition. | Motion, `ease-atelier-out` |
| **Studio** | Restrained: selection, material application, panel open/close, camera interpolation, version switch, toolbar morph, AI suggestion preview. 120–280 ms; spring only on press/release (≤ 180 ms). Nothing loops; no decorative shaders. | Motion, three/R3F |

- Content is never hidden by default; only enhance below-the-fold elements.
- Reduced motion: final states only; the landing shows still frames.

## 10. Studio (carbon)

- **Layout:**
  - minimal top bar (wordmark, breadcrumb, save state, *Request review*, *Save version* pill)
  - a collapsible left asset rail and panel (Parts · Look · Library), as floating `rounded-surface` panels or
    flush
  - the stage: maximum area, `rounded-surface`, cool atmosphere
  - a floating glass toolbar at the bottom-centre of the stage
  - a soft inspector on the right with progressive disclosure: material tiles first, sliders next, advanced
    behind "More"
  - a compact version strip of garment thumbnails (`rounded-media`) with ember on the current version
- **Focus mode:** `F11`/button collapses all panels; the stage fills the window.
- **Inspector:** material tiles (`rounded-media`, swatch ring), segmented finishes (`rounded-control` inside a
  `rounded-field` track), soft sliders (6 px track, warm off-white fill), numbers in mono.

## 11. 3D stage (v2)

- **Atmosphere:** a cool carbon stage (`--a-viewport` #1E2227) with a soft radial lift behind the garment, toward
  #2A3038. No vignette, bloom or glow.
- **Light stays neutral.** `NeutralToneMapping`, sRGB output, a neutral studio environment at exposure 1.0, and a
  soft contact shadow. The atmosphere lives in the backdrop, not in the light colour.
- **Acceptance check (unchanged):** a flat swatch of #7A2E2A at roughness 0.62 must sample within ΔE00 ≈ 5 on the
  lit face.
  - Measure it with `/internal/3d-lab?fixture=swatch&action=swatch&view=front[&env=…]`. The page logs
    `ATELIER calibration {…}`, and the render service returns that line in `console`.
  - **The default work light (`atelier`) and `studio` must pass.** Captures and previews use the `atelier` rig too
    (output.ts `studioLight()`), so a failing default light also miscolours every version thumbnail.
  - `daylight` and `evening` are *look* presets. They may shift colour (evening is warm on purpose), but they must
    stay within ΔE00 10 and must never clip the garment.
  - **Signed off 13 Dec** (identity re-measured independently on the GPU render service, ANGLE Metal). The light rig
    was scaled per identity's fix, with exposure unchanged at 1.0: atelier key, fill and env 0.98 / 0.34 / 0.53;
    daylight 1.05 / 0.288 / 0.51 with the edge light at 0.39.

    | Preset | Before: rgb, ΔE00 | After: rgb, ΔE00 | Result |
    |---|---|---|---|
    | atelier (default; also used for captures) | 152 61 56, 7.06 | 125 42 37, **1.58** | pass |
    | studio | 120 32 26, 3.93 | 120 32 26, **3.93** | pass |
    | daylight | 167 84 85, 13.9 | 128 54 55, **3.45** | pass |
    | evening (look preset) | 94 23 3, 9.40 | 94 23 3, **9.40** | within the look budget of 10 |

    The lab's own check throws for anything above 5, so evening shows `pass:false` there. That is expected for a look
    preset. The model fitted before the fix predicted 124 42 37 for atelier; the measurement was 125 42 37.
- **Version preview tiles** (decided 13 Dec for the seeded preview run):
  - **Capture:** previews are captured with a transparent background (garment plus soft contact shadow), stored as
    WebP with alpha and lit by the calibrated `atelier` rig. Never bake in a paper or page colour.
  - **Tile:** the UI supplies the ground, so presentation is identical on every surface (FRZN principle): a 3:4 tile
    on `bg-viewport` (#1E2227 on obsidian and carbon; #D3D9E0 when inside Mist), with the radial lift
    `radial-gradient(ellipse 60% 55% at 50% 42%, var(--a-viewport-lift), transparent 72%)`.
  - **Garment framing:** `object-fit: contain` at about 86 % of the tile height, object-position 50% 45%.
  - **Corners:** `rounded-none` in editorial grids; `rounded-media` in product UI (timeline, review, inspector).
  - **Fallback:** without a preview, the tile shows the colour strip.
  - **Default opaque capture** (exports and sharing): #1E2227.
- **Selection:** a 2 px screen-space outline in glacier #8AB4FF.
- **Pins:** the author's presence colour, a mono number, and a 1 px bg ring; the label sits on a glass chip.
- **Paper/editorial contexts** (Folio, discovery on mist): `<AtelierViewer background="#D3D9E0" />`, display-only.

### 11b. Technical flats (FDS)

The 2D flats of a generated garment are technical drawings on the same stage as the 3D: calico toile
(`flat-toile`), graphite ink (`flat-line`, which switches to `flat-line-inverse` on dark cloth), no shading. Regions are
selected with a glacier (cobalt on Mist) halo and outline, and fills are never tinted. Line weights are screen px (1.5
silhouette, 1 / 0.75 secondary on 1× / 2× screens). Mini flats in option tiles crop to the option's region. Full spec
and tokens: `docs/design/flats.md`. Uzbek ikat materials (adras, atlas): `docs/design/uzbek-textiles.md`.

## 12. Signature interaction v2 — "From campaign to studio"

1. **Campaign** (hero, 100 svh): the graded hero photograph, full-bleed, with "MAKE IT. PROVE IT." in Pliant 880
   and the subject cut-out in front of the second line. One pill: *Enter studio*. Minimal nav.
2. **Release** (scroll 0–40 %, sticky): the two beats slide apart horizontally. The photograph desaturates and
   dissolves through a directional motion-blur / dither pass (Paper Shaders ImageDithering or a custom shader).
   The background deepens to obsidian.
3. **Arrival** (40–75 %): the **real** 3D garment (`@/three/viewer`, the demo piece) rises into a carbon stage
   with steel atmosphere. Lighting is neutral, so it passes §11.
4. **Control** (75–100 %): the floating glass toolbar and a contextual material strip appear. The visitor can
   orbit, and tap a fabric tile to change the garment live, on the actual scene. Then *Enter studio* opens the
   real workspace.

- No video stand-ins.
- Reduced motion or no WebGL: three stills (hero, garment on stage, the controls) plus the CTA.
- Mobile: hero, then an interactive viewer section with a horizontal material strip.

## 13. Landing structure (compact)

1. Immersive hero (§12.1)
2. Interactive 3D garment (§12.3–4)
3. Real discovery: an asymmetric gallery of graded photography plus real project data; sharp image corners
4. Collaboration: versions as garment thumbnails, with who/what/why
5. Talent evidence: a mist band with a big Folio name and verified counts
6. Studio entry: one pill

No three-column feature cards, no repeated value statements, no decorative microcopy.

## 14. Do / Don't

| Do | Don't |
|---|---|
| Graded full-bleed photography with grain overlay | Ungraded stock, mixed grades, AI-generated fashion images |
| One heavy campaign headline per page, layered with the subject | Several competing headlines, decorative numerals, "Nº 01" |
| Warm off-white pill as the single primary action | Ember buttons, multiple primary buttons, purple anything |
| Tonal planes, soft radii, float shadows on floating UI only | Outlined boxes everywhere, nested rounded cards, glass panels |
| Mono only for ids, hex and shortcuts | Uppercase mono labels as decoration |
| "Demo" inline in ink-3 | Dashed DEMO badges |
| The real 3D garment as the hero of the studio and the landing | Static images or video pretending to be 3D |

## 15. Changelog
- v1 (2026-12-13, 00:30–02:00): "Paper, Ink & Studio". **Superseded** by D-018.
- v2 (2026-12-13, 06:00–): "Cold Atelier" — Pliant / Onest / Atelier Mono; obsidian/carbon/mist + ember; radius
  system; glass rule; the one grade; signature interaction v2.
