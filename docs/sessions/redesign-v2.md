# Redesign v2 — plan and session assignments (lead, 13 Dec ~01:55)

**Source of truth:** `docs/brief/ATELIER-3D-redesign-brief.md` (the founder's redesign brief, verbatim) and the three
references in `docs/brief/references/` (01-friskey, 02-frzn-arctic, 03-unbordered — Read them before designing).
This supersedes the v1 visual direction ("Paper, Ink & Studio", serif-led). Functionality must NOT regress: QA's
baseline (76 e2e green at 01:47) stays green throughout. Fewer, better features.

## What the references say (lead's synthesis — identity owns the final direction)
- **FRISKEY:** full-bleed cinematic photography with directional motion blur / smear, film grain, cold blue × warm
  skin grading; huge extended italic sans over the subject; technical call-outs drawn on the garment (→ our pinned
  annotations); categories as motion-blurred image tiles; dark, high-contrast sections.
- **FRZN / Arctic:** cold desaturated steel-blue world; atmospheric depth; one garment hero with consistent lighting;
  condensed bold sans; collection grid with identical presentation (same pose, light, backdrop); spray-noise texture.
- **UNBORDERED:** monochrome; oversized grotesk wordmark layered with the model (letters behind and in front of the
  subject); heavy sans statement with a cut-out garment overlapping the type; perspective/curved image gallery;
  asymmetric layouts; intentional negative space.
- **Common ground:** photography of real garments on people is the primary language; heavy *sans* display type used as
  composition; cold, controlled palettes with at most one warm signal; texture (grain, blur) instead of decoration.
- **Our twist (non-negotiable):** interactive controls are *soft* (rounded, tactile), the studio is a premium creative
  OS, and the 3D garment is the hero of the product.

## Phases, owners, targets
| Phase | Owner(s) | Output | Target |
|---|---|---|---|
| 1 Audit | **atelier-qa** (screens + functions), **atelier-product** (copy + content) | `docs/qa/redesign-audit.md` (every page at 1440×900, 768×1024, 390×844; generic patterns, hierarchy, type, radii, clutter with exact strings/files, broken functions; preserve / redesign / remove per component) · `docs/product/copy-v2.md` (every namespace: remove / rewrite / keep; new landing copy uz/ru/en; one quiet sample-data rule) | ~02:45 |
| 2 Art direction v2 | **atelier-identity** (sole visual authority) | 2–3 directions rendered (hero · discovery gallery · studio frame · Folio header) → one chosen; `docs/design-system.md` v2; tokens v2 (palette, radius system, surfaces, shadows, motion); fonts v2 (≤2 families + justified technical third; Cyrillic + Uzbek ʻ/ʼ verified); icon decision; licensed cinematic photography set with one grading treatment + cut-outs for type/subject layering; 3D stage v2; landing signature interaction v2 | ~03:30 |
| 3 Design system | **atelier-components** | Soft UI across `src/ui`: buttons (primary pill / secondary / tertiary / destructive / contextual), soft filled inputs + search, selects, segmented tabs, menus/popovers/dialogs, floating toolbar, sliders, swatches, material tiles; tonal separation instead of outlines. Start the radius/soft work NOW from the brief's §06 values, re-skin when identity's v2 tokens land | ~04:30 |
| 4 Public experience | **atelier-uipub** (+ product copy) | Compact landing (immersive hero · interactive 3D garment · real discovery · collaboration · talent evidence · studio entry), minimal nav, one CTA; editorial discovery gallery; auth; Folio; House; brief; studio home | after v2 tokens |
| 5 Studio | **atelier-uiws** (studio, project, review), **atelier-ai** (AI Creative Director v2), **codex-engine** (3D stage v2, 04:47) | Viewport-first spatial studio: minimal top bar, collapsible asset panel with material thumbnails, floating contextual toolbar (working tools only), soft inspector with progressive disclosure, compact visual version history (garment thumbnails, contributors, notes), focus/maximize mode; AI composer (multimodal, contextual attachments, visual material/colour suggestions, before/after, apply/reject, real states) | after v2 tokens |
| 6 MVP verification | **atelier-qa** + **atelier-product** | The founder's 10-step core workflow end-to-end on the redesigned UI; findings to owners | after phase 4–5 |
| 7 Visual QA | **atelier-qa** + **atelier-identity** | Screenshots at desktop/tablet/mobile vs references; iterate until coherent | continuous |

Until v2 tokens land, UI sessions do only: clutter removal per the audit, functional fixes, structural refactors toward
the new composition. **No new features.** Platform and AI backend: support only (no rebuilds).

## Rules for v2
1. Every visible string has a purpose. Remove: decorative uppercase/mono microcopy ("N° 01 —", "I / IV"), decorative
   hashes/version numbers outside functional contexts, buzzwords ("AI-powered", "next generation"), meaningless
   section descriptions, instructional text for obvious actions, fake activity, repeated headlines. Keep accessibility
   labels, validation, genuinely useful onboarding.
2. Sample data stays honest but quiet: one consistent, small marker defined by identity + product (no dashed badges
   everywhere).
3. Soft interactive UI, bold editorial art direction. Imagery may be full-bleed/sharp; controls are rounded.
4. Fonts: real WOFF2, licence-checked, Cyrillic + Uzbek supported (Fontshare's Satoshi / General Sans / Switzer / Clash
   have no Cyrillic — RU must not look like a fallback).
5. Motion: expressive on the landing, restrained in the studio; reduced motion respected; **no GSAP** (D-015 licence);
   Motion, Paper Shaders (Apache-2.0), React Bits (MIT + Commons Clause, in-app use) or custom WebGL.
6. Assets: licensed photography only (verify each licence, record in CREDITS), consistent grading; no AI-generated
   fashion images; no broken external URLs (everything local).
7. Functionality: every primary control works; nothing that worked may silently disappear — if removed, the function
   stays reachable or product agrees it goes. QA re-runs the full suite after each owner's redesign pass.
8. Studio: the viewport gets maximum area; floating UI only where it helps; panels collapsible; focus mode.
9. Token names: identity may add tokens (e.g. the radius system names below); announce them to components/uipub/uiws.
   Suggested radius names: `--radius-control` (10–14), `--radius-field` (16–20), `--radius-search` (20–28),
   `--radius-button` (pill/20–28), `--radius-menu` (16–20), `--radius-popover` (18–24), `--radius-dialog` (24–32),
   `--radius-toolbar` (20–28), `--radius-composer` (24–32), `--radius-surface` (20–32), `--radius-media`.
