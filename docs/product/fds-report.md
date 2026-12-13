# Fashion Design System: technical report (FDS brief §24)

Owner: `atelier-product` · 14 Dec 2026 · Decision D-023 · Status: **draft; sections 7–9 are filled from the
URBAN HERITAGE rehearsal.** Only facts checked in code, in a production build or at a licence source appear here.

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

*Filled from the URBAN HERITAGE rehearsal (desktop + 390 px).*

## 8. Still incomplete

*Filled after the rehearsal.*

## 9. How to test it by hand

*Final routes after the rehearsal.*
