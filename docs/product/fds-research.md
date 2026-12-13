# Fashion Design System: professional tools, briefly

Owner: `atelier-product` · 13 Dec 2026 · FDS brief §04 · Decision D-023. Licences were checked on 13 Dec 2026 at the
source named in each row: the repository's licence file or API, or the vendor's pricing page.

| Tool | What it does | Approach | Licence (verified) | Maintained? | Usable by us now? |
|---|---|---|---|---|---|
| **CLO 3D** | 2D patterns sewn and draped on an avatar; fit, tech packs; GLB/OBJ/FBX export | Pattern + cloth simulation | Proprietary subscription: monthly, annual, enterprise, free trial (clo3d.com/en/pricing) | Yes, commercial | As a **source**: designers export GLB and bring it in with Import 3D |
| **Marvelous Designer** | Same pattern-and-drape engine family as CLO, aimed at games and film | Pattern + cloth simulation | Proprietary subscription (marvelousdesigner.com/pricing) | Yes | As a source (GLB export → Import 3D) |
| **Browzwear** (VStitcher) | Apparel design and development, fit, true-to-life fabrics | Pattern + cloth simulation | Proprietary, enterprise; demo and plans through sales (browzwear.com) | Yes | As a source (export → Import 3D) |
| **Style3D** | 3D garment design with AI tools, cloud workflow | Pattern + cloth simulation | Proprietary; demo through sales (style3d.com) | Yes | As a source (export → Import 3D) |
| **CLO-SET** | Cloud space to share, review and comment on CLO garments | Collaboration and review layer (no authoring) | Proprietary SaaS, pricing and enterprise plans (clo-set.com) | Yes | No integration. It is the closest analogue to our review and versions layer, so we use it as a reference |
| **Adobe Substance 3D** | Procedural and scanned materials; fabric textures | Procedural materials | Proprietary, Adobe subscription plans (adobe.com/products/substance3d/plans.html) | Yes | Only as textures whose own licence allows; no runtime use |
| **Blender** | General 3D suite: modelling, cloth sim, rendering, GLB export | General 3D + physics simulation | GNU GPL; source files are `GPL-2.0-or-later` (COPYING and SPDX headers, github.com/blender/blender) | Yes (pushed 12 Dec 2026) | As a source and for preparing assets; not embeddable in our web app |
| **Spline** | 3D scenes designed and shared in the browser | General interactive 3D editor (no garments) | Proprietary SaaS, free plan + paid monthly/annual (spline.design/pricing) | Yes | No. A reference for editing 3D in the browser |
| **Seamly2D** | Parametric pattern-making CAD: 2D patterns from measurements and formulas | Parametric 2D patterns | **GPL-3.0** (github.com/FashionFreedom/Seamly2D) | Yes (pushed 12 Dec 2026) | Not as code: desktop C++/Qt, and GPL-3.0 copyleft. A reference for measurement-driven design |
| **FreeSewing** | Open-source sewing patterns from body measurements, as JavaScript; SVG output | Parametric 2D patterns as code | **MIT** (LICENSE in the monorepo; `@freesewing/core` 4.10.2 is MIT) | Yes, on Codeberg (updated 13 Dec 2026); the GitHub repo is archived | Technically yes (MIT, JS), but our MVP makes 3D from a spec without patterns. A candidate for a later "export a sewing pattern" path |
| **GarmentCode** | Research framework (ETH Zürich, 2023): programmable parametric sewing patterns; drape through NVIDIA Warp | Pattern-based: program → 2D pattern → simulated 3D | **MIT** (github.com/maria-korosteleva/GarmentCode) | Research code (last push 29 Jun 2025) | Not in a browser MVP: Python plus GPU simulation (D-023). The future pattern-based path |

**What we take from them:**
1. The industry authors garments with patterns and simulation (CLO, Marvelous, Browzwear, Style3D) and collaborates
   around those files (CLO-SET). ATELIER 3D is the collaboration and proof layer, plus a quick way to start: Import 3D
   takes their GLB exports, so no one has to leave their tool.
2. From parametric pattern tools (Seamly2D, FreeSewing, GarmentCode), we take one idea: describe a garment by named
   measurements and options, checked per garment type, as one source of truth. That is our `GarmentSpec`, which also
   draws the flats. We generate procedural 3D from it rather than patterns and simulation, and the product says so.
3. From material and browser tools (Substance, Spline), we take fabrics as physically based materials with real names,
   and editing directly on the real 3D garment in the browser, with immediate feedback.
