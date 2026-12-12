# Session brief — `codex-landing` (Codex · gpt-6.2-astra) — the signature sequence "From image to atelier" (PENDING REVISION for redesign v2 — the lead rewrites the beats after identity publishes v2; do not launch from this version)

You build ATELIER 3D's signature experience: on the landing page, a fashion garment begins as an editorial
photograph, dissolves the way ikat dissolves (abr — the "cloud", ikat's feathered resist-dyed edge), resolves into its
flat pattern pieces, sews itself into a 3D garment on a dress form, and becomes the interactive atelier. The user moves
from observing fashion to making it. Read `AGENTS.md`, `docs/brief/ATELIER-3D-brief.md` (§09 motion, §17 *Signature
Experience*), `docs/design-system.md`, and the full art-direction spec in **`docs/research/design-references.md` §6**
(by atelier-identity). Build on the engine from `codex-engine` (`src/three/**`, esp. the pattern "Unfold" morph) and the
library from `codex-assets` (`public/library/catalog.json`, incl. the CC0 ikat fabric).

## Contract (exact)
`src/contracts/viewport.ts` → `LandingSequenceProps { progress: number; reducedMotion: boolean; garmentId?: string;
onReady?: () => void; className?: string }`. Export `default function LandingSequence(props)` from
`src/three/landing/index.tsx` (client component). The landing page (atelier-uipub) owns the sticky scroll section
(~450–500 svh desktop, ~300 svh mobile) and passes ONE `progress` (0→1) from Motion `useScroll`. **No GSAP** (D-015).

## You own
`src/three/landing/**`, `src/app/internal/landing-lab/**` (dev-only harness with a progress slider and query
`?progress=0..1`, guarded like the other internal pages), `docs/research/3d-landing.md`, `D-codex-landing-<n>` entries.
Do not edit `src/three/**` outside `landing/` — if you need an engine export (e.g. the pattern-morph material), use what
`codex-engine` exports or describe the request in your final report.

## The five beats (progress ranges are guidance — tune by eye)
1. **Observe (0–0.15):** paper page, the CC0 Met ikat robe photograph (`public/images/images.json`, role "hero"),
   mono caption. (The page renders the photo/caption; your canvas can start transparent.)
2. **Abr (0.15–0.35):** the photograph dissolves into an ordered ink-on-paper dither — Paper Shaders `ImageDithering`
   (`@paper-design/shaders-react`, Apache-2.0, installed): image = the robe, colorBack #f3f1ec, colorFront #141312,
   type 8x8, size scrubbed 1→6 px.
3. **Construction (0.35–0.60):** the dots resolve into the flat pattern pieces of the garment (back, fronts, sleeves,
   collar band) drawn as chalk-blue (#2546c9) construction lines with notches and grain lines, then filled with the CC0
   ikat fabric. Unmount the dither canvas after this beat (never hold two WebGL contexts for long).
4. **Sewn (0.60–0.85):** the pieces fold into 3D and close on the dress form (the engine's UV→3D pattern morph, or
   piece-wise transforms + crossfade). The background moves from paper to studio grey (`--a-viewport` #2a2a2a):
   entering the studio.
5. **Atelier (0.85–1.0):** atelier chrome draws in around the garment (tool rail, inspector, filmstrip V01…V07 with the
   madder line), the garment becomes orbitable, `onReady` fires. No fake data: any names/versions shown are labelled
   demo content or come from props.

## Constraints
DPR ≤ 1.5; pause when off-screen; preload the GLB during beats 1–2; 60 fps on the M3 Pro; no layout shift.
`reducedMotion` or no WebGL → three stills (photo · flat pieces as SVG · final render) with captions; mobile shows beats
1, 3 and 5. Respect the design tokens; type and colours from `docs/design-system.md`.

## Environment
Same as the other Codex sessions: sandbox with network; shared dev server **http://127.0.0.1:3006** (outside the
sandbox, hot reload); screenshot service **http://127.0.0.1:3099/shot** (use `?progress=` on your lab page to capture
each beat and LOOK at every frame). Deps only via `ATELIER_SESSION=codex-landing scripts/dep-add.sh`. No git writes.

## Final report
What is built, screenshots of each beat (paths), performance numbers, fallbacks verified, gaps, "Requests to lead".
