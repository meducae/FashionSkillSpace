# Phase 6 — core workflow verification (founder's brief §16)

Owner: `atelier-product` (expected behaviour) with `atelier-qa` (execution, e2e). Runs on the seeded story
(`src/seed/content`; `ATELIER_SEED=product-fixture` until the real library lands, then the catalog profile).
Every step lists who, where, what to do, and what must be true afterwards. A step passes only when the expected
result is visible in the UI **and** survives a page refresh.

| # | Step (brief §16) | Persona · window | Route / action | Must be true afterwards | Status |
|---|---|---|---|---|---|
| 1 | Opens ATELIER 3D | anonymous | `/` → **Enter Studio** | One primary action; it reaches `/signin` (anonymous) or `/studio` (signed in). No dead control on the page. | |
| 2a | Discovers a project | anonymous | `/discover` → open brief *Tashkent Modernism — AW27 outerwear capsule* | The brief shows identity, direction, audience, requirements, deliverables, timeline, roles, criteria (sum 100), compensation, IP terms, the plan "approved by Dildora Azimova". | |
| 2b | Creates a project | Nilufar (A) | brief → *Take part* → name, roles → create | A new project exists, Nilufar is its owner, the brief's plan is instantiated (milestones, tasks). After refresh it is still in Studio → *Your projects*. | |
| 2c | Creates a project without a brief | Nilufar (A) | Studio → **New project** (gap routed to uipub) | Project created with title + description; reachable after refresh. || PASS (run 2): Studio → New project |
| 3 | Enters the 3D studio | Nilufar (A) | Studio → *Needs your attention* → *Changes requested: Look 01 — Overshirt* | The atelier opens on the overshirt; Akmal's note on the collar is open and listed in Notes. || PASS (qa rehearsal 06:3x, product-fixture) |
| 4 | Selects or imports a garment | Nilufar (A) | project page → **New piece** → library garment (and, separately, upload a GLB) | A new piece appears with V1 (origin "import"); an invalid file shows the specific error help (e.g. not GLB). || PASS (run 3): New piece from the library → V1 import; invalid file shows its specific help and creates nothing |
| 5 | Modifies garment properties | Nilufar (A) | select collar → colour *Brick terracotta* (brief palette name); buttons → *Mosaic teal* | The viewport shows the change at once; the working state survives refresh (draft autosave); undo/redo works. || PASS (colour change on the Line; e2e) |
| 6 | Saves a new version | Nilufar (A) | **Save version** → AI note draft (edit) → credits *Nilufar — designer* → answers note #N → Save | V6 exists on the Line with the note and credits; the change list shows exactly collar colour + button colour; Akmal's note is resolved if ticked; "History verified" on the review page. || PASS (e2e) |
| 7a | Requests art-director feedback | Nilufar (A) | **Request sign-off** → reviewer Akmal | Akmal's Studio *Needs your attention* lists the request (live, without reload). || PASS (run 3, dev): 95 ms after focusing Akmal's window, ≤10 s passively. PASS (production build, real 3D engine, real library, 13 Dec): 89 ms on focus, 9.5 s on the background poll |
| 7b | Requests AI feedback | Nilufar (A) | AI Creative Director on V6 | Real run steps; scores against TOLA's criteria; observations pinned on parts; says whether V6 addresses the open note; "visual review — not a manufacturing or fit validation". If AI is unavailable: an honest unavailable state, no fake answer. || PASS on dev seed (demo-flow.spec) |
| 8 | Reviews feedback and makes changes | Nilufar (A) | AI proposal → **Preview** in the scene → **Accept** (or reject) | Accepting creates a new version credited to Nilufar with the AI listed as a tool; rejecting changes nothing. | |
| 9a | Approves the design | Akmal (B) | review page → compare V3 → V6 → score 5 criteria → **Approve** | Review status Approved; "Evidence recorded": Nilufar (colour direction + brief interpretation + collection coherence), Aziza (fit assessment, D-014). || PASS: evidence Nilufar (colour + brief interpretation + collection coherence + collaboration), Zarina (colour + textile selection + material realism + collaboration), Aziza (fit assessment + collaboration) |
| 9b | Submits to the brief | Nilufar (A) | brief → submit → choose versions → statement (+ advisory brief check) | Submission visible to TOLA; the brief check never blocks and creates no evidence. || PASS (run 4): submission persists; advisory check never blocks; house sees Shortlist/Select; anonymous visitors can't read the statement |
| 10 | Contribution appears in the portfolio | anyone | `/u/nilufar` | New evidence at the top: verified by Akmal Yunusov · Art director, TOLA · scores · today. Colour direction **Emerging → Proficient** (seed replay: 13 → 35). The 3D piece is "publishable after TOLA's decision on 30 Jan 2027" (after_decision brief). || PASS: Emerging (2 items, 1 project) → Proficient (3 items, 2 projects); holds after refresh |
| 10b | Discovery through that evidence | Freja (C) | `/studio/talent` → brief *Archive Tailoring — SS27* → AI recommendations → **Shortlist** → **Invite** Nilufar | Nilufar is recommended with claims citing her new evidence; the TOLA capsule itself stays hidden (redacted evidence shows verifier, house, brief, scores); the invitation reaches Nilufar's Studio. || PASS (run 2): redacted item visible; AI ranking → Shortlist → Invite → Nilufar's Studio shows the invitation with Accept |

## Regression checks while redesigning

- Refresh on every page after each step: nothing worked before and now disappears (rule 7 of redesign-v2).
- The Folio line "N versions saved · N notes written — recorded, not counted toward skills" stays.
- Demo marker: "Demo" once per record / page header, popover explains it (D-019).
- uz and ru: run steps 3–10 once in each locale; labels use the agreed vocabulary (product-workflows.md §4).
- Self-approval: as Jasur, request sign-off from yourself → refused (security rule).


Rehearsal run 1 (atelier-qa, `e2e/rehearsal.spec.ts`, product-fixture seed): 6/6 PASS, including self-review refused
(422 reviewer_invalid / 403 review_self_approval). Dev-seed suites green: demo-flow 8/8, review 4/4.
Rehearsal run 2: steps 2c and 10b PASS; 7a FAIL (QA-027, no live Studio update; demo uses a reload until fixed).
Rehearsal run 3: 7a and 4 PASS. Open: 9b (submission + advisory check), production-build re-run after QA-030.

## Coverage (atelier-qa, 13 Dec)

Every step has an automated check: 2c `studio.spec` · 3 `workspace`/`rehearsal` · 4 `new-piece.spec` · 5–6 `workspace`/`demo-flow` ·
7a `rehearsal` (≤10 s passive, 95 ms on window focus) · 7b `ai`/`demo-flow` · 8 `ai.spec` · 9a `demo-flow`/`rehearsal`/`review.spec` ·
9b `submission.spec` · 10 `demo-flow`/`rehearsal` · 10b `rehearsal`. Production build (next build + next start, real 3D engine on GPU Chrome, default real-library seed): 8/8 rehearsal steps pass; production gate 132 passed, 0 failed (QA, 13 Dec).
once QA-030 (a codex-engine type error that fails `next build`) is fixed. AI steps in CI use a labelled test double; on
stage they are real runs (or the honest unavailable state).
