# Design references — what was inspected and what ATELIER takes from it (atelier-identity)

Status: **M1 (fashion references and galleries) done**, 2026-12-13, inspected live in Chrome (chrome-devtools) and
with HTTP checks. **M2 (component and shader libraries) pending** — that section will be appended.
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

## Not accessible / not inspected

| Reference | Reason |
|---|---|
| https://land-book.com/ | 403 bot challenge |
| Mobbin and Savee content | Login required |
| Figma Community | The Figma MCP needs the founder's sign-in, so no Figma resources were inspected |
| Linear, Figma, Blender, Adobe write-ups | Not inspected this session (time-boxed); conventions only, see §3 |
