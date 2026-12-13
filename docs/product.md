# ATELIER 3D — product definition

Owner: `atelier-product` · Status: v1, hackathon day (13 Dec 2026) · Research behind it:
`docs/research/product-landscape.md`, `docs/research/product-workflows.md`.

## 1. What we are, in one line

**The professional atelier where fashion work becomes proof.** Teams develop garments together in a browser 3D atelier;
every change is an attributed, tamper-evident version; credible reviewers sign off against a house's criteria; each
sign-off becomes portable evidence on the contributor's Folio; houses discover and hire people through that evidence.

Browser 3D review alone is not the differentiator (CLO-SET and Browzwear Stylezone already offer it). The **chain** is:

```
attributed version  →  criteria-scored sign-off by a credible reviewer  →  evidence the person keeps  →  a house finds and hires them
      (Create)                     (Collaborate)                               (Prove)                         (Get hired)
```

"GitHub for fashion" is our analogy for IT judges, never our vocabulary in the product.

**Brand line (D-019):** **Make it. Prove it.** · «Создай. Докажи.» · «Yarat. Isbotla.» — the hero headline and the
tagline; said once, never repeated as a page block. Copy rules for v2: `docs/product/copy-v2.md`.

---

## 2. Personas and jobs to be done

Seed personas in brackets (`src/seed/content/people.ts`, all fictional).

| Role | Persona | Job to be done ("When…, I want…, so that…") | What they do in ATELIER | What they get |
|---|---|---|---|---|
| Fashion designer (emerging) | Nilufar, 2026 graduate, Tashkent | When I leave school with student work and a certificate, I want my work judged by people the industry trusts, so a house can hire me on evidence instead of a CV | Develops pieces and alternatives, writes design notes, answers pinned feedback, requests sign-off | House-verified evidence with criteria scores; a Folio that moves from Emerging upward for reasons she can see |
| Fashion designer (established) | Sevara, five verified projects | When I answer a new brief, I want my past verified work to speak for me, so I'm invited instead of applying cold | Same, plus leads teams | Advanced skills verified by three houses (seed: colour direction 76, brief interpretation 74, collaboration 74); invitations |
| Art director | Akmal, TOLA | When a team sends me a look, I want to see exactly what changed since my last note and score it against our brief, so my sign-off is fast, fair and on record | Compares versions, pins notes, scores criteria, approves or asks for changes, adopts alternatives | A decision trail; critique evidence only when an independent outcome agrees (D-012) |
| Textile specialist | Zarina, Margilan/Tashkent | When fabric decisions disappear under the designer's name, I want fabrication credited, so my expertise is visible | Builds the fabric board, sets scale and finish, opens fabrication/colourway alternatives | Textile selection and material realism evidence |
| 3D artist | Bekzod | I want the team to trust the digital garment (scale, materials), and my build credited | Places blocks, checks scale, prepares presentation, imports GLB from CLO/Browzwear | Digital garment build evidence (when they import or replace a garment) |
| Stylist | Laylo | I want styling tried on the real piece and credit for the look | Adds and arranges accessories; styling alternatives | Styling and look composition evidence |
| Photographer | Elena | I want lookbook light and camera set once, reused, and credited | Environment, exposure, camera views; renders | Presentation and lighting evidence |
| Model | Aziza | When I find a fit problem at a fitting, I want it pinned where it is and tracked until fixed, and credit for catching it | Fit notes on the 3D piece from physical toile fittings; designers must resolve them | Fit assessment evidence (mentor verification today; CR-6 proposes resolved fit notes) |
| Brand representative | Dildora (TOLA), Freja (Halde Mørk) | When I need people for a capsule, I want to brief openly, follow work against my criteria and find people by verified outcomes, so I hire faster with less risk | Publishes briefs (AI Project Architect drafts the plan; a person approves), reviews submissions, searches talent, shortlists, invites | Teams formed around their brief; ranked candidates whose every claim cites evidence |
| Mentor | Gulchehra, Ustaxona school | When my student does good work, I want my verification to travel with them, with my name on it | Verifies learners' evidence; educational notes | Their name on verified evidence (credibility tier of an education partner) |

Cultural anchors that make this native, not translated: the CIS **art and technical council** approving a reference
sample against criteria (our sign-off); the line review's **adopt/cancel** (our Adopt); the **ustoz–shogird**
(master–apprentice) bond (our mentor verification); the editorial **masthead** of role credits (our credits).

---

## 3. The end-to-end demo narrative

### 3.1 The flow — "one overshirt, from feedback to a job offer"

| # | Pillar | Who | What happens on screen | What it proves |
|---|---|---|---|---|
| 1 | Brief | Freja (Halde Mørk) | Opens the unpublished draft "Resort 2028"; runs **AI Project Architect** live; edits the plan (roles, milestones, tasks, criteria); approves it | AI structures a creative brief; a person decides |
| 2 | Create | Nilufar (designer) | Opens TOLA's overshirt in the atelier. Akmal's pinned note on the collar is open: "the sand collar cuts the line at the neck". She makes the collar tonal and the buttons mosaic teal; the viewport shows it at once; the change list shows exactly what changed | A functional 3D atelier, feedback anchored on the garment |
| 3 | Create + AI | Nilufar | Saves **V6**; the AI drafts the design note from the deterministic diff; she edits it; credits are filled from who changed what | Attributed, tamper-evident versions; AI narrates, never computes |
| 4 | Collaborate | Nilufar | Runs the **AI Creative Director** against TOLA's brief: criteria scores, observations pinned on parts, a proposal previewed in the scene before anyone accepts it; labelled "visual review — not a manufacturing or fit validation". Requests sign-off | AI with context (brief, version, notes, rendered views), human approval |
| 5 | Collaborate | Akmal (TOLA's AD) | Opens the sign-off: V3 → V6 compare, his resolved note, the model's fit note from the toile fitting, the Indigo night colourway kept as a second lane. Scores the five criteria and **approves** | Fashion review: curation, criteria, multi-role credits |
| 6 | Prove | Nilufar's Folio | The approval appears as evidence: verified by Akmal (TOLA), criteria scores, date. Colour direction moves **Emerging → Proficient** (13 → 35, from platform's replay of the seed through the real services; her graduation approval came from a freelance AD without verified standing, so it counts little), and the Folio shows why. Brief interpretation and collection coherence appear (two capsule pieces are now approved). Compare Sevara (ten verified items, four projects, three houses: Advanced) with Jasur (94 versions and 100 notes recorded but not counted; his three verified items leave him Emerging) | Evidence-based skills; activity is not expertise |
| 7 | Get hired | Freja (Copenhagen) | Searches talent for "Archive Tailoring"; **AI Talent Intelligence** ranks candidates and every claim cites evidence ids; she sees Nilufar's TOLA approval and scores, while TOLA's unreleased capsule stays private (IP terms). She shortlists Nilufar and **invites** her | Portable proof across houses; privacy and proof at the same time; the human decides |

### 3.2 Why this is stronger than the brief's §12 scenario

1. **It starts inside a real review loop**: feedback already given, answered on the garment. That is how fashion works.
   A blank-slate edit wouldn't show it.
2. **The verifier is credible and the evidence is honest**: the house's own art director approves, and only the skills
   the designer actually demonstrated (her colour changes) are recorded (D-012).
3. **"Get hired" is a different house** (Copenhagen discovering a Tashkent graduate). The proof is portable; that is the
   whole point of a professional network, and the Uzbekistan story (local talent becoming visible internationally).
4. **Privacy is demonstrated, not claimed**: Freja sees who verified what and how it scored, not TOLA's capsule.
5. **The anti-volume principle is visible**: a prolific persona with little verified work does not outrank five real
   projects.
6. **The AI Architect is shown honestly**, live on a draft, instead of narrating an AI step over a human-written plan.

Script with clicks and words: `docs/demo-script.md`.

---

## 4. MVP scope — built now vs postponed

Status column is maintained with the lead as features land (see the demo script's status table).

| Capability | MVP | Notes |
|---|---|---|
| Browser 3D atelier: per-part fabric, colour, finish, pattern scale, visibility, accessories, presentation, pinned notes | **P0 — build** | Library garments + GLB/glTF import (CLO and Browzwear both export glTF) |
| Versions: hash chain, compare, alternatives (colourway · fabrication · silhouette · styling), adopt, restore | **P0 — build** | D-007 |
| Sign-off with the brief's weighted criteria; request changes; decision trail | **P0 — build** | |
| Evidence + Folio with scope-aware skills, credibility tiers, "recorded, not counted" activity | **P0 — build** | D-011, D-012 |
| AI Creative Director, change-note drafting, Project Architect, Talent Intelligence | **P0 — build** | Codex bridge; real run steps; "AI unavailable" state when it is |
| Briefs: publish with an approved plan, teams, submissions, shortlist, select, invitations | **P1 — build** | |
| Realtime presence, live notes and versions | **P1 — build** | SSE, no CRDT (D-008) |
| Line board on the project page; parallel approved colourways | **P1 — build** | D-013 |
| uz · ru · en with fashion-native vocabulary; demo personas | **P0 — build** | D-product-1 |
| Colour difference (ΔE) in the change list | P1 — next | Deterministic, cheap |
| Materials-list export (digital конфекционная карта) for factories/PLM | P1/P2 — next | |
| Physical-sample evidence (fitting and sample photos signed off) | P2 | Opens evidence to models, pattern makers, technologists |
| Open Badges 3.0 / VC export of evidence | P2 | Evidence rows already map 1:1 |
| U3M fabric import | P2 | Physics kept as metadata, never simulated |
| Pattern editing, cloth simulation, fit validation, sizing | Not planned | CLO/Browzwear's job; we interoperate through GLB |
| Payments, contracts, marketplace | Not planned for MVP | Brief compensation is stated, not processed |

---

## 5. Vocabulary (core set; full table with sources in `research/product-workflows.md` §4)

| EN | RU | UZ |
|---|---|---|
| House | дом моды | moda uyi |
| Brief | бриф | brif |
| Piece | изделие | buyum |
| Version · design note | версия · пояснение к версии | versiya · versiya izohi |
| Alternative · colourway · the Line | вариант · цветовой вариант · основная линия | variant · rang varianti · asosiy liniya |
| Adopt | принять в линию | liniyaga qabul qilish |
| Sign-off · approve · request changes | утверждение · утвердить · отправить на доработку | tasdiqlash · tasdiqlash · qayta ishlashga qaytarish |
| Note · fit note · fitting | заметка · замечание по посадке · примерка | izoh · kiyib koʻrish izohi · kiyib koʻrish |
| Credits | авторство | mualliflik |
| Evidence · Proof of Skill | подтверждение · подтверждённые навыки | dalil · tasdiqlangan koʻnikmalar |
| Folio | портфолио | portfolio |
| Mentor · learner | наставник · учащийся | ustoz · shogird |
| Shortlist · talent | шорт-лист · специалисты | saralanganlar · mutaxassislar |

Role and skill labels: `messages/<locale>/{roles,skills}.json` (tested for coverage and Uzbek ʻ/ʼ orthography).

---

## 6. Success metrics

Definitions and targets are **hypotheses to test after launch**, not results.

**North star — verified evidence items earned per active professional per quarter.** It moves only when the whole
chain works: work done → reviewed by a credible person → recorded.

| Metric | Why it matters | First target (hypothesis) |
|---|---|---|
| Time to first verified evidence (join → first approval/verification) | Speed of the education → employment bridge | < 6 weeks for brief participants |
| Sign-off turnaround (request → decision, median) | Collaboration health; reviewers' load | < 3 working days |
| Credibility mix: share of evidence from house reviewers or education partners | Evidence quality, anti-collusion | > 60% |
| Brief outcome rate: briefs ending in a selection; selected members invited or placed within 90 days | "Get hired" is real | > 70% · > 30% |
| Discovery: shortlist entries found through talent search or AI recommendation | Brands discovering beyond their network | > 40% |
| AI citation integrity: recommendation claims with valid evidence ids (dropped claims shown) | Explainable AI by construction | 100% shown / dropped claims < 10% |
| AI usefulness: Creative Director proposals previewed; accepted; change-note drafts kept with light edits | AI solves real work | > 50% previewed; > 20% accepted |
| Anti-volume check: correlation between saved-version count and skill score | The core promise ("100 meaningless contributions…") | ≈ 0 |
| Trust: private-project leaks; Folio numbers without an evidence link | Privacy and explainability | 0 · 0 |

Hackathon success: after five minutes a judge can say the chain back — version → sign-off → evidence → hired — and
can point to one thing only a fashion product would do (pinned fit notes from a physical fitting, criteria from a
house brief, credits per role, IP-respecting privacy).

**Business model hypothesis (not built):** houses pay for briefs and talent search; education partners pay for verified
programmes; individuals are free. Evidence stays the individual's.

---

## 7. Principles we hold the product to

- Never fabricate AI output, contributions or achievements; seed data is labelled "Demo data".
- Activity is recorded and shown, never counted toward skills.
- AI is a credited tool, never an author; nothing AI proposes changes a design until a person accepts it.
- Visual review ≠ manufacturing or fit validation, and the UI says so.
- Private by default; publication follows the brief's IP terms.
- Privacy and proof together: evidence from a project the viewer cannot open still shows who verified it, their role,
  the published brief, the criteria scores and the date — never the design, the version or the contribution text
  (platform `EvidenceDTO.redacted`). A house can trust a candidate's work without seeing another house's collection.
- Every number on a Folio links to the evidence behind it.

## 8. Change requests (status)

| CR | Request | Status |
|---|---|---|
| CR-1 | Scope-aware evidence skills | Accepted · D-012 · `src/lib/evidence-skills.ts` |
| CR-2 | Verifier credibility tiers, pair decay | Accepted · D-012 · platform scoring |
| CR-3 | Critique evidence only with an independent outcome | Accepted · D-012 |
| CR-4 | Line board on the project page | Accepted · D-013 · uiws |
| CR-5 | Approved colourways as parallel lanes | Accepted · D-013 · uiws |
| CR-6 | Model's resolved fit notes → fit assessment evidence on approval | Accepted · D-014 · `evidenceSkills({ resolvedFitNotes })` |
