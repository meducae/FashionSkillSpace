# Fashion Design System: technical report (FDS brief §24)

Owner: `atelier-product` · 14 Dec 2026 · Decision D-023 · Status: **complete as of 14 Dec, ~04:00.** Only facts
checked in code, in a production build (QA's 14/14 run and product's rehearsal) or at a licence source appear here.

## 1. What existed before

- **Use a template (D-022, `/create?template=1`):** library fabrics and colours applied to three ATELIER 3D base garments
  (shirt, trousers, dress), then V1 in Studio.
- **Import 3D:** a GLB or glTF uploaded into a project.
- **Nothing could build a garment without a 3D model.** The library GLBs are split by material, not by construction.
  The shirt's sleeves belong to its body mesh; the trousers are body + button; the dress is body + trim. They cannot be
  reassembled from components (D-023 audit).

## 2. What we recovered

Both earlier paths stay, as two of the three ways to start: **Use a template** and **Import 3D** (Create menu).
Studio, versions, compare, review, credits and portfolio evidence are reused unchanged by created garments. A created
garment is a normal piece in a project.

## 3. What we added

- **`GarmentSpec`** (`src/contracts/garment.ts`). It covers:
  - 7 garment types: T-shirt, Shirt, Hoodie, Jacket, Coat, Chapan, Vest;
  - per-type rules (`GARMENT_RULES`), with ranges in cm on one base block (unisex M);
  - 9 incompatibility checks (`garmentIssues`) and `normalizeGarmentSpec`;
  - the regions a spec produces (`regionsFor`, 15 possible).
- **The generator** (`src/garment`, 13 files, about 3,500 lines of our own TypeScript, no third-party runtime
  dependency). The same code runs in the browser for the live preview and on the server for the saved asset. It turns
  a spec into named region meshes and a GLB with one material per region, and draws the 2D flats (front and back)
  from the same spec.
- **Create a design** (`/create`): garment type → Shape (zones: Body, Collar and neckline, Sleeves, Fastening,
  Pockets, Hem, Panels, with named measurement stops) and Fabric (per region) → Save. A live 3D view and the flats
  update as you design.
- **Persistence:** the spec lives in each version (`DesignState.garment`); fabrics and colours stay per part
  (`DesignState.parts`).
- **Edit design in Studio:** regenerate from a changed spec, carry each region's fabric by name, and save a version.
- **Vocabulary:** every option named in en/ru/uz (`messages/*/garment.json`, 129 keys).
- **Uzbek textiles in the fabric library:** Adras · Madder & saffron, Adras · Indigo night, and two Atlas weaves,
  made with our own procedural ikat code (codex-assets).

## 4. How garments are built

- One body block (unisex M, 96 cm chest) gets ease, length, flare and shoulder drop.
- Procedural modules attach at known points of that block: sleeve (length, width, cuff), neckline or collar (crew,
  V-neck, collarless, stand, shirt collar, hood, lapels), closure (zip, buttons, wrap), pockets, hem (straight,
  curved, rib band, side vents) and contrast panels (yoke, side panels, sleeve stripes, edge trim).
- Every region is its own mesh with pattern-like UVs in metres, written in a fixed order as one GLB material per
  region.
- The server builds the GLB through the normal asset pipeline (`uploadAsset`), so a created garment is a real project
  asset.
- Folds are procedural, not simulated. There is no grading and no cloth physics. Measurements are design
  measurements, not a production pattern, and the interface says so.

## 5. What each parameter changes

| Parameter | Geometry (3D) | Flats (2D) | Specification | Appearance |
|---|---|---|---|---|
| Type, body length, fit (ease), flare, shoulder drop | ✓ | ✓ | ✓ | |
| Neckline / collar, sleeve length and width, cuff, closure, hem, pockets | ✓ | ✓ | ✓ | |
| Panels (yoke, side, sleeve stripes, edge trim) | ✓ (each adds a region) | ✓ | ✓ | |
| Fabric, colour, finish per region | | | in the version's parts | ✓ |
| Scene, light, camera, accessories | | | | ✓ (presentation only) |

## 6. Open source

- **Used:** three.js, React Three Fiber and drei (the 3D view); glTF-Transform (the asset pipeline);
  gltf-validator (generator tests).
- **Not used as code:** Seamly2D (GPL-3.0), FreeSewing (MIT) and GarmentCode (MIT) are references only. The
  generator and the ikat textiles are our own code.
- Licences were checked at the source on 13 Dec 2026 (`docs/product/fds-research.md`).

## 7. Verified end to end

**QA: 14 of 14** (`e2e/fds.spec.ts`; production build, fresh seed, isolated server; `docs/qa/fds-verification.md`).
- **API:**
  - A spec creates V1 that is exactly the normalised spec, with exactly its regions.
  - An incompatible spec (a cuff on a sleeveless shirt) is refused with `cuff_without_sleeve`, and nothing is created.
  - A changed spec builds a new base, and the look carries over by region name.
  - Restoring V1 brings back its spec.
- **Review:** a created jacket goes through review and approval, which records `approved_version` evidence on the
  designer's portfolio.
- **UI, create:** create → Studio took 3.9 s on desktop and 7.4 s on a 390 px touch phone. Disabled options show
  their reason ("Cuffs need sleeves.").
- **UI, Studio:** the Design tab change → V2 → compare names the change ("Sleeve length: 62 cm · Long → 22 cm ·
  Short") → restore.
- **Create menu:** the three ways to start lead where they should.
- **AI proposal (QA):** checked with the labelled test double.
- **Phone performance:** server create (spec → GLB → V1) took 212 ms; Studio was ready in 724 ms; orbit frames p95
  18.0 ms; JS heap 17 MB.

**Product: the URBAN HERITAGE rehearsal** (`docs/product/fds-flagship.md`; production build, real UI, desktop 1440
and phone 390).
1. A new project, with an art director invited and accepted.
2. An oversized jacket with a dropped shoulder, stand collar, long wide sleeves, band cuffs, zip, welt pockets, yoke,
   side panels and sleeve stripes.
3. Dark denim, Adras · Madder & saffron on the yoke and side panels, an Ochre satin stripe, a Burgundy lining.
4. Create 3D garment → Studio in **3.6 s** (phone 3.5 s), with 11 named parts.
5. Design tab, Hip → Thigh: regenerated in **0.2 s** (phone 0.4 s); V2 saved with the note prefilled "Body length:
   68 cm · Hip → 80 cm · Thigh".
6. Compare shows the same change.
7. Review requested; the art director approves with a summary.
8. The designer's verified items go **2 → 3**: `approved_version`, quoting the art director, with skills Silhouette
   design and Colour direction.

No page errors, and no sideways scrolling on any phone screen.

**Studio fixes after the rehearsal** (uiws, verified in the browser):
- **Phone compare:** Versions sheet → Compare versions → pick two → the compare panel. At 390 px it showed "Collar and
  neckline: Shirt collar → Stand collar".
- **Own-colour fabrics:** chips for regions in such a fabric (adras) show the fabric itself, and the colour row is
  hidden.
- **Desktop compare:** the timeline has a visible "Compare…" with a hint for picking two versions. Shift-clicking two
  still works.

**AI garment proposal on the real model** (atelier-ai's server; `docs/ai-evaluation.md`):
- From text: run `air_00mxm40xqqu8bw69q0r35y`, 15.0 s, 0 repairs.
- From a sketch plus text: run `air_00mxm4aw7vjz918zys1c36`, 15.3 s. It read the hood, kangaroo pocket and rib cuffs
  from the sketch.

QA's end-to-end test of the same feature used the labelled test double.

**The live presentation segment with the real AI** (lead; production build on a copy of the live data):
- The 120 s slot ran in **111.8 s**.
- The Creative Director review started at 14.7 s and was read at 59.2 s, while the chapan in adras was created
  (Create 3D garment → Studio V1 in about 6 s).
- Slide 5 then showed the live V3 → V6 record. No problems.

## 8. Still incomplete

- **Studio part names for generated garments** use workroom words rather than the garment vocabulary. Uzbek shows
  "Sleeves" untranslated, and the edge trim reads «Hoshiya» where `garment.json` says «Jiyak». *With uiws.*
- **By design (said in the product):**
  - One base size (unisex M), no grading, no cloth simulation; folds are procedural.
  - Measurements are design measurements, not a production pattern.
  - The parametric engine covers seven upper-body types; dresses and trousers come from templates.
  - There is no sewing-pattern export (FreeSewing is the candidate).
- **Presentation note:** on the jacket the adras yoke sits on the back. Show it with Standard views → Back. A chapan
  in adras reads from the front.

## 9. How to test it by hand

1. `/signin` → **Enter as Nilufar** (demo access).
2. **Create** (header; on a phone, the centre of the bottom bar) → **Create a design** (`/create`) → Jacket → Shape
   (zones and stops) → Fabric (Whole garment, then regions) → Save → **Create 3D garment** → Studio on V1.
3. Studio **Design** tab → Body length → **Apply to the 3D garment** → **Save version**. Then the timeline's **Compare…**
   → pick V1 and V2 (or Shift-click two).
4. Project Team → **Invite** an art director. In a second browser, sign in as **Akmal** → Projects → **Accept**.
5. Back in Studio → **Request review**. As Akmal: Projects → the request → write a summary → **Approve**.
6. `/u/nilufar`: the newest verified item quotes the approval.
7. Other starts:
   - `/create?template=1` (Use a template);
   - Create → **Import 3D** → pick a project → upload dialog;
   - `/create?brief=b-tashkent-modernism&project=p-concrete-clay` (from a brief, with its palette).
8. Phone: repeat at 390 px. In the phone studio, Design is in the bottom bar, Compare is in Versions → **Compare
   versions**, and Request review is under More.
