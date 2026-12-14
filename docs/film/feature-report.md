# ATELIER 3D launch film — feature report

Owner: `atelier-film` · 14 Dec 2026 · Film: `deliverables/ATELIER-3D-launch-film.mp4` (90.0 s, 1920×1080, 60 fps).
Shot list: `docs/film/storyboard.md`. Decisions: D-film-1 … D-film-4.

Everything the film shows of the product was captured on 14 Dec 2026 from the live build (`next start` of the live
dist dir), serving a disposable copy of the live data on :3014. Uzbek UI, demo personas. The 3D garments are the real
engine rendering the saved versions of the pieces made in that run. Below: each feature, where it appears, what the
picture is, and what the film deliberately does not claim.

## Features shown (time codes are film time)

| Feature (product) | Where | What the picture is | Accuracy notes |
|---|---|---|---|
| Ways to start: Create a design · Use a template · Import 3D · New project | 0:07.4 | the header Create menu (cap `a01`) | — |
| Garment types for Create a design (no 3D model needed) | 0:09.7 | the builder's type picker; Chopon picked (cap `a02`–`a04`) | 7 parametric types exist (tshirt, shirt, hoodie, jacket, coat, chapan, vest); six tiles are in frame |
| Technical flats from the GarmentSpec | 0:12.2–0:22.1 | the product's `FlatSvg` of `drawFlat(spec)`, with the builder's fabric mapping | called a technical flat on screen; never a pattern; no sewing-pattern generation exists and none is implied |
| Garment anatomy | 0:12.9 | callouts on the flat's real regions (body, sleeves, edge trim) | region boxes come from `drawFlat` |
| Shape options: collar and neckline | 0:14.8 | real option tiles (Yoqasiz → Tik yoqa) + the flat re-drawn with `neckline: "stand"` | — |
| Shape options: length with named stops | 0:15.7 | real slider card (115 → 100 cm, "Tizzagacha") + the flat re-drawn at every cm | the builder re-draws live while dragging; the film draws the same specs |
| Fabric per region: Adras · Madder & saffron (whole garment) | 0:17.5 | real fabric rail at the Uzbek textiles + the flat dressed with the fabric's albedo at its real tile size | adras/atlas are our own procedural ikat (licence Original) |
| Edge trim colour (Feruza) | 0:19.4 | real region chips + colour row | — |
| Save step, Create 3D garment, the product's honesty line | 0:20.3 | real save step: "bitta bazaviy oʻlchamdagi (uniseks M) parametrik 3D kiyim, burmalar chizilgan, simulyatsiya qilinmagan" | create → studio V1 took 1.08 s in this run |
| **Garment → 3D** | **0:22.15** | the flat registered on frame 0 of an engine plate of the saved V1 (same spec), then a dolly zoom | parametric construction from the spec; not AI 3D; folds are procedural; one base size; the film morphs nothing the engine did not build |
| The studio: 3D viewport, real orbit | 0:25.9–0:29.5 | studio V1 + 120 real drag steps (cap `e02`, `e04`) | the thin outline during the orbit is the product's own hover highlight |
| Named regions / part selection | 0:29.5 | parts list → Jiyak selected, outlined on the garment (cap `e03` → `g01`) | — |
| Professional workspace (panels) | 0:30.4 | the same studio capture cut along its own panels, in depth | presentation only; no UI redrawn |
| **Design alternatives (real pieces)** | **0:31.4–0:38.4** | five pieces made in the builder in this run, each its 3D (engine plate of the saved V1/V2) over its flat | chapan V2 · jacket (AI proposal, kept) · hoodie · coat · nimcha; all built by the same engine on one base block |
| **AI garment proposal from one line** | **0:38.8–0:42.4** | the line typed into the real field; the real proposal (chips, region looks, notes, model/time line) and its 3D preview | real run, 15 s, gpt-6.2-astra; kept by the designer, then created as a piece |
| **AI Creative Director review** | **0:42.5–0:48.9** | what it receives ("3 ta koʻrinish · V1"), the running state, the result in Uzbek, a readable macro of the review, the proposal previewed in 3D | real run, 31 s, gpt-6.2-astra; shown as a recommendation: previewed, NOT applied; the English line is a translation of the review's gist |
| Designer's own material change | 0:48.9–0:51.7 | studio fabric grid → Atlas · Anor on the edge trim (cap `g02` → `g03`) | — |
| Versions: Save V2 with the note written from the change list | 0:51.7–0:54.4 | real save dialog (cap `h01`) | — |
| Version history | 0:54.5 | real timeline V1 · V2 (cap `h02`) | — |
| Compare V1 → V2 | 0:55.4–0:58.5 | real compare view, the split dragged in 146 real pointer steps; change list with who and why | — |
| Collaboration: review request to the invited art director | 0:59.1 | real request dialog (Akmal Yunusov · Art-direktor) | demo persona, invited in the demonstration project |
| Professional review and approval | 1:00.9–1:06.5 | the art director's real review page; summary written; Approve pressed | this approval happened in the capture run (demo persona) |
| Recorded evidence | 1:06.5 | real "Yozilgan dalillar" after approval | — |
| Portfolio: verified work, quoted approval, verified skills | 1:09.2–1:13.8 | Nilufar's real portfolio; scroll to the new verified item (Chopon · V2 · quote · skills) | seeded persona with the product's "Demo" marker |
| Mobile | 1:13.9–1:21.2 | real 390 px captures: builder (fabric), portfolio scroll (240 real steps), studio orbit (90 real drag steps) | phone frame is presentation only |
| The collection | 1:21.2 | the five pieces' engine plates on one rail | "URBAN HERITAGE · demo collection" is the demonstration project |

## Asked for by the brief, and how the film handles it

| Brief item | In the film? | Why / how |
|---|---|---|
| Sewing patterns / pattern alternatives (§7) | **No** | Not implemented. The film shows technical flats and calls them that; "pattern" appears nowhere on screen. |
| Garment-to-3D creation (§7) | Yes | real parametric construction from the spec, registered flat → 3D |
| Multiple design alternatives (§8) | Yes | five real pieces (same engine); plus the chapan's own variations (collar, length, fabric, trim) |
| Silhouette, collar, sleeves, pockets, closures (§7) | Partly | collar and length are shown being changed; pockets, zip, hood, lapels, stripes, side panels appear in the alternatives |
| Materials and textures (§9) | Yes | adras on the whole garment, teal trim, atlas trim; library fabrics on the alternatives |
| AI (§10) | Yes | two real runs, two features (proposal from text; Creative Director review); AI output shown as recommendations unless the product applied it |
| Version control, comparison (§11) | Yes | V2, timeline, compare |
| Collaboration and professional review (§11) | Yes | request → art director's approval (demo persona) |
| Professional profile from verified work (§11) | Yes | portfolio's verified item quoting the approval |
| Mobile (§12) | Yes | builder, studio, portfolio at 390 px |
| Physically accurate cloth simulation (§21) | **Not claimed** | folds are procedural; the closing line says so |
| Real-time co-editing (§21) | **Not claimed** | collaboration shown is request → review → approval |
| Manufacturing-ready output (§21) | **Not claimed** | one base size (unisex M), design measurements only (the save step's own honesty line is on screen) |
| Career / brand discovery (§18 scene 7) | Not shown | exists (briefs, talent search) but left out to keep one story in 90 s |

## Numbers on screen

Only numbers the product itself shows in the captured screens (version numbers, cm values, the AI model/time lines,
verified counts on the portfolio). The film adds no statistics. Measured in this run but not shown: create → studio
1.08 s; AI review 31 s wall clock; AI proposal 15 s.

## Licences of what is on screen

- Product UI, flats, engine, ikat textiles (adras/atlas): ours. Library fabrics: CC0 (Poly Haven, colormass / Rico
  Cilliers), as recorded in `public/library/catalog.json`.
- Fonts: Pliant, Onest, IBM Plex Mono subset (OFL-1.1, `src/styles/fonts`).
- Audio: `docs/film/audio-licenses.md`.

## QA of the delivered file (14 Dec 2026, `scripts/film-qa.mjs`, `scripts/film-qa-text.mjs`)

| Check | Result |
|---|---|
| Container / streams | MP4, faststart (moov before mdat); H.264 High, 1920×1080, 60 fps, 5,400 frames, yuv420p, BT.709 primaries/transfer/matrix, limited range, ~9 Mb/s; AAC-LC 48 kHz stereo 320 kb/s; 90.0 s (AAC priming: 90.005 s) |
| Loudness (encoded AAC) | −14.0 LUFS integrated, LRA 6 LU, true peak −1.7 dBTP, sample peak −1.85 dBFS, 0 clipped samples |
| Black frames | only the intended fade in (0.00–0.17 s) and fade out (89.85–89.98 s) |
| Static holds ≥ 1.5 s | none |
| Headlines readable ≥ 1.2 s at full opacity | all 11 (shortest 1.40 s) |
| Sync | the mix's low band jumps on the exact beats of the picture's drops (22.154 s and 81.231 s, frames 1329 and 4874); every SFX is placed by its measured onset/peak on its cue frame |
| Frames | one per second (`deliverables/ATELIER-3D-launch-film-contact-{1,2}.jpg`) and 8 fps strips across every transition (`film/out/qa/transitions/`) inspected |

Deliverables: `deliverables/ATELIER-3D-launch-film.mp4` (main), `…-no-music.mp4` (same picture; sound effects at exactly
the main mix's levels, no music), `…-thumbnail.jpg`, `…-contact-1.jpg` / `…-contact-2.jpg`, `…-rough-720p.mp4` (the
rough cut sent for the music check), and `deliverables/ATELIER-3D-launch-teaser-30s.mp4` (30.93 s, cut bar-aligned from
the same render by `scripts/film-teaser.mjs`: idea → flat → drop → studio → AI beat → approval/portfolio → end card;
−14.0 LUFS, true peak −4.1 dBTP, 0 clipped samples).
