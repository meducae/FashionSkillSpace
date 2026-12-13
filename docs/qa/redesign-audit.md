# Redesign audit v1 — every page as it is today (Phase 1)

Owner: atelier-qa. Captured 13 Dec 2026 02:00 from the shared server (:3006, seeded) with
`npx tsx scripts/qa-audit-capture.ts`. Source changes since then touch only `src/ui` (3 files) and `src/features/ai` (1 file),
so the capture is still current. Judged against `docs/brief/ATELIER-3D-redesign-brief.md` and the three references.
Copy decisions (string by string) are atelier-product's in `docs/product/copy-v2.md`. This audit covers screens,
components, radii, type, hierarchy and function, and points to copy-v2 instead of repeating it.

**Evidence:** `.sessions/shots/audit-v1/<page>__<1440|768|390>.png` (28 views × 3 sizes = 84 full-page shots, 0 capture
failures; signed out, as designer `nilufar`, art director `akmal` and brand rep `rustam`), plus
`.sessions/shots/audit-v1/metrics.json`. The metrics are measured in the browser per page and size: the corner-radius
histogram of controls, every uppercase and every monospace text run, font families, bordered elements, word count and
horizontal overflow. Re-run the same command after each redesign pass and compare.

---

## 1. Verdict in ten lines

1. **Two products in one.** Public pages and the project page are "Paper, Ink & Studio" v1: serif display, paper
   background, 1 px ink rules, sharp 0 px controls, mono uppercase labels. The atelier and the review page have
   started the v2 soft direction: dark floating panels, pill buttons, segmented scores. Nothing yet ties them together.
2. **No 3D garment anywhere.** The atelier viewport and the review compare are still the dev stub: flat colour blocks
   per part with "Dev viewport stub · engine pending". The product's hero (redesign §11) is missing on every
   screen. This is the largest single gap.
3. **Radius chaos.** The measured corner radii of controls are 0 px, 2 px, 4 px, 8–10 px, 14 px, 16 px, 50 % and 9999 px.
   Public pages are 0 px with an odd pill (Join, Enter). The redesign §06 system (10–32 px by role) does not exist yet.
4. **Microcopy pollution, measured:** the landing has **47 uppercase and 67 monospace text runs**. The brief page has 40–44
   and 47–52, the Folio 31 and 48, Discover 30 and 33. Most are decorative ("Nº 01 —", "I / IV", "01", "BRIEF FROM TOLA").
5. **The landing is a document, not a campaign:** 1,336 words, 11+ bands, 10,245 px tall at 1440 and **14,405 px on a
   phone**, about six competing CTAs, the manifesto twice. Redesign §09 asks for a compact six-part campaign with one action.
6. **Imagery is museum-archival, not campaign.** The Met CC0 photographs of historic chapans on dress forms are honest and
   licensed. But there are no people, no movement, no grading and no type/subject layering, which is what all three
   references are built on.
7. **Sample-data badges everywhere:** dashed "DEMO DATA" boxes (`src/ui/status.tsx`) on the landing, Discover, the brief,
   Folio items (one per evidence row), the project header, the atelier top bar and the review breadcrumb. D-019 replaces
   them with one quiet marker per record.
8. **Technical metadata shown by default:** raw hex codes under part names (atelier Parts), the evidence weight formula
   on every Folio row ("Weighs ×0.39 = House ×1 · Outcome ×0.88 · …"), hash prefixes on the landing
   ("105aeed → 10f7a54 · hash-chained"), "History verified". They are true and they are differentiators, so keep them
   behind progressive disclosure instead of in the default view.
9. **Function is solid under the paint.** 76 e2e tests were green at 01:47. Privacy, versions, uploads, auth, the
   workspace save, the AI accept → attributed version, accessibility (axe) and links all pass. Nothing that works may
   regress during the redesign (§6).
10. **Mobile works but is long.** No horizontal overflow on any product page at 768 or 390. Only the dev-only boards
    overflow: `/internal/ai` by 514 px at 390 and 136 px at 768, `/internal/design` by 230 px at 390.

## 2. Measurements (1440 unless noted)

| Page | Words | Uppercase runs | Mono runs | Bordered elements | Control radii (count) | Height at 390 |
|---|---:|---:|---:|---:|---|---:|
| `/` landing | 1336 | 47 | 67 | 69 | 0 px ×6, pill ×3 | 14,405 |
| `/discover` | 368 | 30 | 33 | 23 | 0 px ×9, pill ×1 | 4,030 |
| `/briefs` | 188 | 18 | 20 | 7 | 0 px ×6, pill ×1 | 2,012 |
| `/briefs/b-tola-ss27` (signed out / designer / house) | 438 / 469 / 471 | 40 / 44 / 43 | 47 / 52 / 50 | 40–45 | 0 px, pill | 5,621–6,392 |
| `/houses` · `/houses/tola` | 124 · 228 | 12 · 20 | 15 · 28 | 6 · 20 | 0 px, pill | 1,697 · 2,972 |
| `/u/nilufar` Folio | 612 | 31 | 48 | 37 | 0 px ×6 | 5,276 |
| `/credits` | 542 | 10 | 55 | 45 | 0 px | 4,578 |
| `/signin` · `/signup` | 317 · 374 | 22 · 11 | 25 · 14 | 15 | 14 px, 16 px, 0 px, 50 %, pill | 3,441 · 3,270 |
| `/studio` (designer / AD / house) | 206 / 217 / 200 | 11–12 | 15–18 | 12–19 | 0 px, 2 px, 14 px, pill | 2,416–2,697 |
| `/projects/p-tola-city-dress` | 556 | 24 | 21 | 49 | **2 px ×18**, 0 px, pill | 5,538 |
| Atelier (`…/atelier/d-city-dress`) | 153 | 2 | 12 | 13 | pill ×30, 2 px ×8, 10 px ×6, 9 px | (narrow mode) |
| Review (open / approved) | 367 / 461 | 14 / 15 | 21 / 24 | 16 / 26 | pill ×18, 0 px, 2 px, 14 px | 3,099 / 3,118 |
| Brief writer · Talent | 325 · 270 | 10 · 13 | 13 · 19 | 18 · 19 | 16 px ×15, 50 %, 14 px, 4 px, pill | 4,818 · 3,073 |

Reading the table: **uppercase plus mono runs above ~10 on a public page is pollution.** The v2 target is a handful of
functional labels per page. Control radii should collapse to the identity v2 radius tokens (`--radius-control`,
`--radius-field`, `--radius-button`…), so each page shows two or three values, not five to eight.

## 3. Cross-cutting issues (owner · preserve / redesign / remove)

| # | Issue | Where (file:line) | Call | Owner |
|---|---|---|---|---|
| X1 | Decorative issue numbering "Nº 01 — …", "Nº {n}" bands, roman "I / IV" | `messages/*/landing.json:225,235`; `src/features/landing/landing-page.tsx:138,157,170,195` (`… / IV` built in code); `src/features/landing/issue-line.tsx`; `messages/*/project.json:192` ("Nº {n}" on the project page) ; Discover "01" counters (`src/features/discover/section.tsx`) | **Remove** | uipub, uiws |
| X2 | Dashed "DEMO DATA" badge repeated per record | `src/ui/status.tsx` (shared), used on the landing, Discover, brief, Folio evidence rows, project header, atelier top bar, review breadcrumb | **Redesign** to the D-019 quiet marker (once per record, popover explains) | components + identity, then all |
| X3 | Manifesto "Create. Collaborate. Prove. Get hired." as a giant block on every page's footer and twice on the landing | `messages/*/landing.json:67-72` (`opening.manifesto`), the footer band in `src/features/shell/site-footer.tsx` | **Remove** from the footer; v2 headline per D-019 once | uipub |
| X4 | Research statistics band with non-numbers as "figures" ("?", "UZ", "4 / 12") | `messages/*/landing.json:186-210` (`research.claims.*.figure`) | **Remove** from the landing (copy-v2: "no fake statistics"); keep the attributed claims for the pitch, not the product | uipub |
| X5 | Mono uppercase eyebrows on every section ("BRIEF FROM TOLA", "SHARED WITH THE BRAND · IN PROGRESS · TOLA", "SELECTED WORK", "PROOF OF SKILL", "EVIDENCE LEDGER", "WHO CHANGED IT, AND WHY") | discover/folio/project/review/house namespaces; full list per page in `metrics.json` (`uppercase`, `mono`) | **Remove** most; keep only functional labels (form labels, status) | uipub, uiws |
| X6 | Serif display everywhere (v1 "editorial" family), mono for data, sans for UI: three families with the serif carrying the identity | `src/styles/fonts.ts` | **Redesign** per identity v2 (≤2 families + justified technical third; heavy sans display per references; Cyrillic + ʻ/ʼ) | identity |
| X7 | Controls: 0 px public buttons/fields with bottom-rule inputs (Discover filters, sign-in), 2 px project-page buttons, 14–16 px auth fields, pills in the studio | measured; `src/ui/button-styles.ts`, `src/ui/field.tsx`, discover `filter-bar.tsx`, auth `fields.tsx` | **Redesign** to the soft radius system (§06) via tokens, not per page | components → all |
| X8 | 1 px ink rules and hairline boxes as the main structure (69 bordered elements on the landing, 49 on the project page) | everywhere on the editorial surface | **Redesign** to tonal separation and spacing (§06 "tonal separation instead of outlines") | identity, uipub, uiws |
| X9 | Technical metadata in the default view: part hex codes, evidence weight formula, hash prefixes, criteria weights in % | atelier Parts list; Folio ledger (`folio.ledger.weights.*`); landing masthead `src/features/landing/masthead.tsx:38,126`; review "History verified" | **Preserve behind disclosure** ("How this is computed", inspector "Advanced"); remove from the landing hero | uiws, uipub |
| X10 | Imagery: archival museum garments, no people, no grading, no layering | `public/images/images.json` (Met CC0) | **Redesign:** identity v2 photography set + one grading treatment; keep the Met set for Discover/house texture if it matches the grade | identity |
| X11 | 3D: the dev stub stands in for the garment in the atelier and the review compare | `src/features/workspace/dev/DevViewportStub.tsx`; review compare | **Replace** with the real AtelierViewport (codex-engine) and a 3D stage v2; then QA flips `engine` and the idle-render test runs | codex-engine, uiws |
| X12 | Footer notes: "Built for the Fashion × IT × AI Hackathon…", "Seeded demonstration content is labelled…", "AI assists, people decide…" on every page | `messages/*/shell.json:34-37` | **Remove** the hackathon and sample-data lines (D-019 marker explains itself). Keep one line on AI only on AI surfaces | uipub |

## 4. Page by page — preserve / redesign / remove

### Public
| Page | Preserve | Redesign | Remove |
|---|---|---|---|
| `/` landing | live content from the platform (real approved piece with real credits; real open brief); one honest demo marker | hero → full-bleed campaign composition with one headline (D-019: "MAKE IT. PROVE IT.") and one action ("Enter the studio"); the interactive 3D garment band (signature interaction, §09) with the real viewer; one collaboration band built from a real version history; one evidence band; the close | issue lines and roman numerals (X1); the 4-chapter scroll with long paragraphs; the research statistics band (X4); "Three sides of one table" audience band; duplicate manifesto (X3); the second, third and fourth CTAs; hash strip in the hero (X9) |
| `/discover` | real data only (open briefs, approved pieces with credits, people with verified-skill bands); filters by role/skill/garment (they work) | an editorial gallery: large identical-presentation garment tiles (FRZN), asymmetric grid, image → 3D preview; filters as soft segmented controls and soft selects | "01/02" counters; section sub-lines ("Houses looking for teams now."); the hero paragraph about ranking; mono "Closes Jan 15 / 1 team" chips as decoration |
| `/briefs`, `/briefs/[id]` | every brief field the brand needs (§04 brand challenges), submissions with shortlist/select for the house, "Submit your team's work" for members | one strong brief header (house identity + palette + deadline), criteria as a compact list, roles as chips | the 40+ uppercase/mono labels; repeated "Brief from TOLA" eyebrows |
| `/houses`, `/houses/[slug]` | identity, briefs, selected work, team | house identity through imagery and palette, not paragraphs | decorative counters |
| `/u/[handle]` Folio | the evidence model (verified items, verifier, criteria scores, "Counts toward" skills), the anti-volume line ("7 versions saved · 1 note written — recorded, not counted toward skills"), skill bands with "based on N items from M projects" | portfolio-first header (the piece in 3D/imagery), the evidence ledger as a compact, scannable list; "How skills are computed" as a disclosure | per-row "DEMO DATA" badges (X2); the weight formula in the default row (X9); the giant footer manifesto |
| `/signin`, `/signup` | labelled demo personas (one click), translated field errors on the field (QA-013), client validation | soft fields and a pill primary, persona cards as a compact picker | long lede and side copy |
| `/credits` | every licence and attribution (required) | quiet typographic list | — |
| 404 | real 404 status, translated | — | — |

### Signed in
| Page | Preserve | Redesign | Remove |
|---|---|---|---|
| `/studio` (designer, AD, house) | "Needs your attention" queue (sign-offs, notes), my projects, house briefs and talent entry | a calm home with one primary action per role | section eyebrows, repeated counts |
| `/studio/briefs/new` | the full brief form, the AI Project Architect with a human approve, the hand-written publish path | soft fields (already 16 px), steps as progressive disclosure | numbered section headers |
| `/studio/talent` | filters, AI ranking with evidence citations, the human shortlist/invite | candidates as evidence-led rows with the work visible | — |
| `/projects/[id]` | brief summary, line board (pieces), plan, sign-off queue, credits masthead, team, mentor verification, activity | one composition: the line (garments) first, everything else secondary; soft actions; activity collapsed by default | "Nº 01…07" section numbers (X1); the "SHARED WITH THE BRAND · IN PROGRESS · TOLA" mono line; 2 px buttons; the full-height activity list as a default view |
| Atelier | every working control: parts (select, hide), inspector (fabric, colour, finish, pattern, presentation, camera), notes with pins, AI Creative Director (review → preview → accept → attributed version), version timeline (open, compare, restore, alternatives, adopt), Save version dialog, keyboard shortcuts, draft autosave, narrow read-only mode | the real 3D stage (X11); panels that collapse to give the garment the screen (the floating left/right/bottom panels cover ~40 % of the viewport at 1440); a focus/maximise mode; material thumbnails in Parts instead of hex rows; the AI tab as a composer (§12) | hex codes in the Parts list (X9); the dashed "DEMO DATA" box in the top bar; "Dev viewport stub · engine pending" (it goes away with X11) |
| Review | the compare (split/toggle), what changed (deterministic diff in human terms), who changed it and why, criteria scoring, approve / request changes / comment, evidence shown after approval | the compare on the real 3D stage; the right rail already uses soft segmented scores, so finish it | "History verified" as a default label (keep it as a quiet integrity icon with a tooltip); mono "V3 → V6" duplicates |

### Dev-only
`/internal/design`, `/internal/ai`: specimen boards. They overflow on phones (dev only), and both 404 in production unless
`ATELIER_INTERNAL_ROUTES=1`. Keep them as the gate for `src/ui` and the AI components (axe runs on both).

## 5. Functionality — what works, what is broken, what is unverified

**Verified working (e2e, QA server, 76 green at 01:47; specs in `e2e/`):** auth and labelled demo access
(`auth.spec.ts`); privacy of private projects on every surface including SSE, blobs and pages (`privacy.spec.ts`); version
integrity, 409, restore (`versions.spec.ts`); uploads with translated errors (`uploads.spec.ts`); the workspace edit →
Save version → verified, attributed version (`workspace.spec.ts`); AI review → preview → accept → `ai_proposal` version
with the run as provenance, plus the honest unavailable state (`ai.spec.ts`); locale (`i18n.spec.ts`); accessibility of
every page (`a11y*.spec.ts`); no dead links (`links.spec.ts`).

**Broken or degraded today:**
- The 3D viewport is a stub (X11). Material changes show as flat colour, never as fabric on a garment, and the review
  compare is flat colour blocks.
- Raw message keys ("shell.footer.colophon", "shell.footer.demoNote", "shell.footer.aiNote") were visible in the project
  page footer in the 02:00 capture. They are not reproducible now (a copy file was mid-rewrite). The copy-v2 rewrite will
  remove and rename keys, so run `npx tsx scripts/qa-i18n.ts` after every copy change: it flags every t("key") without
  a message.

**Unverified (no automated test yet):** the "Share" button in the atelier top bar; Discover's filters actually narrowing
results; creating a project without a brief (copy-v2 step 2 gap); the "Request sign-off" dialog through the UI (the demo
flow requests it through the API); adopt an alternative through the UI; Folio publish with brief IP terms; the house's
shortlist/select on submissions.

## 6. The founder's core workflow (redesign §16) — screens and evidence

| # | Step | Screen today | Automated evidence | Gap |
|---|---|---|---|---|
| 1 | Opens ATELIER 3D | `/` (v1 editorial landing) | smoke, a11y, links | v2 landing with one action (uipub) |
| 2 | Discovers or creates a project | `/discover`, `/briefs/[id]` → start a project for the brief | Discover a11y; privacy (project lists) | **no project without a brief** in the UI (API exists); no e2e for brief → start project |
| 3 | Enters the 3D studio | project page → line board → atelier | workspace.spec (open, parts, versions) | — |
| 4 | Selects or imports a garment | project page "New piece" (library or GLB upload) | uploads.spec (API-level upload and validation) | no UI e2e of "New piece" → atelier |
| 5 | Modifies garment properties | atelier inspector | workspace.spec (exposure via keyboard) | **real 3D** (X11); fabric/colour change not yet asserted on a rendered garment |
| 6 | Saves a new version | Save version dialog | workspace.spec, demo-flow B1 | — |
| 7 | Requests AI or art-director feedback | AI tab; Request sign-off | ai.spec (AI); demo-flow B2 (sign-off via API), B3 (AI review) | sign-off request through the UI not yet tested |
| 8 | Reviews the feedback and changes | notes on the garment, AI proposals (preview → accept) | ai.spec (accept → attributed version) | notes → change loop not tested end to end |
| 9 | Submits or approves | review page (AD approve with criteria); brief submission | demo-flow B4 (approve with scores) | submission to the brief via the UI not tested |
| 10 | Contribution appears in the portfolio | Folio evidence ledger; Publish to Folio after the brief's IP terms | demo-flow B5 (evidence row with version and verifier), B6 (house finds the designer) | Folio publish of the 3D piece not tested |

**`e2e/demo-flow.spec.ts` (13 Dec 06:40, QA server, studio v2, test-double AI): 8/8 green.**
A: the house writes a brief, the AI Project Architect drafts the plan, the house approves, and the brief is published
and listed. B1: a UI edit is saved as a version. B2: sign-off requested. B3: the AI review runs on the version (test-double
banner, visual-review disclaimer). B4: the art director scores 3 criteria and approves, and `approved_version` evidence is
recorded for the designer with Akmal as verifier on that version. B5: the Folio shows the new item, redacted for people
outside the project (verifier and scores, no project or version). B5b: the designer sees the full item with V7.
B6: the house finds the designer in talent search.

## 7. Regression baseline for the redesign

- Command: `npx playwright test` (starts the QA server on :3009 with a fresh seeded data dir per run; about 3 min on one
  worker). Static: `npm run qa`.
- Baseline: 76 passed, 2 skipped by design, 0 failed (01:47), plus `a11y-app.spec.ts` (signed-in pages) and the three
  real-404 smoke tests added after it.
- QA re-runs the full suite after each owner's redesign pass and reports regressions to the owner and the lead at once.
  Tests that read copy load the strings from `messages/en/*.json` (they follow copy changes). Tests that use accessible
  names of controls ("Save version", "Exposure", "Review V6", "Approve") must be updated if copy-v2 renames them; QA does
  that in the same pass.

## 8. Workflow coverage update (13 Dec 08:40)

Every step of the founder's 10-step workflow now has an automated check on the redesigned UI:
2c `studio.spec.ts` (New project) · 3 `workspace.spec.ts`, `rehearsal.spec.ts` · 4 `new-piece.spec.ts` (library + invalid
upload help) · 5–6 `workspace.spec.ts`, `demo-flow.spec.ts` B1 · 7a `rehearsal.spec.ts` (live studio: 8.5 s poll, 95 ms on
focus) · 7b `ai.spec.ts`, `demo-flow.spec.ts` B3 · 8 `ai.spec.ts` (compare → apply → attributed version) · 9a
`demo-flow.spec.ts` B4, `rehearsal.spec.ts`, `review.spec.ts` · 9b `submission.spec.ts` (advisory check never blocks) ·
10 `demo-flow.spec.ts` B5/B5b, `rehearsal.spec.ts` (band Emerging → Proficient) · 10b `rehearsal.spec.ts` (AI rank →
shortlist → invite → invitation in the designer's studio).
Open: a production-build run of the realtime checks (blocked by QA-030).

## 9. Phase 7 — v1 → v2, measured (13 Dec 09:15)

Same capture on both sides (`scripts/qa-audit-capture.ts` → `.sessions/shots/audit-v1` vs `audit-v2`, 84 shots each, 0
failures). Compare with `npx tsx scripts/qa-audit-compare.ts .sessions/shots/audit-v1 .sessions/shots/audit-v2`.

| Page | Words | Uppercase | Mono | Bordered | Distinct radii | Phone height | Overflow 390 |
|---|---|---|---|---|---|---|---|
| landing | 1336 → 242 | 47 → 9 | 67 → 8 | 69 → 6 | 2 → 6 | 14405 → 4375 | 0 → 0 |
| discover | 368 → 246 | 30 → 6 | 33 → 6 | 23 → 14 | 2 → 5 | 4030 → 3523 | 0 → 0 |
| briefs | 188 → 102 | 18 → 6 | 20 → 6 | 7 → 6 | 2 → 4 | 2012 → 1009 | 0 → 0 |
| brief-detail | 438 → 364 | 40 → 7 | 47 → 10 | 40 → 39 | 2 → 4 | 5621 → 4817 | 0 → 0 |
| houses | 124 → 52 | 12 → 6 | 15 → 6 | 6 → 5 | 2 → 3 | 1697 → 844 | 0 → 0 |
| house-detail | 228 → 153 | 20 → 7 | 28 → 10 | 20 → 15 | 2 → 3 | 2972 → 2148 | 0 → 0 |
| folio | 612 → 527 | 31 → 6 | 48 → 7 | 37 → 27 | 2 → 4 | 5276 → 4612 | 0 → 0 |
| credits | 542 → 1003 | 10 → 6 | 55 → 50 | 45 → 68 | 2 → 3 | 4578 → 7005 | 0 → 0 |
| signin | 317 → 228 | 22 → 6 | 25 → 6 | 15 → 14 | 5 → 5 | 3441 → 2527 | 0 → 0 |
| signup | 374 → 303 | 11 → 6 | 14 → 6 | 15 → 15 | 5 → 6 | 3270 → 2463 | 0 → 0 |
| not-found | 106 → 66 | 10 → 6 | 13 → 6 | 3 → 3 | 3 → 4 | 1651 → 880 | 0 → 0 |
| studio-signed-out | 97 → 57 | 10 → 6 | 13 → 6 | 3 → 3 | 3 → 4 | 1651 → 880 | 0 → 0 |
| designer-studio | 206 → 166 | 12 → 6 | 18 → 6 | 16 → 12 | 4 → 4 | 2416 → 1705 | 0 → 0 |
| designer-project | 556 → 504 | 24 → 6 | 21 → 6 | 49 → 46 | 3 → 3 | 5538 → 4275 | 0 → 0 |
| designer-atelier | 153 → 142 | 2 → 1 | 12 → 8 | 13 → 12 | 7 → 7 | 844 → 844 | 0 → 0 |
| designer-atelier-ai | 183 → 203 | 1 → 0 | 11 → 7 | 19 → 11 | 6 → 5 | 844 → 844 | 0 → 0 |
| designer-atelier-notes | 160 → 149 | 1 → 0 | 12 → 8 | 17 → 16 | 6 → 6 | 844 → 844 | 0 → 0 |
| designer-brief-submit | 469 → 426 | 44 → 7 | 52 → 11 | 45 → 42 | 4 → 4 | 6392 → 5564 | 0 → 0 |
| designer-folio-own | 575 → 553 | 32 → 6 | 50 → 7 | 40 → 29 | 2 → 3 | 5490 → 4855 | 0 → 0 |
| ad-studio | 217 → 174 | 12 → 6 | 18 → 6 | 19 → 13 | 4 → 4 | 2697 → 1914 | 0 → 0 |
| ad-review-open | 367 → 324 | 14 → 6 | 21 → 13 | 16 → 12 | 5 → 5 | 3099 → 2328 | 0 → 0 |
| ad-review-approved | 461 → 397 | 15 → 6 | 24 → 13 | 26 → 16 | 3 → 3 | 3118 → 2337 | 0 → 0 |
| brand-studio | 200 → 138 | 11 → 6 | 15 → 6 | 12 → 10 | 4 → 4 | 2466 → 1677 | 0 → 0 |
| brand-brief-writer | 325 → 240 | 10 → 6 | 13 → 6 | 18 → 18 | 6 → 6 | 4818 → 3830 | 0 → 0 |
| brand-talent | 270 → 203 | 13 → 6 | 19 → 6 | 19 → 10 | 5 → 5 | 3073 → 2313 | 0 → 0 |
| brand-brief-submissions | 471 → 406 | 43 → 7 | 50 → 10 | 43 → 41 | 3 → 3 | 6156 → 5360 | 0 → 0 |
| internal-design | 1304 → 1392 | 8 → 5 | 112 → 110 | 223 → 200 | 11 → 12 | 21519 → 22718 | 230 → 230 |
| internal-ai | 2910 → 2504 | 16 → 0 | 24 → 22 | 171 → 48 | 9 → 10 | 13894 → 12765 | 514 → 514 |

**Reading:** the clutter work landed. The landing went from 1,336 to 242 words, 47 to 9 uppercase runs, 67 to 8 mono runs,
69 to 6 bordered elements, and 14,405 to 4,375 px on a phone. Every product page is down to ~6 uppercase runs (the shell's
locale switch). No page overflows horizontally except the dev boards. Watch: **distinct control radii went up on public
pages** (landing 2 → 6, Discover 2 → 5). The radius tokens exist (`--radius-control` … `--radius-media`), but pages still mix
ad-hoc values; collapse them to the tokens. `/credits` grew by design (full licence texts).

**Visual QA against the references (1440, real screens):**
- Landing hero: the UNBORDERED layering works (heavy grotesk, model over the type, one pill CTA), but the cut-out covers
  "IT" in both lines, so the headline reads "MAKE / PROVE". Keep the overlap and leave each "IT" legible (shift the subject,
  or let the letters pass in front of the arm as in the reference).
- "In the studio now": the signed-off piece is a flat grey tile with its title, because no version previews are rendered
  yet. That is an "empty decorative container" (§04). Show a real garment image, the 3D viewer, or no image block.
- **The interactive 3D garment band ("Change the cloth.") never appears**, even in real-GPU Chrome (render service: no
  canvas inside `section[aria-labelledby="garment-title"]` after 45 s, no console errors). The landing therefore has no 3D at
  all (§09 "interactive 3D garment demonstration", the signature interaction). Most likely there is no renderable library
  garment yet (`public/library/catalog.json` is a skeleton). Track it with codex-engine/codex-assets.
- Discover: cinematic header photo, soft segmented tabs and soft selects match §06/§07. The briefs list is still a text
  list, not the editorial gallery of §10 (expected in uipub's next pass).

## 10. Phase 7 — joint pass at 768 and 390 (13 Dec, audit v3, real-library seed)

84 shots, 0 failures (`.sessions/shots/audit-v3`, contact sheets in `sheets/`). v2 → v3 (most growth is the richer seed:
7 briefs, 16 people, real submissions; the brief pages carry the brief's full creative direction):

| Page | Words | Uppercase | Mono | Bordered | Distinct radii | Phone height | Overflow 390 |
|---|---|---|---|---|---|---|---|
| landing | 242 → 329 | 9 → 9 | 8 → 9 | 6 → 6 | 6 → 5 | 4375 → 5027 | 0 → 0 |
| discover | 246 → 524 | 6 → 6 | 6 → 6 | 14 → 19 | 5 → 6 | 3523 → 5916 | 0 → 0 |
| briefs | 102 → 206 | 6 → 6 | 6 → 6 | 6 → 8 | 4 → 5 | 1009 → 1685 | 0 → 0 |
| brief-detail | 364 → 1199 | 7 → 8 | 10 → 11 | 39 → 58 | 4 → 5 | 4817 → 8652 | 0 → 0 |
| houses | 52 → 68 | 6 → 6 | 6 → 6 | 5 → 7 | 3 → 4 | 844 → 1113 | 0 → 0 |
| house-detail | 153 → 321 | 7 → 8 | 10 → 10 | 15 → 16 | 3 → 4 | 2148 → 3151 | 0 → 0 |
| folio | 527 → 519 | 6 → 6 | 7 → 7 | 27 → 25 | 4 → 4 | 4612 → 4193 | 0 → 0 |
| credits | 1003 → 1003 | 6 → 6 | 50 → 50 | 68 → 68 | 3 → 3 | 7005 → 7005 | 0 → 0 |
| signin | 228 → 477 | 6 → 6 | 6 → 6 | 14 → 19 | 5 → 6 | 2527 → 3676 | 0 → 0 |
| signup | 303 → 303 | 6 → 6 | 6 → 6 | 15 → 15 | 6 → 7 | 2463 → 2463 | 0 → 0 |
| not-found | 66 → 66 | 6 → 6 | 6 → 6 | 3 → 3 | 4 → 4 | 880 → 880 | 0 → 0 |
| studio-signed-out | 57 → 57 | 6 → 6 | 6 → 6 | 3 → 3 | 4 → 4 | 880 → 880 | 0 → 0 |
| designer-studio | 166 → 305 | 6 → 6 | 6 → 6 | 12 → 16 | 4 → 5 | 1705 → 2260 | 0 → 0 |
| designer-project | 504 → 1058 | 6 → 6 | 6 → 6 | 46 → 71 | 3 → 4 | 4275 → 7035 | 0 → 0 |
| designer-atelier | 142 → 171 | 1 → 0 | 8 → 7 | 12 → 14 | 7 → 7 | 844 → 844 | 0 → 0 |
| designer-atelier-ai | 203 → 169 | 0 → 0 | 7 → 6 | 11 → 13 | 5 → 5 | 844 → 844 | 0 → 0 |
| designer-atelier-notes | 149 → 251 | 0 → 0 | 8 → 9 | 16 → 24 | 6 → 6 | 844 → 844 | 0 → 0 |
| designer-brief-submit | 426 → 1326 | 7 → 8 | 11 → 13 | 42 → 64 | 4 → 6 | 5564 → 9806 | 0 → 0 |
| designer-folio-own | 553 → 539 | 6 → 6 | 7 → 7 | 29 → 26 | 3 → 3 | 4855 → 4346 | 0 → 0 |
| ad-studio | 174 → 192 | 6 → 6 | 6 → 6 | 13 → 13 | 4 → 5 | 1914 → 1978 | 0 → 0 |
| ad-review-open | 324 → 440 | 6 → 6 | 13 → 10 | 12 → 16 | 5 → 4 | 2328 → 2251 | 0 → 0 |
| ad-review-approved | 397 → 440 | 6 → 6 | 13 → 10 | 16 → 16 | 3 → 4 | 2337 → 2251 | 0 → 0 |
| brand-studio | 138 → 179 | 6 → 6 | 6 → 6 | 10 → 12 | 4 → 5 | 1677 → 2001 | 0 → 0 |
| brand-brief-writer | 240 → 240 | 6 → 6 | 6 → 6 | 18 → 18 | 6 → 6 | 3830 → 3830 | 0 → 0 |
| brand-talent | 203 → 359 | 6 → 6 | 6 → 6 | 10 → 15 | 5 → 6 | 2313 → 3311 | 0 → 0 |
| brand-brief-submissions | 406 → 1201 | 7 → 8 | 10 → 11 | 41 → 58 | 3 → 4 | 5360 → 8652 | 0 → 0 |
| internal-design | 1392 → 1392 | 5 → 5 | 110 → 110 | 200 → 200 | 12 → 12 | 22718 → 22718 | 230 → 230 |
| internal-ai | 2504 → 2504 | 0 → 0 | 22 → 22 | 48 → 48 | 10 → 10 | 12765 → 12765 | 514 → 514 |

**Holds at tablet and phone:** no page overflows horizontally; the hero stacks the model above the headline at 768 and 390,
so "MAKE IT. PROVE IT." reads whole; heavy-grotesk headings, soft controls and the brief's palette strip carry the identity;
Uzbek seed text uses ʻ (U+02BB) throughout (88 occurrences, 0 ASCII apostrophes).

**Open from this pass:**
- QA-037 (uiws, S2): review page header at 390, breadcrumb "C… / L… / L…" and a four-line link under the site header.
- QA-038 (uipub, S3): scrolling tab/filter rows clipped mid-word with no scroll cue.
- QA-036 at phone size too: the atelier's narrow view and the review compare show the dev stub's flat rectangles with raw
  part ids ("front-panel", "button-detail").
- Radii: still 4–7 distinct values per page (signup 7, Discover 6, sign-in 6, landing 5); identity's target is ≤ 4.
- Shared demo server: the brand's Talent page shows "AI unavailable — usage limit … again at 11:12 AM". An honest state,
  but a demo-timing risk for the AI steps.
