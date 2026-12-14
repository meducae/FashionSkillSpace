# Final presentation: shared plan (lead, 13 Dec 2026)

Brief (verbatim): `docs/brief/ATELIER-3D-presentation-brief.md`. Decision: D-021 in `docs/decisions.md`.
Goal: judges *experience* ATELIER 3D in 5:00. The deck is a route in the real app, the demo is the real app, and
slide 5 shows the evidence the demo just created.

## Architecture (D-021)

- **`/presentation`** is public and needs no sign-in. It has 7 slides inside the app (same tokens, Pliant + Onest
  only, Motion + CSS). The 3D garments are the real engine (`AtelierViewer`, live turntable). There is no Reveal.js and
  no GSAP (D-015).
  - Authored on a 1920×1080 stage. The composition must be identical at 16:9 and safe at 16:10 (MacBook) and
    1280×720 (projector).
  - URL hash per slide (`#1`…`#7`), so a reload keeps the position.
  - Keys: → / Space / PageDown next · ← / PageUp previous (clickers send these) · Home / End · F fullscreen ·
    P presenter view.
  - Progress hairline. `prefers-reduced-motion` respected. Only the active slide mounts a WebGL viewer; the next one
    preloads.
- **Presenter view `/presentation/presenter`** (second window, on the laptop screen): current and next slide, speaker
  notes, slide timer and total timer against targets. It is synced with the audience window over
  `BroadcastChannel("atelier-presentation")` and can drive it (next / previous / demo step).
- **`/demo` + `/demo/step/[n]`** work only in demo mode (`ATELIER_DEMO_LOGIN=1`).
  - Step n signs in the right persona and redirects to the exact screen of the flagship story, all in ONE window.
    There is no window juggling and browser fullscreen persists.
  - `/demo` is the hub that lists the steps.
  - Sign-in on GET only for same-origin or typed navigation (`Sec-Fetch-Site`); otherwise show a confirm button.
- **Demo rail**: a quiet overlay that appears only on the demo path. It has step stops 1…n and
  "Back to presentation" (→ `/presentation#5`). It is honest: the audience sees that this is a guided path through
  the real app.
- **Signature moment (slide 4)**: the flagship garment on the slide is the live engine. The typography moves away, the
  garment settles into the studio viewport position, and "Enter the studio" navigates to the same piece in the real
  studio (client navigation, assets preloaded). The slide says plainly that what follows is the live product. After
  the demo, "Back to presentation" lands on slide 5.
- **Slide 5 evidence is live data**: a server read returns the newest approved contribution in the flagship project
  (before/after previews, what changed, reviewer, evidence weight, skill movement).
  - If the live step did not happen, it shows the seeded example, labelled as such. Nothing is invented.
- **Slide 7 QR**: a server-rendered SVG built from `PRESENTATION_URL` (env, defaults to `SITE_URL`) with `uqr`
  (MIT). The URL is the verified deployment (founder decision pending).
- **Fallbacks**:
  - **PDF**: each slide captured at 1920×1080 @2x and assembled with Playwright print; no new dependency.
  - **Recording**: a real demo recording (Playwright video of a real production run), labelled "Recording" if it is
    ever shown.
- **Reset**: `scripts/lead-live-demo.sh reset` restores the golden snapshot of the live demo data dir. It is limited
  to demo data and the snapshot is taken after the 3D previews render.

## Timing (hard cap 300 s; the script targets ≈283 s)

| Slide | Brief | Script target | Idea |
|---|---|---|---|
| 1 ATELIER 3D | 20 s | 18 s | GitHub for Fashion: brand, garment, one line |
| 2 Experience paradox | 40 s | 36 s | no experience → no job → no experience; the 72% claim, scoped and sourced |
| 3 Solution | 30 s | 27 s | Education → Collaborative creation → Verified experience → Employment |
| 4 Live demo | 120 s | 120 s | 11 real steps, one continuous story (product choreographs) |
| 5 Proof of Skill | 30 s | 27 s | work → versions → review → verified contribution (live data) |
| 6 Business & impact | 40 s | 37 s | professionals · universities · brands; hypotheses marked as hypotheses |
| 7 Create what's next | 20 s | 18 s | Create. Collaborate. Prove. URL + QR + team |

The demo's 11 steps run in 120 s: brand challenge → brief → team → studio → modify the garment → REAL AI feedback
(start it early so its latency overlaps other steps) → save a version → compare → review and approve → Folio
evidence → the house's talent discovery.

## Status (13 Dec, 17:30)

The founder closed the build sessions at ~16:40, so the lead implements this plan directly, with 3D through Codex.
The ownership table below is kept for when sessions return.

Done:
- the deck (`src/features/presentation/**`, `src/app/presentation/**`);
- `/demo` and `/demo/step/[step]`;
- the demo rail;
- the presenter view;
- en/ru/uz copy;
- the speaker script (`docs/product/presentation-script.md`);
- `snapshot`/`reset` in `scripts/lead-live-demo.sh`.

Pending:
- the founder's answers: language, team, deployment URL, date;
- Codex task 5, then the seeded previews;
- the golden snapshot;
- a real rehearsal run and its recording;
- the PDF.

## Ownership (new paths)

| Owner | Delivers |
|---|---|
| product | `docs/product/presentation-script.md`: the 283 s speaker script with exact timings, per-slide copy and notes, the 120 s demo choreography, the verified 72 % source (scope kept, discreet source line), business-model hypotheses, the Uzbekistan value line (only attributed organizer facts). Language per the founder. |
| identity | `docs/design/presentation-art-direction.md`: per-slide composition at 1920×1080, type sizes readable from distance, real render/photo selection, grain, motion spec, steel-blue use. Research rows in `docs/reference-map.md` (the brief's §04 list, briefly). |
| uipub | `src/app/presentation/**` (slides), `src/features/presentation/slides/**`, `messages/*/presentation.json`: the signature moment, the slide 5 live-evidence UI, the slide 7 QR. |
| components | `src/features/presentation/deck/**` (deck shell: keys, hash, progress, fullscreen, presenter view, timers, BroadcastChannel) and `src/features/presentation/demo-rail/**`. |
| platform | `src/app/demo/**` (hub + step routes), `src/server/read/presentation.ts` (slide 5 read), `PRESENTATION_URL` in env, deployment readiness after the founder decides. |
| uiws | Studio readiness on the demo path: preload the flagship garment, every step snappy, compare ready, demo-rail mount in the studio shell, persistence after each step. |
| ai | Live AI on stage: measure creative-review latency on the flagship piece (p50/p95, ≤3 runs), cut it (effort, context, proposal count), honest progress, quota plan. |
| qa | Rehearsal automation: presentation + demo on a production build at 1920×1080 with per-step timing and persistence checks; slide fit/readability at 1920×1080, 1440×900 and 1280×720; QR decode; PDF; the real recording; keyboard; reduced motion. |
| lead | Brief, D-021, `uqr`, golden snapshot + reset, deployment, final verification, commits. |
| Codex (16:52) | Fabric realism, transparent previews with a contact shadow, light pool, accessory weight, then 3D previews for every seeded version (needed for real renders on the slides). |

Rules as always: own paths only; demo-story data on :3006 and :3000 is read-only for sessions; writes go to QA's
isolated server or a scratch data dir. No hard-coded strings; uz/ru/en.
