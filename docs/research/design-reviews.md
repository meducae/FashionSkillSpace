# Art-direction review log (atelier-identity, Milestone 3)

Each review: screen · date · how it was seen · notes sent (owner) · status. The rules referenced are in
`docs/design-system.md`. Screenshots live in `.sessions/shots/atelier-identity/` (not committed).

## 2026-12-13

### `/internal/design` — component style guide (atelier-components)
Seen at 1440 px on both surfaces via the render service.
Notes sent:
1. Danger is quiet at rest; filled only in the confirm.
2. No tinted icon tiles.
3. Status: the icon carries the tone, the label stays ink-2.
4. "V12" in mono and "Save version" (no git verbs).
5. Inset ring on pale swatches.
6. No disabled AI tab; show the unavailable reason inside the tab.
7. Studio invalid field: full error box plus mark.
8. "Oʻzbekcha" with U+02BB.
9. Kbd glyphs: ⌘⇧⌥⌃⏎⌫⎋⇥ added to Atelier Mono.

**Status: all implemented and re-verified.**

### `/` — landing (atelier-uipub)
Seen at 1440 px (full page and scrolled in Chrome) and 390 px.
Notes sent:
1. Scroll reveals hide content without JS; render visible on the server.
2. The masthead should be the wordmark lockup (mono "3D").
3. The hero image is letterboxed: crop or size it to its aspect ratio.
4. The empty left column in the dark band: show the three beats.
5. Version ids "V2", not "V02".
6. Mobile: image directly under the masthead.

**Status: sent; awaiting re-shoot.**

### `/discover` (atelier-uipub)
Notes sent:
1. The "preview not rendered" box dominates: use the colour-strip fallback.
2. A single piece should use a feature layout.
3. Mobile: filters collapse into a disclosure.
4. Keep the evidence bands.

**Status: sent.**

### `/projects/p-tola-city-dress` and the atelier (atelier-uiws)
Seen signed in as the demo designer, on the stub viewport.
Notes sent:
1. Filmstrip "No preview yet" ×6: use colour strips.
2. Hex in mono.
3. The working-copy label must not overlap the garment.
4. Default stage is `bg-viewport`.
5. Unsaved = dashed line-strong; AI = dashed verdigris; madder only for the Line head.
6. Pins get a background ring.
7. Plan status shown by colour only.
8. Credits masthead: keep.

**Status: sent.**

### `/projects/p-tola-city-dress/reviews/r-city-2` — sign-off review (atelier-uiws)
Notes sent:
1. "Original" → "As authored".
2. Uppercase hex.
3. "History verified" becomes a linked hash-chain label.
4. Criteria and reviewer in the empty right column for the requester.
5. Compare split handle.

**Status: sent. Strongest screen so far.**

### Product-wide rules added from the reviews
- Identifiers: `V6` (no padding), 7-character hashes, uppercase hex, all in mono (design-system §4).
- 3D stage and colour accuracy, for codex-engine (design-system §11), relayed through the lead.

### `/u/nilufar`, `/houses/tola`, `/briefs/b-tola-ss27` (atelier-uipub)
Seen at 1440 px. Excellent.
Notes sent:
1. Make the house colour stripe a rule for house-context pages only.
2. Keep the Folio anti-volume line as is.
3. The Folio selected-work placeholder should use the colour strip, then the 3D viewer.
4. Optional: condensed Folio name.

**Status: sent.**

### Social preview
`public/brand/og-default.jpg` (1200×630) was wired by the lead in `src/app/layout.tsx` (openGraph + twitter
summary_large_image).

### Re-review: workspace, project and review pages (atelier-uiws)
uiws applied every note.
- Colour-strip thumbnails, mono uppercase hex, the working-copy badge, the dashed unsaved tile, toned plan status.
- Review page: hash-chain label and the requester column showing the reviewer and criteria weights.
- **Approved.** The save dialog has two follow-ups: the footer button overflows the panel and is silently dimmed,
  and the AI glyph should be in `text-ai`.

Lead-file requests raised:
- `DEFAULT_PRESENTATION.background` → neutral `#2A2A2A` (colour-critical stage).
- `ViewportAnnotation.color?` so pins match presence colours.

### Re-review: landing and discover (atelier-uipub)
All 7 points were implemented and verified with fresh captures at 1440 px full page and 390 px.
- No JS-dependent hidden content.
- The wordmark is the masthead.
- Cover-cropped hero, image first on phones.
- The dark band carries the beats.
- "V2" everywhere.
- Text-led feature layout with no empty frame.
- Condensed Folio name; the house stripe appears only in house context.

**Approved.** Nit: drop "Open a piece to turn it in 3D" until the viewer exists.

## Redesign v2 reviews (13 Dec, from 06:10)

- **components /internal/design v2:** approved after 5 notes:
  - soft 6 px sliders
  - the stage lift (`--a-viewport-lift` added)
  - glass bars confirmed
  - Pliant 600 headings
  - soft value fields
- **uipub landing v2:** the type system is approved (Pliant headline, RU as strong as Latin, mist band, ENTER STUDIO
  close). It shipped without photography, so I sent fixes:
  - the hero is now photo + type, using the cut-out recipe
  - atmospheric bands
  - honesty rule: campaign photos are never project thumbnails
  - drop the v1 mono labels

  The Pliant "N ilufar" kerning bug was found by uipub and fixed upstream-side in our build.
- **uiws studio v2 (stub viewport):** the shell is approved: floating panels, the glass toolbar, the colour-strip
  version lane. Asked for:
  - swap to the real `@/three/viewport`
  - a demo stage at #1E2227 (seed and default; asked of lead and product)
  - top-bar weight
  - larger part swatches
- **3D colour (§11):** the engine uses NeutralToneMapping + sRGB and reads selection/AI colours from tokens.
  codex-engine's `/internal/3d-lab` implements the ΔE00 ≤ 5 swatch test on #7A2E2A. **Not verified by identity:**
  neither automation browser here exposes WebGL2 (`webgl_unavailable`). It must run in a GPU browser.
- **Studio 3D error state (uiws):** verified in `engine-error-honest.png`. The overlay now distinguishes a real
  missing WebGL2 context ("not available in this browser") from an engine failure after a context exists ("The 3D
  view stopped working", plus Reload 3D and a console code). The engine's own status line "3D graphics are
  unavailable." in `src/three/stage.tsx` still uses the misleading code; uiws routed it to codex-engine via the
  lead. The §11 colour review stays open until the engine renders without error.
- **uipub landing v2b:** approved (`.sessions/shots/uipub/v2b-*`). The hero cut-out layering, RU fit, phone
  composition and full-page rhythm all work. Follow-ups:
  - EN/UZ: shift the subject about 72 px right so each "IT." keeps its "I" visible (rule: layering hides at most the
    last glyph plus its period).
  - Cut-out fringe fixed on the identity side: edge colour decontamination plus a 2 px erode, same paths.
- **uipub discover v2b:** approved. Desktop header crop fix: object-position about 55% 6% (or 62% 6%) at ≥1024 px so the arcade photo doesn't cut the face.
- **QA v2 visual audit (docs/qa/redesign-audit.md §9):** answered. Hero EN shift already sent; radius map sent to uipub (target ≤ 4 radii per page); the signed-off tile uses the real colour strip, never a campaign photo. Both rules added to design-system §5.
- **product walkthrough notes:** (1) hero matte rebuilt (de-jagged, halo-free, bottom fade). Check: `.sessions/shots/atelier-identity/matte-v3.png`. (2) Pliant's Uzbek ʻ was undersized upstream (143 vs 245 units); U+02BB is now mapped to Pliant's turned-comma glyph. Both fixed.
- **uipub hero v2d:** approved. Type in front of the subject where they cross (every letter readable in en/ru/uz at 1280/1440/1920). Layering rule added to design-system §3. Radii reduced to 4 tokens. Signed-off tile uses the colour strip (in progress).
- **uipub colour-strip tiles v2e:** approved at palette-card scale. Discover: use a uniform 3:4 grid (4/3/2 columns) instead of a half-page flat-colour feature; phone: 2 columns. Uzbek ʻ in seed titles verified as U+02BB (render oddity was the pre-fix Pliant glyph).
- **uipub v2f:** Discover grid approved (uniform 3:4 tiles; 4/3/2 columns; asymmetric lead only with real previews).
- **product:** verified on :3006 that the Uzbek ʻ renders as a turned comma at display size and the hero cut-out sits cleanly. Closed.
- **QA joint pass 768/390 (audit §10):** holds overall (no overflow, hero stacks whole, ʻ correct ×88). Radius budget clarified in design-system §5: public and auth pages ≤ 4 (+ overlays), studio uses the token set only. Auth and brief-detail sweep sent to uipub. Studio stub visuals are engine-blocked (QA-036). QA-037 and QA-038 are with their owners.
- **QA radius audit (QA-039 + radius map):** all public radii are tokens; one raw value (kbd). Rulings recorded in design-system §5: Join → pill; inline focus → control; avatars → pill; Kbd → control; no xs/sm on v2. Public pages end at none/control/field/pill.
- **uipub radius sweep + QA-038:** approved (public pages at 1–2 visible radii; Join is a pill via scoped `--ui-r-button`). Follow-up: the tab-row fade should be two-sided and position-aware, because when scrolled to the end the left edge cuts "Everything" with no fade. The 2 px focus radii (DemoDataBadge, Link) are with components.
- **QA re-measure after uipub's pass:** public pages at 2–3 radii, all tokens; the remaining xs is the components focus ring. Legacy xs/sm sweep (components 17 + kbd, uiws 23, ai 5) routed with role mappings: focus targets and small items → control; floating viewport chips → toolbar; drop zone → field. QA-038 verified.
- **Radius sweep results:** uiws 0 and ai 0 raw-radius findings. Added token `--radius-mark: 6px` for elements under 28 px (keycaps, 20 px thumbnails), because larger radii are clamped into circles. Kbd (QA-039) and the ai composer thumbnail now use mark. QA asked to add it to the scan's token list. components pending.
- **ai:** composer thumbnail → rounded-mark; focus targets → control; status badges and swatch dots stay pill. ai done.
- **Radius sweep closed (QA verified):** 0 raw-radius across src; public pages 1–2 visible radii (pill + control or field); a11y/smoke/i18n 40/40. uipub's two-sided tab fade and uiws's size-aware Swatch are approved. Added `--shadow-raise` (static theme) for knobs and thumbs at components' request.
- **§11 3D colour, first GPU measurement:** atelier 7.06 FAIL (diffuse gain ×1.6), studio 3.93 pass, daylight 13.9 FAIL, evening 9.40 (look preset, in budget). The fitted model reproduces the measurement exactly; scaling the atelier rig ×0.675 predicts ΔE00 ≈ 1.5. Fix sent to the lead / codex-engine. Rule and table in design-system §11.
- **Campaign v2b (13 Dec ~12:30):** 12 high-res Unsplash photos replace the soft 960 px StockSnap set (D-identity-5). The new hero subject (sculptedPinstripe) is shot against a dark backdrop, so the cut-out has no halo. Swap mapping sent to uipub: hero → sculptedPinstripe, band → handsMachine, close → ruffledSleeves, Discover → coatShore.
- **§11 3D colour: SIGNED OFF (13 Dec).** Independent re-measure: atelier 1.58 (was 7.06), studio 3.93, daylight 3.45 (was 13.9), evening 9.40 (look budget). The plaid-shirt render under the atelier and studio lights is neutral with no blown whites (`.sessions/shots/atelier-identity/garment-{atelier,studio}.png`). Open: radial stage lift (engine alpha clear, low priority).
- **uiws studio eng3 (real engine, post-§11):** APPROVED. Notes: (1) the brick body renders pastel because wool sheenColor is white (catalog wool-coating sheen 0.56); fix sent to codex-engine: derive sheen from the tint in asset.ts:171. (2) Parts-list chip is over-saturated (140 51 26 vs #A5533B); chip = exact colour with a subtle texture overlay. (3) Review heading arrow: use the Onest → or the icon. Check the V2 collar black edge.
- **Lead:** tinted-sheen fix is TASK 0 of codex-engine's next run (before seeded preview rendering); wool-coating sheen 0.42 only if needed. Re-shoot on ping.
- **Live landing pass (13 Dec ~13:30):** hero, band and close on the new photos APPROVED. Fixes sent to uipub: Discover header → redRaincoat (coatShore's face mask reads as pandemic reportage, so it is retired); the 'Change the cloth' stage box dissolves into the page bg; fabric chips go to a 3-column grid with zoomed swatches; display h2s must never hyphenate (RU «Подтвер-»). StockSnap v2a retired (moved to the scratchpad archive; manifest and alt keys removed). OG image re-rendered with sculptedPinstripe. Note: the low next/image naturalWidth is an srcset-descriptor artefact; the files are served at full resolution.
- **§16 section C (with product):** my verdicts: C1, C7 and C8 are each PARTLY, with one fix each:
  - C1: render the seeded previews
  - C7: /credits must list the campaign photography (uipub)
  - C8: dissolve the "Change the cloth" stage box

  :3000 is a stale snapshot (`…-live`) and must be synced before judging.
- **Preview run decisions:**
  - Capture background: transparent. The UI tile ground is `bg-viewport` plus the radial lift; no paper tone.
  - crepe-satin effective roughness 0.26 (value × map) caused the latex look. Fix: roughness 0.80, sheen 0.45, sheenRoughness 0.45.
  - Matte fabrics with effective roughness 0.62–0.66 (bouclé, linen, denim, suede): set roughness to 1.0.
  - Tile recipe sent to uipub.
- **Preview tile recipe** made canonical in design-system §11 and sent to uiws and uipub. :3000 is verified synced (sculpted-pinstripe 200). The 129-version run waits for my acceptance of the re-rendered v-ar-shirt-2 after Codex's 16:52 window.
- **uipub v2h:** APPROVED. Discover uses redRaincoat; the cloth-band box is gone; fabric chips are a 3×2 grid; no display hyphenation (630-heading fit matrix); /credits lists campaign photographers (C7 fix). coatShore retired (11 photos). The band garment loses its silhouette on obsidian without the light pool, so the engine alpha clear is now REQUIRED (told the lead).
- **uiws preview tiles:** approved. Found that transparent captures hide the contact shadow (output.ts:32), so I asked codex-task5 to keep it (alpha-blended). Opaque paper previews from earlier saves need a re-capture. C7 agreed as YES by the lead.
- **§16 section C update to product:** C7 → YES (credits 11/11 verified); :3000 synced; C8 fix landed (stays PARTLY until the light pool and alpha clear land); C1 PARTLY until previews render. Tally would be 7 YES / 4 PARTLY.
- **Pliant word space (lead report, Folio stats):** root cause was the font (fixed 0.150 em space), not tracking. Patched to 0.250 em on all axes. display-xs/sm tracking eased. Verified on Folio 1440/390, Discover, brief 390 and hero. uipub to cut the hero word-spacing 0.2 → 0.08 em and re-run the fit matrix.
- **Pliant modifications recorded:** D-identity-6 plus src/styles/fonts/pliant/OFL_MODIFICATIONS.txt. /credits shows the modification notice beside the original copyright (verified).
- **Hero word-spacing 0.08 em:** verified (sp-hero2-1440.png). uipub re-ran fits after the Pliant space fix: hero 18/18 and 1,044 headings with 0 spills and 0 hyphenation. Lead cleared to re-sync :3000.

## UX v3 (D-022): art direction of the new surfaces, 13 Dec ~21:30

Shots: `.sessions/shots/atelier-identity/v3/`. Public pages on :3006 (GET only, every non-GET aborted by the probe); signed-in pages on identity's own :3005 with a SQLite `.backup` copy of the shared data in `.data/identity`.

- **/create (lead):** on-brand (sticky live preview on phones, chips, caps legends, one pill primary, honest base-garment line). Stepper collapsed to 0 px (its nav is an `@container`, so its intrinsic width is 0); the lead's `w-full max-w-md` fixed ≥768, but at 390 the list is 209 px in 179 px. Asked: hide the wordmark below sm. Library thumbnails are opaque #CDD1D3 ACES renders (`preview.tsx:57`, codex-assets): re-render with alpha + Neutral tone mapping, cards keep bg-viewport + radial lift. Fabric names truncated and the selected name is never shown (rails `labelHidden`): put it in the legend. Phone ActionBar has double margins and a dead band (`pb-32`), and floats mid-screen on Save. Stage change keeps the scroll, hiding the Save heading. The signed-out link button is shorter than Back.
- **components:** overlays outside a `<Surface>` stamp Mist because SurfaceContext defaults to "editorial" (Create popover and sheet light on obsidian, measured). Ruling: an overlay takes the scheme of the plane it opens from. Also asked for two-line names in SwatchRail, a wrapping CreateMenu description, and a Stepper that gets its own width. SwatchRail arrows (in flow because Button's `relative` beats `absolute`) were fixed by components before the report, verified.
- **uiws:** mobile studio approved (dark sheets, garment reframes, clear bar, save state). Asked: put the AI sheet title in the header, wrap the Edit sheet part chips (the rail clipped 2 of 5 parts with no peek), and one selection style for the Versions sheet filter.
- **uipub:** header and bottom bar approved (no blur, safe area, page ends clear the bar, rail edge fade). Asked: stack the Projects home buttons full-width on phones.
- **UX v3 fixes verified (~22:05):**
  - /create stepper, legends, flush ActionBar, scroll-to-top and the link button;
  - components' dark overlays (rgb 29,32,36), wrapped CreateMenu and Stepper width;
  - uiws' sheets (AI title, wrapped chips, segmented Versions).
  - Asked components to drop `text-balance` on rail names. With hyphenation it breaks "her-ringbone" and "coat-ing"; plain wrap gives natural breaks at the same cut counts (en 0, ru 0, uz 1 of 14).
- **Library thumbnails SIGNED OFF:**
  - 21/21 RGBA, transparent corners, no fringe at 4×;
  - dress thumbnail vs live viewer ΔE00 0.65 median, 0.2 lit;
  - builder cards, studio picker and landing band OK.
- **Phone type step shipped (D-identity-7):** ui-md 14, ui-lg 15 and body-sm 15 below 40rem. The one new ru 320 ellipsis was fixed by uipub (segments sized by label).
- **FDS:**
  - `docs/design/uzbek-textiles.md` for codex-assets. Facts verified with UNESCO and Smithsonian; grammar, colourways, scale and must-nots.
  - `docs/design/flats.md` plus flat tokens: calico toile, graphite ink that turns inverse on dark cloth, 1×/2× weights, a glacier/cobalt halo and outline, mini-flat crop rule. Verified by a specimen at 1× and 2×.
  - Briefed garment, uiws and components.
- **Correction:** builder caps legends conflict with design-system §3 (no tracked caps in product UI). Asked the lead for sentence-case legends like SwatchRail's label row.
- **Flats selection contrast:** glacier alone on toile is 1.50:1. The selected state is now halo 6 px + a 4 px graphite frame (`--a-flat-w-frame`) + a 2 px core: 10.8:1 on toile, 6.8:1 on navy, 7.7:1 on the stage. Specimen `flat-selection-2x.png`. uiws informed.
- **components' OptionTiles + ViewSwitch (kit #garment) approved on Mist and carbon.** Refined flats §6: one crop per OptionTiles group (the union of the options' region boxes + 35 %), because per-tile crops zoomed the notched lapel out next to the crew neck. Sent to components and uiws.
- **Builder legends** verified sentence case (13 px at 1440, no text-transform).
- **Mini-flat tiles (uiws, thumbs.ts):** one shared crop per group, plus one solid-or-ghost decision per row (flats §6). Rows whose options change the body's outline (necklines, fastenings, hems) draw the body solid in every tile; pockets, cuffs and panels ghost the context, and "none" is all ghost. Approved on spec; visual review waits for drawFlat.
- **Ikat textiles (codex-assets): PASS against uzbek-textiles.md.** The 4 fabrics are adras madder-saffron and indigo-night, atlas pomegranate and khan-festive.
  - Warp-only feathering, bundle steps, mirror symmetry, spec motifs. ΔE00 ≤ 1.2. 40 cm tile, motifs 8–20 cm. No moiré at 390, no visible joins.
  - Atlas reads silky and adras matte. Honest copy, licence Original.
  - Demo fixes sent:
    - rail NAME_W 68 → 76 px (Chrome's en hyphenation skips capitalised words: "Pomegrana | te"; its ru dictionary does hyphenate them). Done by components: "Pomegranate" and «Праздничный» on one line, no overflow at 320/390;
    - the "printed" copy for non-tintable fabrics is wrong for ikat (create.json:27, workspace notTintable, ai untintable_colour);
    - uz "Atlas · Bayramona xonatlas" repeats "atlas".
  - Can wait for Codex: thinner thread jitter, per-repeat variation, credits sourceUrl if the repo is private.
  - Outside textiles: the generated coat shows a grey square at the waist (a region with no material).
- **Garment M1 flats (drawFlat).** All 7 presets, front and back, rendered with the flats.md styling (`garment-m1-flats.png`, `-2x`, `z-m1-zoom.png`).
  - Contract met: cm units, regions = regionsFor, a silhouette, regions on details, a shared viewBox.
  - Strong base: stitched hems and placket, pockets, hood and rib, the coat's lining glimpse, the chapan's wrap and trim.
  - Fixes sent to garment, by impact:
    1. dark gaps at the sleeve/body armholes;
    2. underarm hook artefacts;
    3. neck holes showing the stage (needs an inside-neck fill);
    4. back views showing front features (placket and collar points, lapels, V depth);
    5. the shirt collar reads as a funnel;
    6. the chapan's waist band is not chapan construction.
- **Garment M2 plan accepted** (all 6 fixes). Added the flats §3 rule for `insides` (shaded inside neck and V). Backed a split hem for the chapan preset (garment to suggest it to the lead).
- **uiws FDS editor (real drawFlat output).** The ink rule works on terracotta, the phone Design sheet sizes the flat well, and the generated shirt reads credibly in 3D.
  - Rulings: the flat takes the main stage while the Design tab is open (ViewSwitch Front · Back · 3D as in /create; no small panel flat); phones keep the sheet. Selection chip bottom-left; hover chip follows the pointer, clamped and hidden over the selected region.
  - Fixes:
    1. after Apply the flat went all-toile while the 3D kept the fabric;
    2. text overlap above the Apply footer;
    3. pocket tiles not cropped;
    4. "could not be loaded" on the wrap-coat fixture (if real).
- **uiws stage pass approved.** The flat takes the main stage in Design with Front · Back · 3D. Pocket crops work, fills stay in sync after Apply, and the glacier selection carries into 3D. The slider stops are named. Notes sent:
  - the measure value pill should sit beside its line, with the line outside the silhouette (it crossed the sleeve);
  - the "Pockets" chip at the top-left should be hidden if it's the off-region hover chip, or moved bottom-left if it's the selection chip.
- **uiws measure overlay approved** (line outside the silhouette, pill at the midpoint). Found: the hover outline was on the left sleeve while the chip said "Body" (stage-hover-1440). Asked for one hit-test feeding both. The flats in these shots already show clean armholes and a proper shirt collar (garment M2 partly in); the inside neck still shows the stage.
- **Hover mismatch fixed by uiws.** Causes: a stale closure in the move handler, and no per-region leave. The chip and outline now share the region's own pointerenter/leave. Verified with 7 edge points against elementFromPoint: 6/6 match, and the gap clears both.
- **Garment M2 flats: 4 of 6 clean** (`garment-m2-flats.png`, `-2x`, `z-m2-zoom.png`, rendered with `insides`).
  - Clean: armhole joins, back-only back views, the classic shirt collar, and the chapan's tie and trim with no waist band. The hood hull and its shaded lining are good.
  - Leftovers sent:
    - neck openings still show the stage (a crescent below the shirt's top button, a strip under the coat collar); the insides must fill to the collar edge;
    - underarm spurs on the chapan and the hoodie.
- **uiws grain and insides approved:** bouclé runs along each sleeve, mirrored; the shaded inside neck sits behind the collar. Rule added (flats §6): mirrored pairs crop to one side, because the cuff tiles showed the whole shirt.
- **Garment flats re-check (14 Dec ~02:45, current tree):** neck openings verified fixed (shirt, coat). Underarm spurs still on the chapan front/back and the hoodie front; garment told (may be in progress). uiws queued the mirrored-pair crop (their usage limit); insides now carry the fabric tint under the veil.
- **Garment flats SIGNED OFF (14 Dec ~02:50).** All six M1 issues are resolved on the current tree (`garment-m4-flats.png`).
  - Correction: the underarm "spurs" I flagged are the dropped-shoulder seam meeting the sleeve underseam, a correct seam corner. I misread it in a tight crop; the whole view (`z-m4-chapan-front.png`) reads right.
- **Heritage chapan approved:** adras madder-saffron body and sleeves, khan-festive atlas trim, atlas lining. A recognisable chapan, the trim reads as traditional edging, and the close-up reads as real cloth. Demo notes to the lead: show it on the dark Workroom stage; identical repeats are Codex polish #5; the fuller silhouette is optional.
- **uiws mirrored-pair crops approved:** cuffs show one sleeve end; the hip row shows a large patch pocket vs the same spot empty. Nit sent: crop the chest-pocket row the same way.
- **Fuller chapan preset verified** (ease 30, flare 28, sleeves 68×22; `z-m5-chapan.png`). It reads more traditional.
- **Found a dead control:** hem "split" (side vents) has no geometry in src/garment, so it looks identical to "straight" in the Hem tiles (tshirt, shirt, chapan) and the chapan preset shows no vents. Sent to garment (implement vents in the flat and 3D) and the lead (or drop "split" until it lands).
- **Chest-pocket row crop verified** (uiws): union of patch and welt + 35 %, with "No chest pocket" the same spot empty. All option-tile rows now follow flats §6.
- **Split hem implemented by garment.** 3D vents read well (chapan trim-bound, shirt small). But the /create Hem tiles still show "Side vents" identical to "Straight" (T-shirt and Chapan): the vent line 1 cm inside the silhouette merges into the outline at mini scale. Asked uiws for a Hem-row crop to the viewer's left lower corner plus outline-mini weight for the option's own strokes.
- **Dark-stage heritage chapan approved** (h2-chapan-adras-dark-34). The render still uses the slim cut; told the lead to use the fuller preset and a larger frame for the demo.
- **Hem tiles approved** (uiws): crop to the left lower corner, with each option's own construction marks at outline-mini. Mini tiles had drawn no details at all, so details-only options could never show. Marks are on for the Hem row only (MARK_ROWS = {hem}); Fastening reads without them (hardware and placket geometry), and other rows change regions. Straight, curved and side vents now read as distinct corners on T-shirt, chapan and shirt. Split hem resolved end to end. FDS art direction signed off: flats, tiles, editor, heritage chapan. Open: Codex ikat polish.
- **Fastening tiles OK without marks** (jacket and coat). Ruling to components: a disabled-tile reason is never clamped (it was cut at 3 lines). Copy trim to the lead/product: drop the redundant "not a zip" from the coat's lapel reason.
- **Disabled reasons unclamped** (components): the coat's lapel reason shows in full (3 lines at 1440, 4 at 390); rows grow only where needed.
- **Final deck direction (14 Dec):** composition specs for slides 3, 4–6, 7 and 8 in docs/design/final-deck.md, sent to the lead. Slide 3 signature: one GarmentSpec draws the flat and builds the 3D; the lifecycle band and its three innovation brackets are reused as slide 7's architecture grouping; real screenshots with no device mockups; QR visible for all of slide 8.
- **Final deck review (fresh-s1..s8).** Strong: s3 flat, s4–5 screenshots, s7 numbers and positioning, s8 closing. HIGH: s6 is the old proof slide (trousers, empty preview boxes, '06 / 07'), so it needs the chapan live launcher; the s1/s3 chapan autoRotate catches it side-on, so hold three_quarter on s3 and sway on the cover. MEDIUM: stale counters on s2/s6; uz ASCII apostrophes ('ya'ni', "GarmentSpec'i"). LOW: hex in the s3 spec, the s7 AI lane as a sentence, s5 has no launch button.
