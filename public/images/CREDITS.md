# Image credits (atelier-identity)

Every image in `public/images/**`, its source and licence. The machine-readable manifest is `public/images/images.json`
(dimensions, blur placeholders, alt and caption message keys). Captions shown in the product use
`common.images.<key>.caption` and must name the source.

## The Metropolitan Museum of Art, Open Access — CC0 1.0

Licence: The Met's Open Access policy releases images of public-domain works under **Creative Commons Zero (CC0)**.
That allows free use, including commercial use, without permission (https://www.metmuseum.org/policies/image-resources). Each object below
was checked via the collection API: `isPublicDomain: true`. Attribution is not required, but we give it. We do not
imply any endorsement by The Met.

Processing: originals (`primaryImage`) were resized (long edge ≤ 2400 px, suzanis ≤ 1600 px) and encoded to WebP and AVIF
with sharp. Pixels were not otherwise altered (no filters on garments, for colour accuracy).

| Key | File | Object | Date · culture | Medium | Accession · credit line | Source |
|---|---|---|---|---|---|---|
| `robeIkat` | `met-85503-robe-uzbekistan-ikat.{webp,avif}` (1306×2400) | Robe | 19th century · present-day Uzbekistan | Silk, cotton; ikat woven | 1975.388.1 · Gift of The Arthur and Madeleine Lejwa Collection, 1975 | https://www.metmuseum.org/art/collection/search/85503 |
| `ensembleIkat` | `met-81715-ensemble-uzbekistan-ikat.{webp,avif}` (1760×2000) | Ensemble | 19th century · Uzbekistan | Silk, cotton; ikat woven | C.I.39.91.34a–c · Gift of Irene Lewisohn and Alice Lewisohn Crowley, 1939 | https://www.metmuseum.org/art/collection/search/81715 |
| `coatChoga` | `met-453562-coat-choga.{webp,avif}` (2400×1801) | Coat (Choga) | mid-19th century or earlier · Present-day Turkmenistan | Ground fabric: hand-spun red plain-weave wool (warp and weft); embroidery: silk; facing: ikat silk (warp), cotton (weft); lining: roller-printed Russian cotton | 1998.244 · Purchase, Hajji Baba Club and The Page and Otto Marx Jr. Foundation Gifts, in memory of Newton Foster, 1998 | https://www.metmuseum.org/art/collection/search/453562 |
| `suzaniHanging` | `met-444991-suzani-hanging.{webp,avif}` (1317×1600) | Hanging | early 19th century · present-day Uzbekistan | Silk embroidery on cotton; couching, chain, satin, and buttonhole stitches | 07.72 · Rogers Fund, 1907 | https://www.metmuseum.org/art/collection/search/444991 |
| `suzaniCover` | `met-447384-suzani-cover.{webp,avif}` (1092×1600) | Cover | early 19th century · present-day Uzbekistan | Silk on linen; embroidered | 21.114.3 · Gift of Lily S. Place, 1921 | https://www.metmuseum.org/art/collection/search/447384 |
| `robeFrancaise` | `met-82638-robe-a-la-francaise.{webp,avif}` (1920×2400) | Robe à la française | 1760–70 · French | silk | C.I.60.40.2a, b · Purchase, Irene Lewisohn Bequest, 1960 | https://www.metmuseum.org/art/collection/search/82638 |
| `vestEmbroidered` | `met-159239-vest-embroidered.{webp,avif}` (1996×2400) | Vest | fourth quarter 19th century · Albania | silk, metal, wool | 2009.300.681 · Brooklyn Museum Costume Collection at The Metropolitan Museum of Art, Gift of the Brooklyn Museum, 2009; Gift of Mrs. August Belmont, 1948 | https://www.metmuseum.org/art/collection/search/159239 |

Planned use (art direction): see `role` in images.json. codex-assets may derive tileable fabric textures from the ikat images.
Record any derivative here with its source key.

## [RETIRED 13 Dec] Campaign photography (redesign v2) — StockSnap, CC0 1.0

> Retired on 13 Dec. The v2b Unsplash set below replaces it, because these files were limited to 960 px
> renditions. The files are no longer shipped in `public/images/campaign`. This record is kept for provenance.

Licence: StockSnap publishes its photos under Creative Commons CC0 1.0 (https://stocksnap.io/license): free for commercial use, no attribution
required. We credit anyway. Files were retrieved through the Openverse public API (api.openverse.org) at the 960 px rendition
StockSnap provides there, upscaled 2× (Lanczos) and graded with ATELIER's single 'Cold Atelier' treatment (matte blacks, steel
shadows, 30 % desaturation with skin protection). The visible film grain is the CSS `.a-grain` overlay, not baked in. No AI-generated images.
These photographs show people, not our product. They are campaign atmosphere and do not depict ATELIER users.

| Key | File | Title | Photographer | Source |
|---|---|---|---|---|
| `oliveJacket` | `campaign/structured-olive-jacket.{webp,avif}` (1920×2570) | Fashion Model | Kris Kemp | https://stocksnap.io/photo/fashion-model-ZI3P3U28P8 |
| `hoodOnWhite` | `campaign/hood-on-white.{webp,avif}` (1920×1280) | Woman Girl | Craig Dennis | https://stocksnap.io/photo/woman-girl-A093ZTSTZB |
| `coatArcade` | `campaign/coat-in-arcade.{webp,avif}` (1920×2880) | People Woman | Freestocks.org | https://stocksnap.io/photo/people-woman-R9D4T9AAQK |
| `skateMotion` | `campaign/skate-motion.{webp,avif}` (1920×2830) | Skateboard Skater | Skitter Photo | https://stocksnap.io/photo/skateboard-skater-FJN5J49TZ0 |
| `twoDancers` | `campaign/two-dancers.{webp,avif}` (1920×1260) | People Woman | Clem Onojeghuo | https://stocksnap.io/photo/people-woman-FCX1H7XXFG |
| `figureFog` | `campaign/figure-in-fog.{webp,avif}` (1920×1920) | Guy Man | Caleb Ekeroth | https://stocksnap.io/photo/guy-man-D4NWW5GFQR |
| `hoodMist` | `campaign/hood-in-mist.{webp,avif}` (1920×1200) | People Hoodie | Creative Vix | https://stocksnap.io/photo/people-hoodie-EU4KRTXEQH |
| `furParka` | `campaign/fur-hood-parka.{webp,avif}` (1920×1442) | People Woman | Guillaume Bolduc | https://stocksnap.io/photo/people-woman-JW524NM5ZH |
| `pufferCrouch` | `campaign/puffer-crouch.{webp,avif}` (1920×1280) | Cold Weather | Matthew Henry | https://stocksnap.io/photo/cold-weather-X7BBEK50WK |
| `tailoredPortrait` | `campaign/tailored-portrait.{webp,avif}` (1920×2400) | Classy Man | Jonas Svidras | https://stocksnap.io/photo/classy-man-XKAZLYB5NV |
| `coatWall` | `campaign/coat-against-wall.{webp,avif}` (1920×1280) | Woman Urban | Matt Moloney | https://stocksnap.io/photo/woman-urban-RINKTXXV3I |
| `denimJacket` | `campaign/denim-jacket.{webp,avif}` (1920×2880) | People Guy | Brooke Cagle | https://stocksnap.io/photo/people-guy-A26MYFX600 |
| `fernHood` | `campaign/fern-hood.{webp,avif}` (1920×1280) | People Hoodie | Alexa Mazzarello | https://stocksnap.io/photo/people-hoodie-UGI1DQUSBS |

Known limitation: the source renditions are 960 px wide. The hero should move to founder-supplied photography or our own 3D
garment renders when available.

Cut-outs (`campaign/cutouts/*.webp`) are derived from the same CC0 photographs (subject lifted on-device with macOS Vision).

## Campaign photography v2b (13 Dec) — Unsplash License

Founder-approved (via the lead): Unsplash photos downloaded with the website's own **Download free** button, in a
normal browser session (no API). Before each download, the photo page was checked for "Free to use under the
Unsplash License"; Unsplash+ images were excluded.

- **Licence:** [Unsplash License](https://unsplash.com/license). It allows free commercial and non-commercial use and
  modification, with no attribution required. It does not allow selling unaltered copies or compiling the photos into
  a competing image service. We credit every photographer anyway.
- **Treatment:** all 12 are resized from the originals (2680–7500 px) to 2560 px landscape or 2400 px portrait
  masters, then graded with the one "Cold Atelier" treatment (`grade.py`). They are served as WebP (q80) plus AVIF
  (q52).
- **Cut-outs:** `cutouts/sculpted-pinstripe.webp` and `cutouts/black-silhouette.webp` (macOS Vision mask plus refined
  matte; see `images.json` → `campaign.cutoutMethod`). The silhouette is for Mist (light) surfaces only.
- **Honesty rule:** these are atmosphere. They never stand in for a project, piece, version or person on the
  platform, and the people shown do not endorse ATELIER 3D.

| File | Photographer | Unsplash photo | Master | Role |
|---|---|---|---|---|
| `sculpted-pinstripe` | [David Banjo](https://unsplash.com/@davidbvnjo) | [kTjHKC9Vte0](https://unsplash.com/photos/kTjHKC9Vte0) | 1601×2400 | hero — campaign subject (cut-out) |
| `ruffled-sleeves` | [Sou Jest](https://unsplash.com/@soujest) | [6m28Enlqvpk](https://unsplash.com/photos/6m28Enlqvpk) | 2560×1707 | close — atmosphere |
| `coat-at-shore` | [Wang Sheeran](https://unsplash.com/@wangsheeran) | [pUu6cYscqJY](https://unsplash.com/photos/pUu6cYscqJY) | 2560×1707 | RETIRED 13 Dec: a face mask reads as pandemic reportage; file removed |
| `hands-at-machine` | [Sina Bahar](https://unsplash.com/@sinabahar76) | [0oO621TE2_g](https://unsplash.com/photos/0oO621TE2_g) | 2560×1707 | band — craft, many hands |
| `tailor-at-machine` | [Fenghua](https://unsplash.com/@fenghua1975) | [XecNtbtw74w](https://unsplash.com/photos/XecNtbtw74w) | 2560×1707 | making |
| `cutting-cloth` | [SIL Group](https://unsplash.com/@silgroup) | [oshVSMH6JZQ](https://unsplash.com/photos/oshVSMH6JZQ) | 2560×1709 | making — tailoring |
| `pattern-on-black` | [Kelly Sikkema](https://unsplash.com/@kellysikkema) | [Yp3BjT74a54](https://unsplash.com/photos/Yp3BjT74a54) | 2560×1650 | making — pattern |
| `hands-on-cloth` | [Nur demirbaş](https://unsplash.com/@nurdeniss) | [smh2IR4HUdA](https://unsplash.com/photos/smh2IR4HUdA) | 2560×1707 | making — cutting table |
| `designer-at-form` | [Vitaly Gariev](https://unsplash.com/@silverkblack) | [_kLATTS2-oQ](https://unsplash.com/photos/_kLATTS2-oQ) | 2560×1440 | making — draping |
| `coat-and-shades` | [mojtaba mosayebzadeh](https://unsplash.com/@mojiw) | [MsAXaqPPg1A](https://unsplash.com/photos/MsAXaqPPg1A) | 2560×2048 | editorial — outerwear |
| `red-raincoat` | [Vidar Nordli-Mathisen](https://unsplash.com/@vidarnm) | [igKNVDVsBpA](https://unsplash.com/photos/igKNVDVsBpA) | 2560×1805 | motion — weather |
| `black-silhouette` | [Malicki M Beser](https://unsplash.com/@themalicki) | [PKMvkg7vnUo](https://unsplash.com/photos/PKMvkg7vnUo) | 2560×1920 | editorial — silhouette (cut-out for Mist surfaces) |
