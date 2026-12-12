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
