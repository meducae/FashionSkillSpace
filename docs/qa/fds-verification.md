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

## Fresh-account variant (14 Dec, ~03:00): for the live demo

`QA_FRESH=1` runs the journey and the FDS spec with a new designer and a new art director, who sign up, get
their own private project, and accept an invitation; no demo persona and no story data are used
(`e2e/support/fresh.ts`). Run on QA's isolated server (production build of 02:51, three minutes before f2da4d5):

| Run | Result |
|---|---|
| Journey (brief §17), desktop | **16/16**; create (steps 3–7) 7.6 s; the designer signs in with the form; the art director, invited and accepted, approves; the Folio is reached through Back to project → Profile |
| Journey, phone (390, touch) | **16/16**; create 11.9 s |
| `e2e/fds.spec.ts` | **14/14** (the two AI tests run against the labelled test double) |

Differences from the persona runs, both expected: the approval has 0 criteria (criteria come from a brief; a fresh
project has none, so the art director gives an overall score), and the steps involve 3 more interactions to sign in.

**The live demo (:3000) was not written to.** The session's permission policy treats it as production (writes need
the founder's explicit approval). The side effects decided it (the lead, 03:05): each approval is evidence, and Discover
lists every person with evidence, so QA designers would have appeared on the live Discover page, and the product has no
account deletion. Instead the lead served the exact live build on a disposable copy of the live data.

## Live build on a disposable copy of the live data (14 Dec, ~03:07)

Target: `http://127.0.0.1:3013`, `next start` of the live build (6c7365a) in `FashionSkillSpaceHackathon-live` with
`ATELIER_DATA_DIR=storage-rehearsal` (checked read-only from the launch command before writing; not the live `storage`).
`QA_FRESH=1 QA_ALLOW_MUTATIONS=1`; no AI calls (the AI tests skip anywhere except QA's own server unless `QA_LIVE_AI=1`).
Run time 83 s.

| Run | Result |
|---|---|
| Journey (brief §17), desktop | **16/16**; create (steps 3–7) 7.5 s; 19 interactions to the studio (13 with a signed-in persona; +4 for the sign-in form, +2 for naming a new project) |
| Journey, phone (390, touch) | **16/16**; create 12.0 s |
| `e2e/fds.spec.ts` | **12 passed, 0 failed, 2 skipped ("AI quota")**; /create → studio 3.8 s desktop, 7.6 s phone; V1 = the designed shirt (sleeve 22 cm, body + sleeves in denim · indigo) |
| (g) performance, phone | server create (spec → GLB → V1) 166 ms; studio ready 747 ms; orbit frame p95 18.3 ms (80 frames); JS heap 18 MB |

Left in `storage-rehearsal` (the lead discards it): 6 QA accounts, 3 private projects with their designs, invitations
and approvals, 1 reference picture. The AI proposal tests were verified on QA's server with the labelled test double
(14/14 above), not on the live build.
