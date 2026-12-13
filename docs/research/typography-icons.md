# Typography & icons — research and decisions (atelier-identity, 2026-12-13)

Decisions: D-identity-1 (type), D-identity-2 (icons). Specimens: `docs/research/design-specimens/`.

## 1. What was available

| Source | Finding |
|---|---|
| Project assets | No fonts, icons or images in the repo before this work (`public/` was empty). |
| Local fonts | `/Library/Fonts/Arial Unicode.ttf` and `~/Library/Fonts/ByteBounce.ttf`, `kick.otf`, `kick-font.otf`. ByteBounce and kick are pixel and display novelty faces with no Cyrillic or Uzbek coverage worth using, and Arial Unicode is a system default the brief excludes. **None is suitable.** |
| Figma | Not connected. The Figma MCP requires the founder's sign-in, and no Figma assets were inspected or invented. |
| Fontshare (ITF) | API catalogue inspected (first page: 100 families, 64 under the ITF Free Font License). No family declares Cyrillic. Spot-checked with fontTools: Zodiak, Gambetta, Erode, Switzer, Satoshi, General Sans, Boska and Sentient all lack Cyrillic and ʻ/ʼ. **Excluded on coverage.** |
| Google Fonts | Full metadata catalogue (1,961 families) filtered to the 296 with Cyrillic, then shortlisted by category and character. Files downloaded and checked with fontTools. |

Requirements checked per font: Uzbek Latin modifier letters **ʻ U+02BB and ʼ U+02BC**, Russian (А–я, Ёё),
**Uzbek Cyrillic** (Ўў Ққ Ғғ Ҳҳ), and punctuation (« » „ “ ” — – … №). Licence: OFL preferred.

## 2. Coverage results (fontTools, `cmap` lookup)

| Family | ʻ ʼ | Russian | Uzbek Cyr. | Verdict |
|---|---|---|---|---|
| **Noto Serif Display** | ok | ok | ok | **chosen display** (variable wght + wdth, italic) |
| Cormorant / Cormorant Garamond | ok | ok | ok | Strong couture alternative; small x-height; old-style figures only |
| Source Serif 4 | ok | ok | ok | Good, but more academic than fashion |
| Spectral, Piazzolla, Brygada 1918, Libertinus Serif Display | ok | ok | ok | Bookish; not editorial-fashion |
| Literata, Old Standard TT | ok | ok | **Ҳҳ missing** | ✗ |
| Bona Nova | ok | ok | **ҚқҒғҲҳ missing** | ✗ |
| Prata | **ʻ missing** | ok | Ҳҳ missing | ✗ (also no №) |
| Oranienbaum | **ʻʼ missing** | ok | missing | ✗ |
| Viaoda Libre | **ʻ missing** | ok | ok | ✗ |
| Gloock | missing | **no Russian** | missing | ✗ (Google lists only `cyrillic-ext`) |
| **Onest** | ok | ok | ok | **chosen text/UI** (variable 100–900, tnum, case) |
| Commissioner | ok | ok | ok | Good, but **no tabular figures** |
| Ysabeau Office | ok | ok | ok | Elegant, but weak at 12 px on dark |
| Akt, Pliant, Moderustic, Science Gothic | ok | ok | ok | Akt is heavy at 400; Pliant is tight; Moderustic is rounded; Science Gothic is a display face |
| IBM Plex Sans | ok* | ok | ok | ✗ **ʻ has a 600-unit monospaced advance**, so "Oʻzbek" renders as "O ʻ zbek" (see `sans.jpg`) |
| Golos Text, Geologica, Arsenal, Finlandica Text | **ʻ missing** | ok | ok | ✗ |
| Sofia Sans (all widths) | **ʻ missing** | ok | ҚқҒғҲҳ missing | ✗ |
| Wix Madefor, Tenor Sans, Jost, Hanken Grotesk | missing | partly | missing | ✗ |
| **IBM Plex Mono** | ok | ok | ok | **chosen mono** |
| Lilex | ok | ok | ok | Plex-derived alternative |
| JetBrains Mono, Martian Mono | **ʻ missing** | ok | ҚқҒғҲҳ missing | ✗ |

AI-default faces were excluded by brief §07 without testing: Inter, Roboto, Geist, Playfair Display,
Montserrat, Poppins and Space Grotesk. Instrument Serif, Fraunces, Bodoni Moda, Newsreader and DM Serif have no
Cyrillic in the catalogue.

## 3. Pairings compared (`pairings.jpg`, `dir-*.jpg`)

| Pairing | Display · Text · Mono | Verdict |
|---|---|---|
| **A** | Noto Serif Display (condensed light) · Onest · IBM Plex Mono | **Chosen.** The condensed Didone gives a masthead voice no other candidate has. Onest is crisp at 12 px on dark. Plex Mono has editorial, typewriter-like warmth. |
| B | Cormorant Garamond · Ysabeau Office · Lilex | Beautiful on paper; UI text too small and soft in the studio |
| C | Source Serif 4 (opsz 60) · Commissioner · IBM Plex Mono | Elegant but academic; no tabular figures in the text face |
| (darkroom board) | Cormorant · Onest · Plex Mono | Couture mood, weaker for data and headlines |
| (cutting-table board) | Science Gothic (wide) · Onest · Plex Mono | Reads as tech or streetwear, not atelier |

## 4. Shipped files (`src/styles/fonts/**`, wired in `src/styles/fonts.ts`)

| File | Source | Size |
|---|---|---|
| `noto-serif-display/NotoSerifDisplay-Roman.var.woff2` | Noto Serif Display 2.003 (OFL), instanced to wght 200–700 and wdth 62.5–100 | 171 KB |
| `noto-serif-display/NotoSerifDisplay-Italic.var.woff2` | same | 202 KB (not preloaded) |
| `onest/Onest.var.woff2` | Onest 2.001 (OFL) | 62 KB |
| `atelier-mono/AtelierMono-{Light,Regular,Medium,Italic}.woff2` | IBM Plex Mono 2.3 (OFL) | 17–21 KB each (not preloaded) |

Subset (unicodes): Basic Latin, Latin-1, Latin Ext-A, U+0192, U+0218–021B, U+0237, U+0259, ʻ ʼ (U+02BB–02BC),
spacing accents, combining accents (for Russian stress marks), Cyrillic U+0400–04FF, General Punctuation, €, ₽,
₸, №, ™, arrows U+2190–2199, ↩, math signs, ● ○. All OpenType layout features are kept (kern, liga, tnum, lnum,
case, frac, ss0x). Hinting is dropped (WOFF2 on modern renderers).

**Reserved Font Name.** IBM Plex is licensed OFL-1.1 *with Reserved Font Name "Plex"*. A subset is a Modified
Version, so the subset files are renamed internally to **"Atelier Mono"** (name IDs 1/2/3/4/6/16/17). The IBM
copyright and the OFL text are kept unchanged (`atelier-mono/OFL.txt`), and the description field states the
origin. Noto Serif Display and Onest have no RFN.

**Keyboard symbols.** Plex Mono has no ⌘ ⇧ ⌥ ⌃ ⏎ ⌫ ⎋ ⇥, which the shortcut UI needs. These 8 glyphs are merged
into Atelier Mono from **Fira Code 5.002** (OFL-1.1, no RFN; licence kept as `atelier-mono/OFL-FiraCode.txt`).
Fira Code was picked because, of the OFL monos checked, it covers 8 of the 9 symbols needed. They are scaled
2000→1000 upm with the same 600-unit advance and weight-matched: Light←Light, Regular/Italic←Regular,
Medium←Medium.

Rebuild (scratch scripts, reproducible):
1. Download the family from the Google Fonts `download/list` API.
2. Run `fontTools.varLib.instancer` (display axes), then `fontTools.subset` with the unicodes above,
   `--flavor=woff2`, `layout_features='*'`.
3. For Plex Mono, rename the name table to "Atelier Mono".

## 5. Icons

Evaluated: Phosphor 2.1.1 (MIT), Tabler 3.57.0 (MIT), Iconoir 7.12.2 (MIT), Carbon 11.93.0 (Apache-2.0),
Fluent System Icons 1.1.348 (MIT), Remix Icon 4.9.1, Radix Icons 1.3.2 (MIT). Each was downloaded as an npm tarball
without installing it.

| Set | Coverage of 104 semantic names | Notes |
|---|---|---|
| **Phosphor** | 104/104 | **Chosen.** Coherent geometry and the best fashion vocabulary (coat-hanger, dress, t-shirt, handbag, sneaker, high-heel, needle, yarn, swatches, scissors, ruler). Six weights allow optical sizing. Its rounded-precise style matches Onest. |
| Tabler | 104/104 | Equally complete (hanger, needle-thread, cube-unfolded, versions), but denser at 16 px and strongly associated with dashboards. Stroke 2 by default. |
| Iconoir | 101/104 | Elegant but uneven detail; no `layers`/`keyboard`/`shoe`. |
| Fluent | 103/104 | Windows visual language; thin at 16. |
| Carbon | 99/104 | IBM corporate; no garment, hanger, fabric or orbit metaphors. |
| Radix | — | About 300 icons at 15 px; far too small a vocabulary. |
| Remix Icon | — | **Excluded on licence.** npm metadata says Apache-2.0, but the bundled `License` file is the custom *Remix Icon License v1.0 (January 2026)*, which forbids logo/brand-identity use and competing libraries. It is not on our allowed list. |
| Lucide, Heroicons, Material | — | Excluded by brief §08 (defaults). There was no gap that justified them. |

Comparison sheets at 16, 20 and 24 px next to Onest on paper and on the studio: `icons-paper.jpg` and
`icons-dark.jpg`. Final set: `icons-final-paper.jpg`.

**Implementation.** `src/icons/glyphs.ts` is generated by `src/icons/tools/generate.py` from the Phosphor
regular and light SVGs (single-path glyphs, 256 grid). It weighs 86 KB raw and 28 KB gzipped, and there is no
runtime dependency. `Icon` chooses regular below 24 px and light at 24 px and up, so the rendered stroke stays
about 1–1.25 px.

**Custom glyphs** (same grid, round-capped strokes of Phosphor's weights 16 and 12), drawn only where Phosphor
has no fitting metaphor:
- `dress-form`: neck knob, torso, waist, pole and base.
- `fabric`: a swatch with pinking-shear edges and a twill hint.
- `pattern`: a bodice block with a side-seam notch and a double-headed grain line.
- `orbit`: a sphere with a tilted ring in front of it and a direction arrow. A first draft read as an eye and
  was redrawn.
- `ai`: the letters A and I, built from straight strokes in the spirit of the mono face. It is explicit and
  never a sparkle.

Licence: Phosphor MIT, kept in `src/icons/LICENSE-phosphor.txt`. The custom glyphs are original ATELIER work.


## v2 (redesign D-018): display face → Pliant

The brief asks for a heavy *sans* display used compositionally (FRISKEY, FRZN and UNBORDERED), RU and Uzbek
ʻ/ʼ that look designed, and evaluation of Satoshi, General Sans, Switzer, Manrope and Clash Display.

| Candidate | ʻ ʼ | RU | Uz Cyr | Verdict |
|---|---|---|---|---|
| Satoshi, General Sans, Switzer, Clash (Fontshare ITF FFL) | ✗ | ✗ | ✗ | No Cyrillic at all. A unicode-range pairing would set every RU headline in a different typeface, so it was rejected. |
| Manrope | ✗ | ok | ✗ | No ʻʼ |
| TikTok Sans (OFL) | ✗ | ok | ok | No ʻʼ (and no №) |
| Alumni Sans, Dela Gothic One | ✗ | ok | ✗ | ✗ |
| Science Gothic | ok | ok | ok | Strong width axis, but the squarish forms read sci-fi |
| Onest 900, Akt 900, Commissioner 900, Nata Sans 900, Moderustic 800, Fira Sans Extra Condensed | ok | ok | ok | Solid, but less distinctive at display size |
| **Pliant** (OFL, Non Foundry 2026; variable wght 100–900, wdth 100–125 + italic) | ok | ok | ok | **Chosen.** Extended black gives the campaign voice and normal width the grotesk. Strong Cyrillic. |

Specimen: `design-specimens/v2-display-sans.jpg`. Shipped as `src/styles/fonts/pliant/Pliant-{Roman,Italic}.var.woff2`
(62 KB and 69 KB, same unicode subset as v1) with `OFL.txt`. Onest and Atelier Mono are kept. Noto Serif Display is
retired. Icons: Phosphor is kept and re-evaluated for soft UI (its round caps and joins already read soft).

**Kerning fix (13 Dec).** Upstream Pliant carries a bug: in GPOS lookup 0, a PairPos format-2 subtable whose class2
contains only `i` adds about +90 units after capitals, so "Nilufar" renders as "N ilufar" (uipub spotted it). The
build zeroes that column, 15 records in roman and 15 in italic, before subsetting. Other kerning is unchanged:
verified with HarfBuzz, N→i = N→l at wght 400/700/880, while AV and To still kern. The OFL has no Reserved Font
Name, so the modified files keep the family name. Script: identity scratch `fix_pliant_i.py`; it is worth
reporting upstream to github.com/TheJonassss/Pliant.

**Uzbek ʻ fix (13 Dec).** Upstream Pliant's `uni02BB` is drawn much smaller than its quotes: 143 units tall against
245 for ‘, so it reads like a backtick at heading sizes (product spotted it in "koʻylak"). Our build maps U+02BB to
Pliant's own `quoteleft` glyph, a proper turned comma in the same design (`fix_pliant_okina.py`). ʼ U+02BC was
already identical to ’ and is unchanged. Onest's ʻ was already a full turned comma.

**Word-space fix (13 Dec).** Upstream Pliant ships a fixed 0.150 em word space on every master. That is about a quarter
of an average lowercase letter, where Onest's is about half. At 24–40 px, words ran together ("verifieditems",
"1house"; reported by the lead on the Folio stats line), and negative display tracking made it worse. Our build
widens U+0020 and U+00A0 to **0.250 em**, constant across `wght`/`wdth` (`fix_pliant_space.py`; any gvar phantom
deltas are removed). Verified with fontTools at 400/100, 700/100, 880/118 and 100/125. The fix lives in the font, so
every Pliant use benefits and no per-page word-spacing is needed. Small display steps were also eased slightly:
display-xs −0.005 em and display-sm −0.01 em.
