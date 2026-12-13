# Fashion Design System: QA verification (atelier-qa)

Plan: `docs/sessions/fds.md` · decision D-023 · brief §22 ("Test the Actual Product").
Spec: `e2e/fds.spec.ts` (flags `fdsApi`, `fdsCreate`, `fdsEdit`, `fdsMenu`, `fdsPerf`, `fdsAiProposal`, all on).
Run: production build of the working tree, fresh story seed, QA's isolated server (:3009), labelled AI test double.

## Result: 14 of 14 (14 Dec, ~02:55)

| Part | What is checked | Result |
|---|---|---|
| (a) API | `POST /api/projects/:id/garments` with a spec → 201; V1 = exactly the normalised spec, its generated base, the look per region (regions = `regionsFor(spec)`); exactly V1, by the designer | ✓ |
| (e) API | a cuff on a sleeveless shirt → 422 `garment_incompatible` with `cuff_without_sleeve`; nothing created | ✓ |
| (b) API | a changed spec builds a new base; the same spec reuses it; V2 carries the look by region name; restoring V1 brings back its spec and base | ✓ |
| (f) | a created jacket → review requested → approved by the art director → `approved_version` evidence for the designer and on the Folio | ✓ |
| (a) UI desktop | `/create` → Shirt → Sleeves "Short" → Fabric: Whole garment, Light indigo denim, Indigo → Create 3D garment → the studio, **3.9 s**; V1 sleeve 22 cm; body and sleeves in denim `#253455` | ✓ |
| (a) UI phone (390, touch) | the same flow tapping below the sticky canvas, **7.4 s**; same V1 | ✓ |
| (e) UI | Sleeves → Sleeveless: Cuffs stays visible, "Band cuff" disabled, "Cuffs need sleeves." shown (after uiws's fix: the group used to vanish) | ✓ |
| (b) UI | the studio's Design tab → Sleeves "Short" → Apply to the 3D garment → Save V2 → reload ("Saved as V2") → pick V1 + V2 → Compare names "Sleeve length: 62 cm · Long → 22 cm · Short" → Restore as a new version → "Restore V1?" → V3 = V1's spec | ✓ |
| (c)(d) | Create menu: Create a design → `/create`; Use a template → `/create?template=1`; Import 3D → project picker → `/projects/<id>?upload=1` with the upload dialog | ✓ |
| AI proposal | "Describe your garment" → labelled test-double proposal → Preview → Keep → "Design applied. Nothing is saved until you create the piece." and the Design stage | ✓ |
| AI pictures | a PNG attaches ("Sketch or photo attached", removable) and the proposal still arrives; a fake picture is refused with its reason; `POST /api/ai/references` 201 with size, non-image refused, foreign Origin 403 | ✓ |
| Signed out | only "Sign in to get AI suggestions"; no `/api/ai/*` request | ✓ |
| (g) performance (phone) | server create (spec → GLB → V1) **212 ms**; studio ready **724 ms**; orbit frame p95 **18.0 ms** (83 frames); JS heap **17 MB** | ✓ |

Machine times on a production build, not human task times.

## Found and fixed during verification

- **Garment editor (uiws):** going sleeveless removed the whole Cuffs group with no reason (and the sleeve-stripe
  panel). Now the choices stay visible, disabled, with "Cuffs need sleeves." / "Sleeve stripes need sleeves.", and the
  cuff falls back to "No cuff". Verified.
- Test-side: the builder's AI proposal leaves the card on Keep and moves to the Design stage; compare needs two versions
  picked; restore confirms in an alertdialog; a look may only style regions the garment has (a coat has no collar: 400).
