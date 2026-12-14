# ATELIER 3D launch film — storyboard, shot list and beat map

Owner: `atelier-film` · 14 Dec 2026 · Decisions D-film-1 … D-film-4 · Brief: `docs/brief/ATELIER-3D-film-brief.md`.

**One garment, cut to one track.** The film follows the presentation's chapan from a garment type to a verified line
in a portfolio, and every cut is placed on the music's own structure. 90.0 s, 1920×1080, 60 fps.

**Source of truth for timing:** `src/app/internal/film/lib/timeline.ts`. Every scene time (`M.*`) and every sound cue is
written in bars and beats there; the shot list below was generated from it (`film/out/cues.json`).

## Beat map

Track: **"Cat Walk", Arulo** (Mixkit, licence in `audio-licenses.md`). **130.00 BPM** (comb score 0.297 against 0.063 at
128 BPM), so 1 beat = 0.4615 s and 1 bar = 1.8462 s. **Bar 1 downbeat at 1.553 s** of the track.

How the downbeat was fixed: every section change of the track falls on the same beat phase of the 130 BPM grid. The table
below is the beat-level energy at those changes (`scripts/film-audio-analyze.mjs`; low band < 120 Hz, dB). The automatic
bar-phase vote tied on this track (179 against 178), so the downbeat is given with `--downbeat 1.553` and documented here.

| Track time | Change | Low band before → after |
|---|---|---|
| 14.476 s | bass enters (bar 8) | −38.7 → −20.4 |
| 29.245 s | **drop** (bar 16) | −18.3 → −11.5 |
| 58.784 s | break: kick out (bar 32) | −9.6 → −20.3 |
| 73.553 s | hats back (bar 40) | high band −42.6 → −36.8 |
| 88.322 s | **drop 2** (bar 48) | −31.0 → −11.7 |

**Film time = track time − 7.0915 s** (the film starts on the downbeat of track bar 4). Film time of bar *b* =
(*b* − 4) × 1.8462 s.

| Bars | Film | Section | What the film does there |
|---|---|---|---|
| 4–7 | 0:00.00–0:07.38 | intro (melodic, no kick) | brand: the real adras surface, the wordmark, "Creativity deserves more." |
| 8–15 | 0:07.38–0:22.15 | build (bass + hats) | start with an idea → the chapan's flat takes shape, cut to the beats |
| **16** | **0:22.15** | **DROP** | **the flat becomes the 3D garment** (the film's strongest moment) |
| 16–31 | 0:22.15–0:51.69 | drop A (fill at bar 24) | the studio, real alternatives, AI |
| 32–39 | 0:51.69–1:06.46 | break (melodic) | design together: V2, compare, review, approval |
| 40–47 | 1:06.46–1:21.23 | build 2 (hats) | proof: evidence, the portfolio, the phone |
| **48** | **1:21.23** | **DROP 2** | **the collection** → "Create. Collaborate. Prove." → the wordmark |
| 52 | 1:28.62 | ending | the music ends on bar 52's downbeat with an in-tempo echo tail; fade to black from 1:29.40 |

## Shot list

Sources: **cap** = fresh capture of the running product (`film/captures/ui/<name>`, 1440×900 @2× or phone 390 @3×,
`scripts/film-capture-ui.mjs`, on a disposable copy of the live data); **plate** = the real engine rendering a saved design
state (`film/plates/<id>`, `scripts/film-plates.mjs`); **flat** = the product's own `FlatSvg` of `drawFlat(spec)`.
Headlines are the founder's copy. Pointer, light sweeps, masks, grain and camera moves are the presentation layer.

### 1 · Brand — 0:00–0:07.4 (intro)
| Time | Shot | Source | Type | Sound |
|---|---|---|---|---|
| 0:00 | Macro of the chapan's adras, drifting close to the cloth, light sweep | plate `macro` (chapan V1) | — | swell (very low) |
| 0:01.85 | Official wordmark rises out of a mask | `Wordmark` (atelier-identity outlines) | ATELIER 3D | impact (wordmark) |
| 0:02.31 | | | GitHub for Fashion. | |
| 0:04.62 | | | **Creativity deserves more.** | |
| 0:07.14 | Whip pan out (directional blur) | | | whoosh |

### 2 · Start with an idea — 0:07.4–0:12.2 (build)
| Time | Shot | Source | Type | Sound |
|---|---|---|---|---|
| 0:07.38 | Create menu floats in (4 ways to start) | cap `a01-create-menu` | **Start with an idea.** · caption "Create a design · use a template · import 3D" | whoosh |
| 0:08.77 | Pointer → "Dizayn yaratish" | | | click |
| 0:09.69 | Zoom through into the builder: the type picker, push to the tiles | cap `a02`, `a03` (hover), `a04` (picked) | caption "Start from a garment type · no 3D model needed" | whoosh |
| 0:11.54 | Pointer clicks **Chopon**; pull back to the toile chapan in 3D | | | click |

### 3 · Give it form — 0:12.2–0:22.15 (build → drop)
| Time | Shot | Source | Type | Sound |
|---|---|---|---|---|
| 0:12.23 | The chapan's technical flat draws itself, then its toile | flat (preset: collarless, 115 cm) | caption "Technical flat · front · drawn from the garment spec" + live spec readout | |
| 0:12.92 | Anatomy callouts: BODY · SLEEVE · EDGE TRIM | flat region boxes | | |
| 0:14.77 | Collar card → **Tik yoqa**; the flat's collar re-draws (ember pulse) | cap `b04` → `b05` + flat (stand) | | click |
| 0:15.69–0:16.62 | Length slider dragged to **Tizzagacha**; the flat re-draws at every cm, 115 → 100 | cap `b07` → `b08` + flat (each length) | | click |
| 0:17.54 | Fabric rail → **Adras · Roʻyan va zaʼfaron**: the swatch flies onto the flat, adras spreads from the impact | cap `c06` → `c07` + flat (adras look) | | click + cloth |
| 0:19.38 | Edge trim → **Feruza** (teal): the trim recolours | cap `c03` → `c04` + flat (V1 look) | | click |
| 0:19.58 | | | | riser → drop |
| 0:20.31 | Save step: the product's own honesty line, then "3D kiyim yaratish" | cap `d01`, `d02` | | |
| 0:21.69 | Pointer presses **3D kiyim yaratish**; the flat moves to the registration and a light crosses it | flat at plate registration | | click |
| **0:22.15** | **DROP: the 3D chapan appears exactly on the flat** (frame 0 of the plate, same spec), soft bloom | plate `reveal` (chapan V1) | | impact (drop) |

### 4 · Your digital atelier — 0:22.15–0:38.8 (drop A)
| Time | Shot | Source | Type | Sound |
|---|---|---|---|---|
| 0:22.15–0:25.8 | Dolly zoom: long lens → three-quarter, garment keeps its size, slow orbit; type on both sides behind it | plate `reveal` (420 frames) | **Give it / form.** | |
| 0:25.85 | Pull back: the garment lands where the studio shows it, the studio opens around it | cap `e02-studio-v1` | | whoosh |
| 0:26.77 | The studio becomes a floating card; a real orbit plays in it | cap seq `e04-orbit` (120 real drag steps, blended) | **Your digital atelier.** | |
| 0:29.54 | Parts list macro → **Jiyak** selected: the trim outlined on the garment | cap `e03` → `g01` | caption "The real studio · every region named · the same garment" | click |
| 0:30.4 | The studio's three panels pulled apart in depth | cap `g01` (cut along its panels) | | |
| 0:31.38 | Contact sheet: five REAL pieces, each its 3D turntable over its flat lines, entering on the beats | plates `turn-*` (blended) + flats | **One spec. Flat and 3D.** · caption "Five pieces made in the builder · built by the parametric engine" | whoosh |

Pieces (left → right): Chapan · stand collar · atlas trim (V2) — Jacket · oversized · proposed by AI — Hoodie · atlas
sleeve stripes — Coat · lapels · coating wool — Nimcha · adras · atlas trim.

### 5 · Intelligence in every detail — 0:38.8–0:51.7 (drop A, second half)
| Time | Shot | Source | Type | Sound |
|---|---|---|---|---|
| 0:38.77 | One line typed into the real field (94 real keystrokes) | cap seq `m01-proposal-typing` | **Intelligence in every detail.** · caption "Describe a garment in one line" | |
| 0:40.15 | Pointer → "Dizayn taklif qilish"; running state | cap `m02`, `m03` | | click |
| 0:40.62 | The proposal: the jacket previewed in 3D + the proposal card (chips, region looks, notes, model/time line) | cap `m05`, `m04` | caption "A real proposal · the engine's options and library fabrics · kept by the designer" | |
| 0:42.46 | The Creative Director on V1: what it receives ("3 ta koʻrinish · V1") → "V1 ni koʻrib chiqish" → running | cap `f01`, `f02`, `f03` | caption "The AI receives three rendered views of V1" | click |
| 0:44.31 | The result: the trim proposal (now #4F8F8B → proposal #8C242B), Apply/Reject, the review | cap `f04` | caption "A real review of V1 · in Uzbek · a recommendation" | chime |
| 0:44.77 | **Readable beat**: the review paragraph, its model/time line and the honesty line, large | cap `f04` (macro, 2.6×) | caption "In English: the large adras motif suits the silhouette; for the front edge, try a trim closer to the pattern's colour" | |
| 0:46.62 | Pointer → "3D da solishtirish": the proposal previewed on the garment | cap `f05` | caption "The proposal previewed in 3D · not applied" | click |
| 0:48.92 | The designer decides: all fabrics → **Atlas · Anor**, the swatch flies to the trim | cap `g02` → `g03` | caption "The designer decides · edge trim → Atlas · Pomegranate" | click + cloth |

### 6 · Design together — 0:51.7–1:06.5 (break)
| Time | Shot | Source | Type | Sound |
|---|---|---|---|---|
| 0:51.69 | Save V2: what changed + the note written from the change list | cap `h01` | **Design together.** · caption "The note writes itself from the change list" | whoosh |
| 0:53.54 | Pointer → "V2 ni saqlash"; the garment flies into its new card under the studio viewport (V1 · V2 cards) | cap `h02` + plate `turn-chapanV2` | caption "V1 → V2 · each version keeps its author and its reason" | click |
| 0:55.38 | Compare V1 → V2: push in, the split dragged across the trim (146 real 3 px steps) | cap `i02` + seq `i05-split-drag` | caption "Compare V1 → V2 · what changed, who changed it, why" | |
| 0:59.08 | Request review: the invited art director is listed (slow push-in) | cap `j01` | caption "Request review · the collection's invited art director" | click |
| 1:00.92 | The art director's page: V1 → V2 and the decision; the summary appears left to right; slow push toward Approve | cap `k01`, `k02`, `k03` | caption "The art director reviews V1 → V2 and approves" | |
| 1:06.00 | Pointer → **Tasdiqlash** (Approve) | | | click |

### 7 · Turn creativity into experience — 1:06.5–1:21.2 (build 2)
| Time | Shot | Source | Type | Sound |
|---|---|---|---|---|
| 1:06.46 | Approved: the recorded evidence for the authors, light sweep | cap `k05-approved-clean` | **Turn creativity into experience.** · caption "Recorded evidence · for the authors of V2" | confirmation |
| 1:09.23 | Nilufar's portfolio: the verified counts | cap `l01-folio-top` | | whoosh |
| 1:10.2 | Scroll to the evidence, then a macro strip of the new item: Chopon · V2 · approved by Akmal Yunusov · his words · the skills it counts for | cap seq `l02`, cap `l03` | caption "The portfolio shows verified work · quoted from the approval" | |
| 1:13.85 | The desktop morphs into a phone; three phones: builder, portfolio scrolling, studio orbit | cap `p03`, seq `p09` (240 × 4 px), seq `p08` (90 drag steps, blended) | caption "The same product on a phone · builder · studio · portfolio" | zoom out |
| 1:18.66 | | | | riser → drop 2 |

### 8 · The collection — 1:21.2–1:30.0 (drop 2)
| Time | Shot | Source | Type | Sound |
|---|---|---|---|---|
| 1:21.23 | The five pieces rise into a line (shoulders on one rail, true relative lengths), light sweep | plates `turn-*` (blended) | caption "URBAN HERITAGE · demo collection · five pieces made in ATELIER 3D" | impact (drop 2) |
| 1:22.15 | Words on the beats | | **Create. Collaborate. Prove.** | |
| 1:24.92 | The line steps back and blurs; the wordmark rises | `Wordmark` | ATELIER 3D · GitHub for Fashion. · `newsworthy-cosmological-song.ngrok-free.dev` | final brand sound |
| 1:26.77 | Closing line | | "Product footage captured from the running build · demo personas · garments built by the parametric engine (one base size, procedural folds)" | |
| 1:28.62 | Music ends on the downbeat, echo tail | | | |
| 1:29.40–1:30.00 | Fade to black | | | |

## Re-rendering

```
# 1 · captures (disposable copy of the live data on :3014; never :3000/:3006)
node scripts/film-capture-ui.mjs http://localhost:3014 create studio ai trim v2 compare request approve approved folio proposal collection rail split phone phoneorbit phonescroll
node scripts/film-export-designs.mjs <copy>/db/atelier.sqlite
# 2 · engine plates and the composition (dev server: NEXT_DIST_DIR=.next-film PORT=3015 ATELIER_DATA_DIR=.data/film npm run dev)
node scripts/film-plates.mjs http://localhost:3015
node scripts/film-render.mjs http://localhost:3015 --stills 1329,2700            # check frames
node scripts/film-qa-text.mjs http://localhost:3015                              # headline hold times
# 3 · sound and picture
node scripts/film-render.mjs http://localhost:3015 --cues film/out/cues.json
node scripts/film-audio.mjs film/out/cues.json film/out/mix.wav
node scripts/film-render.mjs http://localhost:3015 --video film/out/picture-1080p60.mp4 --workers 4 --crf 16
ffmpeg -i film/out/picture-1080p60.mp4 -i film/out/mix.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 320k -movflags +faststart deliverables/ATELIER-3D-launch-film.mp4
```

The AI stages (`ai`, `proposal`) make real runs and refuse to run twice (`film/captures/state.json`); the captures are
not reproducible byte for byte without new AI runs.
