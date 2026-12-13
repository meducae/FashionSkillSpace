# Brief — `atelier-uiws` (Senior product designer-engineer · the professional workspace) — port 3001

Your job: the **Atelier** — a dense, desktop-first, professional creative workspace where the 3D viewport is the
primary focus (brief §04 workspace, §10 *Professional Workspace*, §17 *Professional Workspace Motion*) — plus the project
page and the sign-off review page. It must feel like Figma/Linear/Blender-grade software for fashion people.

## You own
`src/features/workspace/**`, `src/features/project/**`, `src/features/review/**`, `src/app/projects/**`,
`messages/*/{workspace,project,review}.json`.

## Dependencies (all being built in parallel — code against the contracts, integrate as they land)
- 3D: `AtelierViewport`/`AtelierViewer` from `@/three/viewport` / `@/three/viewer` (codex-engine) per
  `src/contracts/viewport.ts`, loaded with `next/dynamic(..., { ssr: false })`. Until it exists, use a clearly named
  dev stub inside `src/features/workspace/dev/` that implements the same props minimally; delete the stub when the
  engine lands (the lead will tell you). Library catalog: `public/library/catalog.json` (codex-assets).
- Data: server queries in `src/server/queries/*` (RSC) and `src/client/**` fetchers + `useProjectEvents`
  (atelier-platform). AI components from `src/features/ai/**` (atelier-ai). Primitives from `src/ui/**`
  (atelier-components) and icons from `src/icons` (atelier-identity). Ask owners for what you need; never edit theirs.
- Until primitives/icons exist, build structure and logic first; do not invent your own competing primitives.

## Deliverables
1. **Workspace** `/projects/[projectId]/atelier/[designId]` (wrap in `data-surface="atelier"`):
   - Top bar: project › piece breadcrumb, alternative switcher (Line + alternatives with kind), presence avatars,
     save state (draft saved / unsaved / saving / offline), **Save version**, **Request sign-off**, Export GLB.
   - Left: tool rail (Navigate V · Annotate N · Pattern view P · Compare C) + resizable panel with tabs:
     **Parts** (from the asset manifest; select ↔ viewport selection; visibility), **Look** (accessories), **Library**
     (fabrics with swatches, garments, accessories; search/filter by category).
   - Center: the viewport (largest area; nothing marketing-like anywhere in the workspace).
   - Right: resizable **Inspector** for the selected part (fabric picker, colour with ColorPicker + brand palette from
     the brief, finish sliders: roughness/sheen/metalness where meaningful, pattern scale/rotation/offset, visibility;
     presentation: environment, exposure, background, dress form) · **Notes** (pinned & general, numbered, threads,
     resolve, fit notes for the model role, click → fly to pin) · **AI** (`CreativeDirectorPanel`).
   - Bottom: **Version timeline** — filmstrip of versions with previews per lane (Line + alternatives), author avatar,
     origin marker (manual / AI proposal accepted / restore / adopt), approval marks; select two → **Compare**
     (viewport split/toggle + deterministic change list rendered in human terms with colour/fabric chips, who + why);
     restore; create alternative from any version; adopt (art director only).
   - Working state: local edits with undo/redo (⌘Z / ⇧⌘Z), debounced draft autosave, optimistic-concurrency conflict
     handling (409 → explain and offer "save as alternative").
   - Save version dialog: design note (+ AI change-note suggestion), credits (auto-suggested from who edited which
     parts in this session; editable co-authors with roles), previews captured with `api.captureViews()` and uploaded.
   - Keyboard: V N P C, ⌘S save, F frame, 1–6 views, [ and ] toggle panels, Esc deselect/close, ? shortcuts overlay.
   - Realtime: presence, live notes, "Aziz saved V7 · View" toasts, AI run progress; permission-aware UI (actions
     hidden or disabled with an explanation from `viewerCapabilities`).
   - Motion: restrained and meaningful — selection, material application, version switching, compare reveal, pins,
     approvals; no decorative animation; viewport stays responsive.
   - Narrow screens: a read-only viewer + notes with a clear message (desktop-first product).
2. **Project page** `/projects/[projectId]`: brief summary (if any), plan (milestones/tasks by role, from AI Project
   Architect), pieces (line previews), **credits masthead** (who did what, per role), members & roles, sign-off queue,
   activity feed, create piece (choose library garment or upload GLB/glTF with validation errors explained).
3. **Review page** `/projects/[projectId]/reviews/[reviewId]`: base vs proposed compare, change list, notes, criteria
   scoring from the brief, decision (approve / request changes / comment) with summary — and after approval, show
   exactly which evidence was recorded for whom.
Every view: loading/empty/error states; uz/ru/en strings; screenshots via the render service at 1440×900 and 1920×1080
reviewed critically before you report. Report milestones to the lead.
