# Fashion Design System (FDS) — plan and ownership

Brief: `docs/brief/ATELIER-3D-fashion-design-system-brief.md`. Decision: D-023. Contracts (lead): `src/contracts/garment.ts`
(GarmentSpec, GARMENT_RULES, garmentIssues, normalizeGarmentSpec, regionsFor, GARMENT_REGIONS),
`src/contracts/garment-api.ts` (endpoints), `DesignState.garment` (design-state.ts).

## The three ways to start (one ecosystem)

| Method | Route | Result |
|---|---|---|
| Create a design (primary) | `/create` (`?brief=`, `?project=`) | spec → generated base (src/garment) → piece V1 with `state.garment` |
| Use a template | `/create?template=1` (also any `?garment=<libraryId>`) | library garment styled per part → V1 (D-022) |
| Import 3D | Create menu → pick/create a project → upload dialog (`/projects/<id>?upload=1`) | uploaded GLB → piece |

All three become a piece in a project: the same studio, versions, review, credits and folio evidence.

## Owners

| Owner | Scope |
|---|---|
| lead | contracts, `/create` design flow (type → design → materials → save; mounts the editor), integration, final verification + report |
| atelier-garment (new) | `src/garment/**`: buildGarment / garmentToGlb / buildGarmentGlb / drawFlat / measurementsFor / carryOverrides; `/internal/garment` harness |
| atelier-uiws | `src/features/garment-editor/**` (anatomy editor: interactive flat + region options + measure sliders + undo/redo; panel and sheet layouts) used by `/create` and by the studio's **Edit design** mode (regenerate via garment-assets, carry overrides, save a version); spec differences in compare |
| atelier-platform | `POST /api/projects/:id/garments`, `POST /api/projects/:id/garment-assets` (server builds with src/garment through uploadAsset), spec-aware "what changed" + credits, `create.creditDesign` |
| atelier-ai | `garment_proposal`: a description (+ optional reference image, + brief) → validated spec + region look from the library; Preview / Keep / Discard in the builder |
| atelier-components | `OptionTiles` (visual choices with SVG thumbnails + disabled reason), `MeasureSlider` (cm, named stops), `ViewSwitch` (Front · Back · 3D) |
| atelier-uipub | Create menu: Create a design · Use a template · Import 3D (+ New project); Import 3D picker; P1: the design specification page |
| atelier-identity | art direction: flats (strokes, fills, states), option tiles, the design builder; Uzbek textile direction for adras/atlas |
| atelier-product | `messages/*/garment.json` (anatomy glossary en/ru/uz), research table (`docs/product/fds-research.md`, short), URBAN HERITAGE flagship script, final report |
| atelier-qa | e2e for the three methods + spec persistence/regeneration/versions + mobile + generation performance |
| codex-assets | Uzbek textiles (adras, atlas: procedural ikat, own code), rib knit; engine checks for generated GLBs |

## Milestones
1. garment M1 (API works, simple geometry) → editor, builder and endpoints integrate against real output.
2. Create a design end-to-end: `/create` → V1 with `state.garment` → studio → Edit design → V2 → compare → review → folio.
3. Quality pass (garment M2, identity), textiles, AI proposal, mobile.
4. Verification (QA journeys desktop + phone) → technical report → only then presentation updates.
