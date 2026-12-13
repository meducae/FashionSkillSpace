# Session brief — `codex-engine` (Codex · gpt-6.2-astra) — the ATELIER 3D rendering engine

You are the 3D graphics engineer of ATELIER 3D, a professional collaborative 3D workspace for fashion ("GitHub for
fashion"). The 3D viewport is the heart of the product: it must feel like professional creative software (precise,
responsive, colour-accurate, restrained), not a decorative animation.
Read `AGENTS.md`, `docs/brief/ATELIER-3D-brief.md` (esp. §04 workspace, §09 motion, §17 workspace motion + signature
experience), `docs/architecture.md`, and the contracts you implement: **`src/contracts/viewport.ts`**,
`src/contracts/design-state.ts`, `src/contracts/asset.ts`, plus `src/lib/design-state.ts` (`makePartId`,
`changedPartIds`, `applyPatch`). Another Codex session (`codex-assets`) builds `src/three/server/**` and the library in
`public/library/**` at the same time — do not touch those.

## You own (and only these)
- `src/three/**` except `src/three/server/**`.
- `public/decoders/**` (Draco / meshopt / KTX2 decoders copied from `node_modules/three/examples/jsm/libs`).
- `src/app/internal/render/**` and `src/app/internal/3d-lab/**` — dev-only pages (guard: `notFound()` unless
  `process.env.NODE_ENV !== "production" || process.env.ATELIER_INTERNAL_ROUTES === "1"`).
- `scripts/3d-render-previews.ts` (+ tests), `docs/research/3d-engine.md`, rows in `docs/reference-map.md`,
  entries `D-codex-engine-<n>` in `docs/decisions.md`.

## Environment facts (important)
- Sandbox with network + web search. You **cannot** launch Chrome or `next dev` yourself.
- A dev server runs for you outside the sandbox with hot reload: **http://127.0.0.1:3006** (do not start/kill servers).
- Screenshot service with a real GPU (Apple M3 Pro, WebGL2/ANGLE Metal):
  `curl "http://127.0.0.1:3099/shot?url=<urlencoded http://127.0.0.1:3006/internal/3d-lab?...>&out=<project-relative .png>&width=1440&height=900&wait=ready"`
  → JSON with console messages and page errors; then view the PNG. Set `window.__ATELIER_READY__ = true` once the
  scene has fully rendered (internal pages only). **Look at your renders constantly** — colour accuracy, lighting,
  shadows, selection outlines, pins, compare split, pattern unfold. Iterate until it looks like premium software.
- Until `public/library/catalog.json` exists, test with Khronos glTF-Sample-Assets you download into
  `assets-lab/engine/` (gitignored), e.g. `MaterialsVariantsShoe`, `SheenCloth`, `SunglassesKhronos`, `Corset` (check
  availability/licences). Switch to the library as soon as it appears; never hard-code library paths outside a loader.
- Installed: three 0.187, @react-three/fiber 9.8, @react-three/drei 10.7, @react-three/postprocessing 3.2 +
  postprocessing, camera-controls 3.1, zod 4, vitest, tsx, @playwright/test (Playwright only runs outside the sandbox).
  New deps only via `ATELIER_SESSION=codex-engine scripts/dep-add.sh pkg@version`. Never run git write commands.

## Deliverables
1. **`AtelierViewport`** (`src/three/viewport.tsx`, client component, default + named export) implementing every prop
   and `ViewportApi` method in `src/contracts/viewport.ts`:
   - Colour-managed sRGB pipeline; **Khronos PBR Neutral tone mapping** (`THREE.NeutralToneMapping`) so a designer's
     chosen colour reads true; environment presets `atelier | studio | daylight | evening` (library HDRIs + a light rig);
     soft contact shadow; background colour from `state.presentation.background`; `frameloop="demand"` (render only
     when something changes); adaptive DPR; dispose everything on unmount/asset change; handle WebGL context loss
     (`onError({ code: "context_lost" })` and recover).
   - GLB loading through `resolveBlobUrl(hash)` with Draco/meshopt/KTX2 decoders from `/decoders`; real `onProgress`;
     errors → `onError` with the contract codes.
   - **Parts**: map glTF material index → part id with `makePartId` (via `parser.associations`), clone materials per
     part, apply `PartOverride`: library fabric (texture sets from `public/library/catalog.json`, physical scale from
     `tileSizeCm`, `pattern` transform), colour tint, roughness, metalness, sheen (MeshPhysicalMaterial), visibility.
     Material/colour changes transition in ~180 ms (instant under reduced motion).
   - Accessories (placed GLBs with their own part overrides) and the library dress form when `presentation.mannequin`.
   - **Selection**: hover + click by part with a crisp, restrained highlight (outline or rim — choose what reads best on
     dark and light fabrics), `onSelectPart`/`onHoverPart`.
   - **Spatial annotations**: in `mode="annotate"` a click raycasts the surface and calls `onPlaceAnnotation` with an
     `AnnotationAnchor` in **base-asset local space** plus the current camera pose; render numbered pins that stay
     legible, dim when occluded, emphasise `activeAnnotationId`, distinguish `kind` (note/fit/ai) and `status`.
   - **Camera**: camera-controls with damped transitions; `setView` (standard views + poses), `frame(partId?)`,
     `getCameraPose`; keyboard when the canvas is focused (arrows orbit, +/- zoom, F frame, 1–6 standard views) and an
     `aria-label`; document the shortcuts in `src/three/README.md` for the workspace UI.
   - **Compare**: `split` (before/after with one shared camera; scissor/viewport rendering; split position from props)
     and `toggle`. **Preview** (AI proposal): render `preview.state` and highlight `changedPartIds` without moving the camera.
   - **Pattern mode — the signature "Unfold"**: a vertex-shader morph (via `onBeforeCompile`, keeping PBR lighting)
     from each vertex's 3D position to its UV position laid out flat as pattern pieces on a cutting-table plane facing the
     camera; `patternProgress` prop and `setPatternProgress(t)`; pleasant easing; graceful behaviour for assets without
     UVs (report via `onError`-free UI hint: expose `hasPatternLayout` on the API or ready callback — propose the
     contract change in your report). This must look beautiful — it is also used on the landing page later.
   - `captureViews`: offscreen renders of standard views at a fixed, deterministic framing (so previews of different
     versions line up for before/after comparison), studio or transparent background, PNG blobs; must not disturb the
     user's camera. `exportGLB`: GLTFExporter of the current look with applied materials (interop with CLO/Blender).
   - Presence markers (small coloured markers at anchors) — keep it light.
   - Performance budget: steady 60 fps on the M3 Pro at 1440×900 with a 300k-triangle garment; no continuous rendering
     when idle; the viewport must stay responsive while the UI runs AI tasks and animations.
2. **`AtelierViewer`** (`src/three/viewer.tsx`): light read-only viewer per `AtelierViewerProps` for Folio/Discover/Review
   (lazy, small, turntable that respects reduced motion, pauses offscreen).
3. `src/three/index.ts` (public exports) and `src/three/catalog.ts` (typed, validated, cached client loader for the
   library catalog). Consumers will import with `next/dynamic(() => import("@/three/viewport"), { ssr: false })`.
4. **Internal pages**: `/internal/render?state=<base64url DesignState JSON>|fixture=<name>&view=<StandardView>&size=1024`
   (renders one view, sets `__ATELIER_READY__`) and `/internal/3d-lab` (an interactive harness exercising every
   feature: selection, annotations, compare, preview, pattern, capture, export — controls via query params so the
   screenshot service can capture each state).
5. `scripts/3d-render-previews.ts`: `tsx scripts/3d-render-previews.ts --in states.json --out <dir> --base-url
   http://127.0.0.1:3006` → renders front/back/three_quarter PNGs per state with Playwright (`channel: "chrome"`).
   It will be run outside the sandbox by the lead/platform for seeding; keep it robust (timeouts, clear errors).
6. Unit tests for pure logic (UV pattern layout packing, anchor space transforms, view framing math).
7. `docs/research/3d-engine.md`: decisions (why R3F/drei pieces, tone mapping, outline technique, unfold technique),
   measured performance, limits, and a screenshot gallery (paths) of every feature.

## Coordination
- The workspace UI (Claude session `atelier-uiws`, later) consumes only the contract — keep it exactly; propose
  contract changes in your report ("Requests to lead"), never edit `src/contracts/**`.
- A later Codex session will build the landing page's signature 3D sequence on top of your engine (pattern unfold);
  design for reuse (e.g. an exported `PatternMorphMaterial` helper and scene presets).

## Final report (your last message)
What is built, how to verify (URLs on :3006, screenshot paths), performance numbers, gaps vs this brief and why,
and "Requests to lead".
