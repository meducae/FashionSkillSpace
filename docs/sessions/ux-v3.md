# UX v3: simplify, recover the garment builder, full mobile (lead plan, 13 Dec 2026 ~20:15)

Brief (verbatim): `docs/brief/ATELIER-3D-ux-brief.md`. Decision: D-022. **Do not touch the presentation**
(`/presentation`, `/demo`, `src/features/presentation/**`) in this phase. The live demo on `:3000` and the public copy
on `:3010`/ngrok stay as they are until the lead re-syncs them at the end.

## Audit facts (lead, verified)

- **The "configure → create 3D" flow never existed as one flow.** Git history has no deleted builder. The pieces exist
  but are disconnected:
  - `CreatePieceDialog` (project page only): name, category, library garment or GLB upload, then the atelier. No
    configuration before creating.
  - The landing's "Change the cloth." band: fabric and palette preview on a garment. Local only, saves nothing.
  - Per-part fabric and colour, accessories and staging exist only inside the atelier.
  - `/internal/3d-lab` is a developer page.
- **The library supports** three garments: `shirt-classic` (body, collar, buttons, front panel, button detail),
  `trousers-wide` (body, button) and `dress-midi` (body, trim). It also has 14 fabrics, 3 accessories and 4 stagings.
- **Supported parameters:** per-part fabric and colour, accessories, staging. Geometry (silhouette, fit, sleeve, collar
  shape, length) is NOT parametric: the meshes are fixed templates. Never show those as controls.
- **The API** `createDesign` takes `{ title, category, assetId }` only, so V1 is always the template default.
- **Mobile:** no horizontal overflow at 390, but the atelier on phones is view-only ("built for larger screens").
  Phones cannot edit, save or request review.
- **Garment creation is 3 levels deep:** Studio → project → New piece dialog.

## Decisions (D-022)

1. **Create is a first-class action.**
   - A prominent **Create** button in the header (and the centre of the mobile bottom bar) opens: **Garment**
     (`/create`, the builder), **Project** and, for houses, **Brief**.
   - Empty states, the landing and Discover point to the same `/create`. One entry point, everywhere.
2. **Garment Builder at `/create`** (lead builds it).
   - Stages: **type** (visual cards: real renders of the 3 library garments) → **details** (garment anatomy: tap a
     region (collar, body, buttons…) to see only its fabric and colour; swatch rails; the brief palette when started
     from a brief; accessories) → **live 3D preview** all along (the real engine, local state) → **Create the piece**.
   - Create is a real operation: sign-in if needed, then choose or create the project, then `createDesign` with the
     configured state, so **V1 is exactly what was built**. Then the same piece opens in the 3D studio.
   - Honest copy: "Built on an ATELIER 3D pattern: your fabrics and colours applied." No claims of generating geometry.
   - Your own CLO/Marvelous file stays available as the second path ("Bring your own pattern").
3. **Navigation:** Discover (briefs, pieces, people, houses inside it) · Projects (today's `/studio` home) · Profile
   (Folio) + Create. Houses get Briefs and Talent instead of Projects. Mobile: a soft bottom bar, Discover · Projects ·
   **Create** · Profile, with safe-area insets.
4. **Studio:**
   - Basic first: rotate, select a part, colour, fabric, save, request review.
   - Advanced (finish, sheen, pattern placement, exposure, camera, garment file) moves behind "More" in context.
   - Fewer persistent icons, tooltips on all of them. Save state always visible.
   - **Phones get a real mobile studio:** full-bleed viewport, a floating bottom bar, and bottom sheets for parts,
     colour and fabric, AI, versions and notes. Save version, request review and notes work. Geometry and
     garment-file tools stay desktop-only, and the UI says so.
5. **Language of fashion, not Git.** Visible terms follow product's glossary (`docs/product/glossary.md`). The
   engineering names stay in code.

## Ownership (this phase)

| Owner | Delivers |
|---|---|
| lead | `/create` builder (`src/app/create/**`, `src/features/create/**`), D-022, glossary sign-off, coordination, final verification + report |
| uiws | Mobile studio (replace the view-only phone atelier); desktop studio simplification (basic/advanced, toolbar, panels, save state); glossary terms in the studio |
| uipub | Global IA + header + mobile bottom bar (with components' primitives); Create entry points on public pages; mobile pass of landing, Discover, briefs, houses, Folio, sign-in; public dead ends |
| platform | `createDesign` accepts an optional initial `state` (validated against the asset's manifest and library fabrics; V1 = configured); any API the builder or mobile studio needs; API-side dead ends |
| components | Primitives: BottomSheet (drag, snap points, focus trap, safe area, no gesture fight with the canvas), BottomNav, Stepper/stage header, SwatchRail (horizontal, 44 px targets), CreateMenu |
| product | First-time-user audit of every journey (dead ends, empty states, copy to cut), `docs/product/glossary.md` (UI words en/ru/uz), copy changes sent to owners |
| qa | Before/after mobile audit at 320/375/390/430/768/1024/1440/1920 (portrait + landscape); the 16-step journey (brief §17) desktop + mobile on a production build; click-through dead ends; measured before/after numbers |

Rules as before: own paths only; no writes to story data on `:3006`/`:3000` (QA's isolated server or your own data
dir); uz/ru/en; tokens only; tests next to code; report milestones to the lead.

## Open: library thumbnails (spec by identity, 13 Dec ~21:50; owner codex-assets, plus one lead change)

**Problem.** All 21 library thumbnails (`public/library/{models,materials}/*/thumbnail.webp`: 3 garments, 3 accessories,
1 dress form, 14 fabrics; 640², WebP) are opaque on light grey #CDD1D3. They are rendered with ACES at exposure 1.12 and
their own two lights (`src/app/internal/library/preview.tsx:48-70`). In the dark product (builder cards, swatch rails, the
studio's Accessories and fabric tiles, the landing band) they read as e-commerce cut-outs, and their colours don't match
the live viewer beside them. CSS can't fix an opaque ground, so this needs a re-render. No interim hacks.

**Spec.**
1. `preview.tsx` (codex-assets): the product viewer's look, on a transparent ground (design-system §11).
   - Renderer: `new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })`,
     `renderer.setClearColor(0x000000, 0)`, `scene.background = null`.
   - Tone: `renderer.toneMapping = T.NeutralToneMapping`, `renderer.toneMappingExposure = 1`,
     `renderer.outputColorSpace = T.SRGBColorSpace`.
   - Light: drop the two DirectionalLights and the HDR environment. Use the product rig from `@/three/studio`:
     `const envs = new Environments(renderer); scene.environment = await envs.get("atelier"); new LightRig(scene).apply("atelier");`
     This is the calibrated Workroom look (swatch ΔE00 1.58). Dispose `envs` in the cleanup.
   - Framing: keep the orthographic camera, yaw/pitch, the `.585` fit and 640×640.
   - Page: add `html,body{background:transparent!important}` to the `<style>` the component already injects.
2. Render service (lead, `scripts/lead-render-service.mjs`): add `omitBackground=1`, which passes
   `page.screenshot({ path, fullPage, omitBackground: true })`. Without it the screenshot flattens the transparent
   canvas onto the page colour.
3. `scripts/3d-build-catalog.ts` `publish()` (codex-assets): request with `omitBackground=1` and encode with
   `sharp(out).webp({ quality: 92, alphaQuality: 90, effort: 6 })` (sharp keeps alpha). The cache key hashes
   `preview.tsx`, so all 21 re-render.
4. UI: none required. The builder cards already sit on `bg-viewport`; the lead adds the §11 radial lift
   (`radial-gradient(ellipse 60% 55% at 50% 42%, var(--a-viewport-lift), transparent 72%)`). Swatch tiles sit on
   `--ui-tone-2`. On Mist the same files sit on #D3D9E0.

**Acceptance** (identity signs off):
- `sharp(file).metadata().hasAlpha === true` for all 21, and the four corner pixels have alpha 0.
- No grey fringe: composited on #1E2227, the semi-transparent edge pixels show no light halo at 200 %.
- Colour matches the viewer: shirt-classic's body in the thumbnail vs a Workroom viewer capture of the same default
  state, ΔE00 ≤ 5. Fabrics: the cloth's mid-tone vs the 3d-lab `action=swatch` capture, ΔE00 ≤ 5.
- Contact sheet: builder stages 1–2 at 390 and 1440, the studio's Accessories tab and the landing "Change the cloth"
  band show no grey squares.
