# Brief — `atelier-identity` (Senior Creative Director · brand & type) — port 3005

Your job: give ATELIER 3D an **original visual identity** — "High Fashion Editorial × Premium Minimalism × Professional
Creative Workspace × Immersive 3D" (brief §06–§09, §17). It must look like an international fashion-technology company
and a digital atelier, never like shadcn, React Bits, 21st.dev or a SaaS dashboard.

## You own
`src/styles/**` (token VALUES — the token NAMES in `tokens.css` and the utility contract in `globals.css` are a lead
contract: you may ADD tokens, never rename/remove without asking the lead), `src/styles/fonts.ts` + font files,
`src/icons/**`, `public/fonts/**`, `public/images/**`, `public/brand/**`, app icons (`src/app/icon.svg`, `favicon.ico`),
`messages/*/common.json`, `docs/design-system.md`, `docs/research/design-references.md`,
`docs/research/typography-icons.md`, reference-map rows. Browser: **you alone** may use the chrome-devtools MCP for live
reference research (no logins, respect site terms).

## Milestone 1 — direction, type, colour, icons (unblocks everyone; aim for ~2 hours, report early)
1. **Focused research (real, not from memory):** fashion references in brief §17 (the five Monogrid case studies,
   Awwwards/Godly/Land-book/Savee/Layers/Mobbin where accessible) and professional tools (Figma, Linear, Blender,
   Adobe). Extract principles (composition, type contrast, restraint vs richness, motion role). Note honestly what was
   inaccessible.
2. **Typography:** local fonts are unsuitable (only ByteBounce, kick, Arial Unicode — document). Figma is **not**
   connected (its MCP needs the founder's sign-in) — document, don't invent. Research Google Fonts, Fontshare, Fontesk,
   Velvetyne, Collletttivo, etc. Requirements: Latin + **Uzbek Latin ʻ (U+02BB) and ʼ (U+02BC)** + **Cyrillic**
   (Russian; ideally Uzbek Cyrillic Ўў Ққ Ғғ Ҳҳ). Verify coverage with fontTools (`uv run --with fonttools python …`).
   Licence: OFL preferred; verify any other licence permits web self-hosting. Avoid Inter/Roboto/Arial/Geist/system and
   overused AI defaults (Playfair Display, Montserrat, Poppins, Space Grotesk…) unless you can defend it.
   Build specimen pages for ≥3 pairings (editorial display + functional UI text + mono for data), screenshot, compare,
   choose. Ship real WOFF2 files (subset sensibly, keep latin, latin-ext, cyrillic) with licence files, wired through
   `next/font/local` in `src/styles/fonts.ts` exporting `fontVariables` that sets `--ff-display`, `--ff-text`, `--ff-mono`.
3. **Creative directions:** explore ≥3 genuinely different directions (e.g. paper & ink atelier · pattern-cutting
   table technical · editorial masthead · darkroom studio). For each, a quick specimen of (a) a landing moment,
   (b) the workspace frame around a 3D viewport, (c) a Folio header — screenshot and critique as a senior creative
   director. Choose or synthesise the strongest; write why.
4. **Tokens:** set values in `tokens.css` for both surfaces (editorial light; `[data-surface="atelier"]` dark workspace
   that keeps fabric colours readable), a type scale (editorial display sizes and a dense 12–14 px workspace UI scale —
   add them as tokens + Tailwind theme entries), spacing/grid guidance, motion tokens, focus/selection, status, AI
   marker (no purple), presence colours. Contrast: WCAG AA for text.
5. **Icons:** evaluate Phosphor, Tabler, Iconoir, Remix (check its current licence), Radix, Carbon, Fluent and others
   (render comparison sheets at 16/20/24 px next to your UI font). Lucide/Heroicons/Material are excluded unless you
   prove they are best. Check coverage for: navigate/orbit/pan/zoom/frame, annotate/pin, compare split, pattern/unfold,
   layers/parts, fabric/swatch, colour/eyedropper, hanger, garment, accessory, camera, light/environment, grid,
   visibility, lock, version/history, alternative/branch, adopt, approve, request changes, comment, AI (avoid sparkle
   clichés if you can), upload, export, user/team, brief, evidence/verified, search, filter, settings, close, more.
   Deliver `src/icons/index.tsx`: one `<Icon name="…" size={16|20|24} />` component with a **semantic name map**,
   consistent stroke/weight, `aria-hidden` by default and a `label` prop for standalone use. Local SVGs or a
   tree-shakeable package (via dep-add). Document licence.
6. `docs/design-system.md` v1: principles, the two surfaces, type scale & usage, colour rules (accent scarcity),
   layout grids (editorial vs workspace), density, motion principles (editorial vs workspace), iconography, imagery,
   do/don't list. **Then message the lead, atelier-components, atelier-uiws and atelier-uipub** with a summary.

## Milestone 2 — imagery, brand marks, references
- Licensed editorial imagery for the public experience (verify licence terms; Unsplash/Pexels licences or CC0;
  record photographer + URL in `public/images/CREDITS.md`; optimise to AVIF/WebP). Prefer images that feel like
  garments, fabric, atelier work and craft — not generic stock smiles. Note: 3D beauty renders of our own library
  garments (from codex sessions) can be used as editorial visuals too.
- ATELIER 3D wordmark (typographic, from the chosen display face, outlined SVG), favicon/app icon.
- `docs/research/design-references.md`: evaluation of React Bits (Dither Veil, Halftone Reveal, Pixel Transition,
  Gradual Blur, Model Viewer, Dome/Circular Gallery, Image Trail…), Paper Shaders (Image Dithering, Halftone CMYK, Paper
  Texture, Grain Gradient, Fluted Glass, Liquid Metal…), Motion Primitives, Animate UI, Aceternity, Magic UI, motion.dev,
  GSAP, Rive, Spline, 21st.dev — with licence, source availability, performance, and **where (if anywhere) each belongs
  in ATELIER**; plus rows in `docs/reference-map.md`. Recommend the signature landing sequence ingredients to the lead
  (a Codex session will build the 3D part: an editorial image → halftone/dither → flat pattern pieces → sewn 3D garment
  → the atelier).

## Milestone 3 — art direction of the product
Review screens from uiws/uipub/components as they land (screenshots via the render service) and send precise,
actionable critique to the owners (what, where, why, how). Tune tokens. Keep the identity coherent across surfaces
without making them identical.
