# Design references — what was inspected and what ATELIER takes from it (atelier-identity)

Status: **M1 (fashion references and galleries)** and **M2 (component, motion and shader libraries + signature
sequence)** done, 2026-12-13. M1 was inspected live in Chrome (chrome-devtools) and with HTTP checks. For M2,
licences were read from the actual LICENSE files (GitHub API, npm, node_modules) and component lists from the
repos.
Rule: only resources actually inspected are listed. Everything else is in "Not accessible / not inspected".

## 1. Fashion case studies (brief §17) — all five Monogrid pages inspected

| Case study | What was there (observed) | Principle for ATELIER | Do not copy |
|---|---|---|---|
| Prada — Palazzo Prada Galleria website (2026) | Black page, Helvetica Neue with a Space Mono label system, {braced} section titles, two-column text. The building is shown as an **untextured grey "clay" 3D model**, and images resolve from a **pixel mosaic** to sharp. WebGL, custom CMS, modular per-floor content. | 3D is presented as *material and structure first* (clay), with detail revealed progressively. Our pattern view and "editorial image → pattern → 3D" sequence use the same idea of revealing construction. | The black-everything site, the brace motif, the green mono UI |
| Miu Miu — Manifeste Wardrobe (2026) | A digital **moodboard**: users place and rotate product "stickers" on campaign backgrounds; editorial tone, but every piece links to its product page. Mobile-first. | Editorial and functional can be the same object: a styled look in ATELIER (Look panel) should feel like a moodboard while staying a real, versioned asset. | Sticker collage aesthetics |
| Gucci — La Famiglia: Mystery Unfolds (2026) | Narrative investigation with nine AI characters (Gemini, LLM orchestration), "turns storytelling into participation". | AI as a *character with a role and constraints*, not a chatbot. ATELIER's AI Creative Director has a defined role and output schema, and its observations are pinned to garment parts. | Conversational-game framing |
| Vogue — Voguerama (2022) | Physical installation: anamorphic 3D environments and avatars wearing designers' creations (CGI video). | Fashion presentation is spatial and staged. The 3D atelier needs presentation tools (light, camera, environment) as first-class, credited work (photographer role). | Spectacle CGI for its own sake |
| Istituto Marangoni — I AM AI (2023) | Student digital collections from seven campuses shown in an AI-generated metaverse; ChatGPT, Midjourney and Stable Diffusion for environments. | Education → showcase is a real need (our Folio). But here AI generated the *setting*, not the evidence of skill — ATELIER keeps authorship explicit. | AI-generated environments presented as craft |

Cross-cutting observations:
- All five pages use an extremely reduced type system: one grotesk plus one mono.
- Reveals are **progressive (pixel or blur to sharp)**, never a fade of the whole page.
- Credits are always listed per role at the end of each case study, the same masthead logic ATELIER uses for
  attribution (architecture §1.3).

## 2. Galleries

| Gallery | Access (2026-12-13) | What was seen |
|---|---|---|
| Awwwards — Fashion category | Accessible without login (cookie notice only); 3,424 fashion sites | Listed: Thebe Magugu, Cartier "Into the Wild", Davaris Textiles, Selva del Rey ("The art of *presence*"), Sease, Atticus Finch Clothing, Seed Jewelry. **Dominant pattern: large serif headline with one italic word on a dark photo.** This is now a cliché, so ATELIER restricts italic to meaningful words (design-system §4). |
| Godly | HTTP 200 (title "Recent — Design Inspiration"); not browsed further | — |
| Layers | HTTP 200 ("Layers — A home for designers"); not browsed further | — |
| Mobbin | HTTP 200; app screens require login | — |
| Savee | HTTP 200 shell; content requires login | — |
| Land-book | **Blocked** (HTTP 403, bot challenge) | — |

## 3. Professional tools

Not re-inspected in this session. The workspace rules in `docs/design-system.md` §6–8 draw on the conventions of
Figma, Blender, Linear and Adobe tools that the brief cites, and are stated there as our own rules:
- neutral chrome around colour-critical content
- hairline panel separation instead of cards
- blue as the interaction colour
- dense 11–13 px UI text
- keyboard-first tools with visible shortcuts

We do not cite specific sources for them here.

## 4. Own specimens (decision evidence)

`design-specimens/`:
- `serifs.jpg`: seven display serifs in Latin, Cyrillic and Uzbek.
- `sans.jpg`: eight UI sans faces on paper and studio. Shows the IBM Plex Sans ʻ defect.
- `pairings.jpg`: three pairings.
- `dir-masthead.jpg`, `dir-cutting.jpg`, `dir-darkroom.jpg`: three directions × landing, workspace and Folio header.
- `icons-*.jpg`: icon-set comparisons and the final set.

Imagery in the boards: The Met Open Access (CC0):
- robe, Central Asia, 19th c., obj. 85503
- ensemble, obj. 81715
- suzani hanging, obj. 444991
- robe à la française, obj. 82638

## 5. Motion, shader and component libraries (M2)

Project rule: MIT / Apache-2.0 / ISC / BSD / OFL / CC0 / CC-BY, or an equivalent licence that is verified and
documented. "MIT + Commons Clause" allows use *inside* an app but is not an open licence, so we only use such
code where it adds something unique. Today that is nowhere.

| Library | Licence (verified) | Source | Tech | Verdict for ATELIER |
|---|---|---|---|---|
| **Paper Shaders** `@paper-design/shaders-react` 0.0.84 (installed) | **Apache-2.0** (`node_modules/@paper-design/shaders/LICENSE` + NOTICE "Powered by Paper Shaders") | npm | WebGL2 fragment shaders, one canvas each | **Use on the landing only.** `ImageDithering` (props: image, colorBack, colorFront, colorHighlight, type, size/pxSize, colorSteps, originalColors) and `HalftoneDots` (image, colorBack, colorFront, contrast, radius, size, grainSize, type, originalColors) are the "abr" beat of the signature sequence. `PaperTexture`/`GrainGradient` are rejected: decorative, and our paper is a flat token. `FlutedGlass`/`LiquidMetal`/`GodRays`/`LensDistortion` are rejected: glass, chrome and glow clichés. Keep the NOTICE in /credits. |
| **React Bits** (223 components; all 16 from brief §17 exist in the free repo: DitherVeil, SwarmCursor, MetallicPaint, ScrollExpand, HalftoneReveal, PixelTransition, LaserFlow, SpecularButton, CircularGallery, DomeGallery, FlyingPosters, ModelViewer, GradualBlur, StaggeredMenu, ImageTrail, ElasticMesh) | **MIT + Commons Clause** (LICENSE.md): use in a product is OK; no redistribution of the components | Copy-paste (jsx + css); DitherVeil uses `ogl`, ImageTrail uses `gsap`, ModelViewer uses R3F/drei | **Not used.** DitherVeil and HalftoneReveal are covered by Apache-2.0 Paper Shaders without extra deps (no second WebGL lib). PixelTransition (CSS) can be rebuilt in 20 lines if needed. Cursors, metallic paint, laser flow, specular button and elastic mesh are showcase effects with no product meaning. Dome/Circular Gallery and Flying Posters are carousel spectacle that would undercut "curated, not merged" discovery. ModelViewer: we have our own engine (codex-engine). |
| **Animate UI** | **MIT + Commons Clause** (LICENSE) | Copy-paste (shadcn registry) | Motion | **Not used.** Our primitives come from React Aria plus our own motion rules (src/ui). Animated icons conflict with "nothing loops"; animated tabs are already built (src/ui/tabs). |
| **Motion Primitives** | **MIT** (GitHub) | Copy-paste | Motion | **Pattern references only.** *Image Comparison* is the right interaction for version compare (we build it on the 3D viewport, not on images). *Progressive Blur* is not used (glass). *Morphing Dialog* is not used: the workspace forbids decorative layout morphs. |
| **Magic UI** | **MIT** (GitHub) | Copy-paste | Motion/CSS | **Not used.** Marquees, shimmer buttons and animated beams are the generic AI-landing look the brief forbids. |
| **Motion** (motion.dev) 15.0.2 (installed) | **MIT** | npm | JS/WAAPI | **Use** for all product UI motion (MotionConfig `reducedMotion="user"` is set in providers), and for the landing scroll progress (`useScroll` + `useTransform` + CSS `position: sticky`). |
| **GSAP** 3.15.1 (installed) | **Standard "No Charge" licence (Webflow)**: free while *end users are not charged*; no use in visual animation builders competing with Webflow | npm | JS | **Caution.** OK for the hackathon landing, but ATELIER plans paid plans for houses, and then GSAP needs a commercial licence. Recommendation: build the landing on Motion + CSS sticky (MIT). If GSAP (ScrollTrigger) is used, keep it isolated in `src/features/landing` so it can be swapped. |
| **Rive** runtime `@rive-app/react-canvas` | **MIT** (runtime); the editor is proprietary SaaS | npm | Canvas/WASM | **Not now.** It could suit small state-machine illustrations (e.g. an empty-state needle and thread) later; no assets exist yet. |
| **Spline** `@splinetool/react-spline` (MIT wrapper), `@splinetool/runtime` (npm licence: *None*) | Runtime licence not declared on npm; scenes made in the proprietary editor | npm | WebGL | **Not used.** It would bring a second 3D runtime next to three/R3F with an unclear licence; our scenes are glTF in our own engine. |
| **21st.dev** | Site repo MIT; **each community component carries its own licence** | Registry | varies | **Not used** as a source; checked for patterns only. Any component taken must have its licence verified individually. |
| **Aceternity UI** | Not verified (no public LICENSE file found by this check) | Copy-paste | Motion/Tailwind | **Not used.** Its aesthetic (spotlights, beams, glow cards) is what the brief forbids. |

**Where motion belongs** (design-system §7):
- Landing: the signature sequence, plus scroll-linked editorial reveals using the pixel/blur-to-sharp idea
  learned from the Monogrid reveals, done with CSS and next/image blur placeholders.
- Discover / Folio: 180–480 ms reveals and hover states only.
- Workspace: selection, compare wipe and the version crossfade. No library effects.

## 6. Signature sequence — "From image to atelier" (recommendation for the Codex landing session)

The story: *observing fashion → understanding how it is made → making it*. Every beat shows a real step of how
ATELIER works.

The subject is the 19th-century Uzbek silk ikat robe (`public/images/met/met-85503-robe-uzbekistan-ikat.*`,
CC0). The dissolve is named after **abr** ("cloud"), the Persian and Uzbek name for ikat's feathered, resist-dyed
edge. The pixel dissolve is therefore the textile's own technique, not a decorative effect.

| Beat | Scroll | What the viewer sees | Ingredients | Notes |
|---|---|---|---|---|
| 1 Observe | 0–15 % | Paper page, masthead, the robe photograph at full resolution, mono caption | next/image (blur placeholder), `text-display-2xl` condensed | Static; LCP-friendly |
| 2 Abr | 15–35 % | The photo dissolves into an ordered **dither** of ink on paper. Dot size grows with scroll and the ikat chevrons stay readable as dots. | Paper Shaders `ImageDithering` (Apache-2.0): image = same robe file, colorBack `#f3f1ec`, colorFront `#141312`, type `8x8`, size scrubbed 1→6 px. Alternative: `HalftoneDots` | One canvas; mount when 1 is in view |
| 3 Construction | 35–60 % | The dots resolve into the **flat pattern pieces** of a chapan-like robe (back, 2 fronts, 2 sleeves, collar band), drawn as chalk-blue construction lines with notches and grain lines, then filled with the ikat fabric | R3F planes from codex-engine pattern data (`src/three/pattern.ts`); fabric = codex-assets' tileable CC0 ikat; the halftone canvas fades out through the piece silhouettes | This beat explains the product: pieces → versions |
| 4 Sewn | 60–85 % | Pieces fold and move into 3D and close into the garment on a dress form. The page background darkens from paper to studio grey (`--a-viewport` #2a2a2a): *entering the studio*. | R3F: per-vertex lerp from the UV (pattern) layout to the 3D positions, if the asset keeps pattern-like UVs; otherwise piece-wise transform + crossfade to the garment. Motion `useScroll` drives one progress value read in `useFrame`. | Single WebGL context for 3–5; DPR ≤ 1.5 |
| 5 Atelier | 85–100 % | The atelier chrome draws in around the garment (tool rail, inspector, version filmstrip with V01…V07 marks and a madder Line). The viewport becomes interactive (orbit). CTA "Enter the atelier". | Real `@/three/viewer` + static chrome from `src/ui` (no fake data; demo content labelled "Demo data") | Hand-off: the CTA navigates to the real workspace |

Engineering constraints:
- Pin with CSS `position: sticky` (about 450–500 svh of scroll on desktop, 300 svh on mobile).
- Progress comes from Motion `useScroll({ target })` (MIT). Avoid GSAP licence exposure.
- Never run two WebGL contexts at once for long: unmount the dither canvas after beat 3. Pause when off-screen
  (IntersectionObserver). Preload the GLB and fabric during beat 1–2 idle time.
- **Reduced motion:** no scrubbing. Three still frames (photo, flat pieces as SVG, final render) with captions,
  and the CTA.
- **No WebGL:** the same three stills.
- **Mobile:** beats 1, 3 and 5 only, with smaller canvases.
- Accessibility: the sequence has a text alternative (`landing.opening.sequenceCaption` already exists). Every
  frame is decorative except the CTA.

## Not accessible / not inspected

| Reference | Reason |
|---|---|
| https://land-book.com/ | 403 bot challenge |
| Mobbin and Savee content | Login required |
| Figma Community | The Figma MCP needs the founder's sign-in, so no Figma resources were inspected |
| Linear, Figma, Blender, Adobe write-ups | Not inspected this session (time-boxed); conventions only, see §3 |
