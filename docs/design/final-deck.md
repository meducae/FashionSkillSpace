# Final deck: composition specs for slides 3, 4–6, 7 and 8 (identity → lead)

Stage 1920×1080: 1cqw = 19.2 px, stage height 56.25cqw. Margins 4.2cqw, kicker at top 3.4–4.4cqw. Keep the deck
grammar: `Label` kicker 1.1cqw; Pliant extra-bold display with tracking −0.02em; uz first and ru as `Second` (ink-3, about
0.7× size); hairlines `steel-2`, column rules `line-strong`; `Reveal` with EDITORIAL easing, 0.12–0.22 s staggers.
At most ONE ember accent per slide. The garment and the screens bring the colour. Reduced motion shows the final state.

## Slide 3 · What we built (30 s): "one spec → the flat and the 3D"

- **Signature zone** (y 6–41cqw):
  - Left, the chapan's REAL flat (`drawFlat` + `FlatSvg`, front): x 6–34cqw, y 7–39cqw, on the slide ground (no
    tile).
  - Centre, the literal GarmentSpec as a mono column (`font-mono` 0.9cqw ink-3, 6 lines): `chapan · 115 cm`,
    `ease 30 · flare 28`, `sleeve 68 × 22`, `wrap · split hem`, `adras · atlas trim`. It sits at x 36–46cqw,
    vertically centred, on one 1px steel-2 rule that runs flat → spec → 3D.
  - Right, the live 3D (`ViewerStage`, the same spec and fabrics): x 48–94cqw, y 5–41cqw, a slow turntable
    (20 s/turn).
- **Motion** (the honest move, ~3 s, then hold):
  1. 0–1.2 s: the flat draws itself (silhouette, then seams, by stroke-dashoffset) and the toile fades in.
  2. 1.2 s: the spec lines appear, 0.08 s apart.
  3. 1.6 s: the flat's regions take the real fabrics region by region (body, sleeves, trim, 0.12 s apart) as the 3D
     rises in wearing the same ones.
  - Caption under both, 1.15cqw ink-2: "One GarmentSpec draws the flat and builds the 3D."
- **Lifecycle band** (y 44–53cqw):
  - A 1px `line-strong` rule at y 46.6cqw (x 4.2 → 95.8), drawn left → right in 1.6 s, synced to step 1.
  - Six steps evenly spaced: Idea · Design · 3D · Collaboration · Review · Experience. Display 2cqw extra-bold, ru
    0.95cqw.
  - Three 1px steel-2 brackets above the rule, labelled in 1.05cqw ink-2 with ru in ink-3: **Fashion Creation
    Engine** (steps 1–3), **Collaborative Creative Workspace** (4–5), **Proof of Skill** (6).
  - The Creation Engine group sits in `ink` while the flat → 3D plays; the others are `ink-2`. No ember on this slide.

## Slides 4–6 · Live launchers, also the PDF fallback

- **Left column** (x 4.2–33cqw):
  - Step label: `Label` with "04 · LIVE".
  - Title: display 3.6cqw.
  - Two or three "what you'll see" lines: 1.15cqw ink-2, ru below.
  - The existing launch button.
- **Right** (x 37–95.8cqw), REAL screenshots, captured fresh from a production build (no Next dev "N", no
  half-loaded states):
  - Desktop (1440×900 @2×): 46cqw wide, ≈28.75cqw tall, top 7cqw. Corners `0.6cqw`, a 1px `line-strong`/40 % border,
    `shadow-float`.
  - Phone (390×844 @3×): 12.5cqw wide, overlapping the desktop's lower right by 3cqw, outside its edge. Corners
    1.6cqw, same border.
  - NO device mockups (no bezels, notches or laptops). Captions 0.8cqw ink-3: "Live · desktop" / "phone 390".
- **Motion:** the desktop rises 1.5cqw and fades in (0.6 s), the phone follows 0.15 s later. In the PDF, static.
- **One step per slide.** On slide 5 the desktop shot is Compare V1→V2. On slide 6 the phone shot is the portfolio.

## Slide 7 · Technology & differentiation (50 s)

- **Architecture** (y 7–30cqw), one horizontal pipeline on a 1px steel-2 rule at y 14cqw, with 8 nodes at x 4.2 →
  95.8 (~11.4cqw apart). Each node is a 0.45cqw dot, a name (1.15cqw ink) and a mono detail (0.8cqw ink-3). No boxes.
  1. **GarmentSpec** (`contracts/garment`)
  2. **Generator** (`src/garment` · browser + server · deterministic GLB)
  3. **Asset pipeline** (validate · content-hash)
  4. **DesignState** (parts · fabrics · spec)
  5. **3D engine** (three.js · Neutral tone mapping)
  6. **Versions** (content-hashed chain)
  7. **Review** (roles · criteria)
  8. **Evidence** (portfolio)
- **Grouping:** the same three brackets as slide 3, above the nodes (1–3 · 4–6 · 7–8), so the architecture IS the
  lifecycle.
- **AI lane** (y 22–29cqw), a 1px line in `--a-ai`:
  - "AI Creative Director", centred under nodes 4–7.
  - Three thin dashed inputs rise from DesignState, Review and the renders: "brief · notes · renders".
  - One solid return arrow to DesignState labelled "schema-checked proposal (Keep / Discard)".
  - The AI colour is the only colour on the diagram.
- **Motion:** the rule draws (2 s), nodes reveal along it, then the AI lane draws (1 s).
- **Measured numbers** (y 33–42cqw): 4–5 cells, display 3.4cqw extra-bold ink, label 1cqw ink-2 + ru, footnote 0.7cqw
  ink-3 giving the context ("production build, 14 Dec, MacBook M-series"). MEASURED ONLY: spec → GLB time, triangles of
  the chapan, Create → studio V1 seconds, AI review latency, regions or garment types. No "× faster than"
  comparisons.
- **Fair positioning strip** (y 45–53cqw), 4 columns, each a name (1.1cqw ink) plus one honest line (0.95cqw ink-2):
  - CLO 3D / Marvelous: pattern-accurate simulation, desktop, single user.
  - Figma / Miro: collaboration, no 3D garments.
  - GitHub: versioning for code.
  - **ATELIER 3D**: parametric garments + versioned review + verified portfolio, in the browser. Its column gets the
    slide's one ember top rule (1px).
  - Product writes the lines.

## Slide 8 · Business, impact & closing (40 s): the QR is on screen from the first second

- **Right column** (x 66–95.8cqw): QR 15cqw at top 6cqw, "Scan" 1.1cqw, the URL 1.15cqw, nowrap. As in the current
  slide 7.
- **Left, business** (x 4.2–60cqw):
  - Kicker.
  - Three segment columns (17cqw each, gap 2.3cqw, `line-strong` top rules): name in display 1.9cqw, need 1.15cqw
    ink-2, model 1.05cqw steel-2, ru lines 0.9cqw ink-3. Columns at y 8–25cqw.
  - Hypotheses note 0.9cqw ink-3.
  - Uzbekistan sentence at y 28–33cqw: 1.25cqw ink, ru below, source 0.75cqw.
- **Closing** (y 37–53cqw, left):
  - The three beats "Yarat. Hamkorlik qil. Isbotla." in display 4.6cqw, leading 0.95, ru `Second` 1.4cqw.
  - Wordmark 14cqw and the team (name 1.8cqw, members 1cqw) bottom-left.
- **Motion:** segments in 0.12 s steps, then Uzbekistan, then the closing beats LAST (0.15 s each), landing on the
  speaker's final words.

## Checks before the run

- ru and uz at 1920 and in the PDF: no wrapping into the next block.
- The QR scans from 4 m on the venue screen.
- Every number has a measurement line.
- Screenshots come from the production build with real demo data.
