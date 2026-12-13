# Uzbek textiles: adras and atlas (art direction for codex-assets)

Owner: atelier-identity · 13 Dec 2026 · FDS brief §14 · D-023. The materials are procedural, made with our own code,
and nothing is scanned or copied. This page fixes the look, the scale and the limits. Identity signs off on contact
sheets (see Acceptance).

## 1. What the two cloths are (verified)

- **Adras**: a half-silk cloth. Warp-faced plain weave, with the **silk warp ikat-dyed** and an **undyed cotton weft**.
  The surface is matte-silky with fine weft ribs. It is heavier than atlas and is used for robes (chapan), dresses and
  panels.
- **Atlas** (uz *atlas*, ru *хан-атлас*): **all silk**, warp-faced **satin** (8 or 12 shafts) with warp ikat. It is
  glossy, festive and saturated. The pattern sits on the long satin floats, so the colour reads clean and bright.
- **Technique**: *abr* (Persian "cloud") warp ikat. Bundles of warp threads are tied, dyed, re-tied and overdyed
  before weaving. The pattern's edges therefore **feather along the warp** ("controlled irregularity"), and the
  colours come from **overdyeing**: yellow and indigo give green, red and indigo give aubergine.
- **Context we may cite** (in docs and credits, never as an endorsement): Margilan, Fergana Valley. UNESCO Register of
  Good Safeguarding Practices, 2017: "Margilan Crafts Development Centre, safeguarding of the atlas and adras making
  traditional technologies" (https://ich.unesco.org/en/RL/01254).

## 2. The ikat grammar (what the generator must do)

1. **Warp = vertical.** Motifs and blur run along the warp, which is the V axis and the garment's length (body
   *and* sleeves). The ikat is never rotated to run across.
2. **Bundle steps across, feather along.** Quantise the design horizontally to **0.5 cm bundles**. Each bundle holds
   about 10 threads of 0.05 cm.
   - At a colour boundary, each bundle shifts by U(−0.4, +0.4) cm and each thread by N(0, 0.2 cm). The result is a
     jagged, flame-like vertical edge.
   - No Gaussian or box blur, no horizontal blur, no crisp vector edges.
3. **Mirror symmetry** about the cloth's centre line, with the motif columns repeated vertically. Alternate colourways
   between repeats sometimes, as the tying does.
4. **3–5 dyes plus ivory** per cloth, with derived overdye colours (see §4). Large flat areas, no gradients.
5. **Weave layer.**
   - Adras: weft ribs every ~0.08 cm, at 3–5 % luminance. The cotton weft shows a faint ivory grain in the darks.
   - Atlas: smooth satin with faint vertical lustre streaks along the floats.

## 3. Motif vocabulary (geometric constructions, not copies)

Use these as shapes. Uzbek words name the object, not a fixed motif term, because names vary by master and town.
- **Almond** (*bodom*): teardrop with a hooked tip, in mirrored pairs. Not Indian paisley/boteh detailing.
- **Pomegranate** (*anor*): round body with a small crown, stacked in columns.
- **Amulet** (*tumor*): a triangle with three pendant drops, or a lozenge with a hanging tail.
- **Comb**: a bar with a row of teeth, as a border or separator.
- **Scorpion** (*chayon*): a central lozenge with two curved claws, strongly stylised and abstract.
- **Tree**: a vertical stem with symmetric stepped branches.
- **Cloud bands and "lightning"**: ragged zigzag columns and lozenge chains. This is the khan-atlas signature.
- **Jewellery**: hanging lozenges and pendants.

Compositions: adras gets 2–3 bold motif columns across the width; atlas gets lightning or lozenge chains that fill the
width.

## 4. Colourways (sRGB starting values; ivory is the undyed silk)

| Set | Dyes | Overdye products |
|---|---|---|
| Madder & saffron | ivory #EFE6D2 · saffron #E0B23A · madder #B0262C · key #2A1A17 | scarlet #C8452A (madder over saffron) |
| Indigo night | ivory #EDE6D6 · indigo #1E2A5A · mid indigo #3F5E9A · madder #A8303A | aubergine #4A2340 (madder over indigo) |
| Pomegranate | ivory #F1E8D8 · pomegranate #7E1830 · rose #C84F67 · key #1C1616 | leaf green #3D6B3A (saffron over indigo) |
| Khan festive (atlas) | white silk #F3EEE4 · crimson #B21E4B · chrome yellow #E8C12F · indigo black #161B33 | emerald #1E7A4C (yellow over indigo) |

Tune the values against reference photographs: the UNESCO page and the Smithsonian adras wall hangings S2006.21 and
S2006.22. Calibrate to look, never copy a piece. Each colourway is its own material (`tintable: false`). Never multiply
a tint over an ikat.

## 5. Scale (real-world cm; the catalog's `tileSizeCm` is the repeat)

- Cloth width is **40 cm** (narrow hand loom; garments join panels). Motif width is **8–20 cm**, never under 4 cm.
- Vertical repeat: adras **30–60 cm**, atlas **20–40 cm**. Tile: 40 × repeat cm, seamless in both directions.
- Texture: 2048 px across 40 cm (≈ 51 px/cm), with mipmaps, so there's no moiré at 390 px.
- PBR (effective values: the roughness value × the roughness map's G mean):
  - **Adras**: roughness 0.60–0.70, sheen 0.30, sheenRoughness 0.50, normal = weft ribs.
  - **Atlas**: roughness 0.34–0.40, sheen 0.15, sheenRoughness 0.30, very weak normal. Never below 0.32: crepe-satin
    at 0.26 read as latex (§11 calibration).
  - Category `silk` for both, sheenColor #F2EFE9.

## 6. In the product

- Good regions: body, sleeves, yoke, side panels and sleeve stripes. For example a denim body with adras sleeves, or
  an atlas chapan lining. Not hardware, rib bands or trim.
- Names (product owns the final copy): en "Adras · Madder & saffron", "Atlas · Khan festive"; ru «адрас», «хан-атлас»;
  uz «adras», «atlas». The category label is "Uzbek ikat".
- The description says what it is: "A digital adras: an ikat pattern drawn with our own code after the half-silk cloth
  of the Fergana Valley. A visual material, not a woven sample."
- Credits: "Procedural, own code (ATELIER 3D). Cultural reference: the atlas and adras of Margilan."

## 7. Must NOT

- No copying of a museum piece, a published design or a living master's work. Generate from the grammar.
- No claims of "authentic", "handwoven", "made in Margilan", "traditional pattern of …", no UNESCO name or logo in the
  UI, and no drape, weight or fibre claims from PBR values.
- No pastiche:
  - no Aztec, Navajo or "boho tribal" geometry, no Indian boteh or Moroccan zellige, no Chinese cloud scrolls;
  - no neon or pastel palettes, no gradients, no glitter.
- No blurred-JPEG edges, no horizontal blur, no tiny all-over print scale, no ikat turned sideways on sleeves.

## Acceptance (identity)

- A contact sheet per colourway: the flat tile at 100 %, and the tile on the chapan and the coat at 1440 and 390, in
  the Workroom scene.
- Checks:
  - bundle steps and warp-only feathering are visible at 100 %;
  - the repeat is seamless;
  - flat areas are within ΔE00 ≤ 3 of §4;
  - motifs measure 8–20 cm on the garment;
  - no moiré at 390;
  - atlas reads glossy, not wet;
  - adras reads matte-silky.
