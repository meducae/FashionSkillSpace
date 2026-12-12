# How fashion teams actually work — and what it means for ATELIER 3D

Owner: `atelier-product` · Researched 2026-12-13. Sources are linked inline; most practitioner sources are industry
blogs and vendor pages (marked *vendor*), so the stage names below are a *common pattern*, not a universal standard —
brands and factories name and order them differently.

---

## 1. Development stages, gates and who decides

| Stage | What happens | Who decides | Artefacts | ATELIER 3D's role | What 3D cannot settle |
|---|---|---|---|---|---|
| Concept | Mood, colour and material direction for the season or the brief | Creative / design director, art director | Mood board, palette, swatches | The brief's identity (palette, references); AI brief-compliance review | — |
| Design & line building | Pieces sketched and developed; alternatives explored | Designers, with the AD | Sketches, line plan | Pieces, alternatives (colourway · fabrication · silhouette · styling), versions with design notes | — |
| Line / range review | Leadership reviews the assortment for "silhouette and color merch alignment"; afterwards each style is communicated as **"cancelled/adopted"** ([Kohl's vendor guide](https://link.kohls.com/content/dam/klink/pdfs/Factory%20Direct%20Vendor%20Guide%20to%20Meetings.pdf), [Kohl's ASHO](https://link.kohls.com/content/dam/klink/pdfs/Adopted_Style_Handoff_Process_ASHO_Footwear.pdf)) | Leadership / merchandising / AD | Line board, line sheet | **Adopt** an alternative; a project-level view of all pieces side by side (recommended, §6) | — |
| Proto (first) sample | Checks style and overall look; fit and fabric detail not yet the point ([Techpacker](https://techpacker.com/blog/12-types-of-garment-samples-you-should-know-about-for-apparel-production/), [Uphance](https://www.uphance.com/blog/the-types-of-garment-samples-in-apparel-production/)) | Designer, product developer | Proto | A 3D version replaces early protos for *look* decisions | Construction |
| Fit sample(s), fittings | Measurements and fit on a fit model; fit comments | Technical designer + designer | Fit comments, measurement sheet | **Fit notes** pinned on the 3D garment record what the fitting found; designers must resolve them | Final fit — 3D fit is "only trustworthy against blocks that have been checked against real garments" ([CLO-SET guide](https://style.clo-set.com/ko/resources/article/0c19894871744193a1e2d4c62760dc4f), *vendor*) |
| Colour / fabric / trim approvals | Lab dips, strike-offs, fabric and trim sign-off | Designer, AD, sourcing | Approved swatches | Fabric and colour per part in the version; deterministic diff of every change | Hand feel — "3D cannot answer this. Physical can." (same CLO-SET guide) |
| Salesman samples (SMS) | Samples for showrooms and buyers ([Uphance](https://www.uphance.com/blog/the-types-of-garment-samples-in-apparel-production/)) | Sales / buyers | SMS | Approved versions + presentation renders | — |
| Pre-production (PP) sample | Made in actual fabrics and trims, approved before bulk by the buyer or buying house's technical people ([onlineclothingstudy](https://onlineclothingstudy.com/?p=11179)) | Buyer / technical | PP sample | Out of scope for the MVP | Manufacturability |
| Top of production (TOP) | Pulled from bulk, checked against the approved PP ([makersrow](https://makersrow.com/blog/7-stages-of-apparel-samples/)) | QC | TOP | Out of scope | — |

**Where 3D genuinely helps.** Drape is reliable on measured fabric data and approximate otherwise; 3D is trusted for
silhouette, proportion and fit *direction*; physical samples remain the final word on hand feel, unfamiliar fabrics and
factory manufacturability ([CLO-SET guide](https://style.clo-set.com/ko/resources/article/0c19894871744193a1e2d4c62760dc4f),
[Browzwear on draping](https://browzwear.com/blog/digital-draping-vs.-physical-draping-what-design-leaders-gain-and-give-up-at-each-stage-of-development), both *vendor*).
ATELIER 3D works in the early, decision-heavy half of this table: concept → line review → colour/material approval.
That is also where creative people's judgement — the thing a Folio must prove — is exercised.

---

## 2. The post-Soviet frame that Tashkent professionals train in

Garment development in the CIS has a formal approval vocabulary that maps directly onto our model:

- **Художественно-технический совет (ХТС, "худсовет")** — the interstate standard GOST 15.007-88 assigns the
  evaluation of a prototype's *artistic and aesthetic* indicators "for alignment with the direction of assortment and
  fashion" to an art and technical council, which also approves reference samples
  ([GOST 15.007-88 text](https://meganorm.ru/Data1/19/19903/index.htm)).
- **Образец-эталон** (reference sample) — "a product of one article and model, against which manufactured products are
  compared by artistic and aesthetic indicators" (GOST R 55306-2012, [text](https://meganorm.ru/mega_doc/norm/gost-r_gosudarstvennyj-standart/17/gost_r_55306-2012_natsionalnyy_standart_rossiyskoy.html)).
- **Конфекционная карта** — a document with a short description of the model and samples of every material needed for
  mass production (same standard).

| Their institution | Our object |
|---|---|
| ХТС scoring a prototype's artistic indicators | **Sign-off** with weighted criteria scores against the brief |
| Approved образец-эталон | The **approved version** — an immutable, hash-verified reference state |
| Конфекционная карта | A version's **materials list** (fabric, colour, finish per part) — exportable later as a hand-off |

Whether these standards are binding in Uzbekistan today was not verified; the point is vocabulary and mental model —
a council approving a reference sample against criteria is familiar to anyone trained in this tradition. We can say
"sign-off" in English and "утверждение" in Russian and be understood immediately.

---

## 3. What is fundamentally different from software collaboration

1. **Judgement is visual and spatial.** Feedback points at a place on a garment; Browzwear's browser review supports
   "visual annotations … inside the style view" ([Browzwear help](https://help.browzwear.com/en/collections/17211859-collaboration)).
   → Notes pinned to the 3D surface; diffs shown as before/after plus colour/fabric chips, not text lines.
2. **Curation, not merging.** Line reviews *adopt* or *cancel* styles (Kohl's, above). Nothing is merged line-by-line.
   → Alternatives + Adopt.
3. **Several alternatives can ship together.** A style is commonly offered in several colourways; a colourway
   alternative is not a temporary branch waiting to be merged. → An approved colourway can stay a parallel lane with its
   own approved head; "Adopt" is only for replacing the line. (Practitioner knowledge; consistent with CLO's glTF
   export offering a *Colorway* option per style — [CLO help](https://support.clo3d.com/hc/en-us/articles/360051525034-glTF-2-0-GLTF-GLB-File).)
4. **Taste is judged by credible people against criteria**, not by tests — the ХТС, the AD, the buyer. → Proof of Skill
   is reviewer-verified and weighted by who verified it.
5. **Physical truth outranks the screen** for hand feel and final fit (§1). → AI review is labelled visual; evidence says
   what it proves (approved visual direction), never "pattern-making" or "fit" unless a fitting is recorded.
6. **Credits are role-based mastheads.** models.com's database credits photographer, stylist, hair, make-up and casting
   per editorial ([models.com help](https://help.models.com/article/13/how-does-the-database-work)); Behance separates
   co-owners from display-only credits ([Behance help](https://help.behance.net/hc/en-us/articles/204483494-Guide-Co-owning-And-Crediting)).
   → Credits per role on every version, generated from what each person changed.
7. **Unreleased collections are confidential** and teams span companies (house, freelancers, mill, factory).
   → Private by default; access per project and brief, not per organisation; publication is an explicit act bounded by
   the brief's IP terms.
8. **Seasons and deadlines.** Work is calendar-bound (a brief's submission date, a line review). → Briefs carry a
   timeline; plans carry milestones.

---

## 4. Terminology (uz · ru · en) — what the product says

Principles: use the words a Tashkent atelier or factory uses; prefer established Russian industry terms in Russian;
in Uzbek Latin, prefer native words where they are in professional use (andoza, mato, tikuvchi, bichuvchi) and accept
established loanwords (brif, kolleksiya, lukbuk, stilist). Avoid a word that means two things on one screen: Russian
*модель* is both a garment design and a fashion model, so a piece is *изделие* (uz *buyum*) and *модель / model* is the
person.

| EN (UI) | RU | UZ (Latin) | Note |
|---|---|---|---|
| House | дом моды | moda uyi | Brand page |
| Brief | бриф | brif | Agency loanword in both languages; *техническое задание (ТЗ)* is the formal Russian synonym |
| Project | проект | loyiha | |
| Plan · milestone · task | план · этап · задача | reja · bosqich · vazifa | |
| Piece | изделие | buyum | Avoids the *модель* collision; *tikuv buyumi* is the industry phrase |
| Version | версия | versiya | |
| Design note | пояснение к версии | versiya izohi | The "why" of a version |
| Alternative | вариант | variant | |
| Colourway · fabrication · silhouette · styling | цветовой вариант · вариант ткани · силуэт · стайлинг | rang varianti · mato varianti · siluet · stayling | Alternative kinds |
| The Line | основная линия | asosiy liniya | `main` alternative |
| Adopt | принять в линию | liniyaga qabul qilish | Industry verb (line review "adopted") |
| Restore | восстановить | tiklash | Creates a new version |
| Sign-off | утверждение | tasdiqlash | Cf. ХТС approval (§2) |
| Sign-off request | запрос на утверждение | tasdiqlash soʻrovi | |
| Approve · request changes | утвердить · отправить на доработку | tasdiqlash · qayta ishlashga qaytarish | |
| Criteria · score | критерии · оценка | mezonlar · baho | |
| Note · pinned note | заметка · метка на изделии | izoh · buyumdagi belgi | |
| Fit note | замечание по посадке | kiyib koʻrish izohi | *посадка* = how a garment sits; colloquial uz *primerka* |
| Fitting | примерка | kiyib koʻrish (primerka) | |
| Sample · reference sample | образец · образец-эталон | namuna · etalon namuna | |
| Pattern (pieces) · pattern maker | лекала · конструктор (конструктор-модельер) | andoza (lekalo) · konstruktor | Not edited in ATELIER; used in copy and research |
| Tech pack | техническое описание (ТО) | texnik tavsif | |
| Materials card | конфекционная карта | konfeksion karta | Loanword; unverified in uz usage |
| Fabric · lining · trims | ткань · подкладка · фурнитура | mato · astar · furnitura | |
| Collar · sleeve · hem · button | воротник · рукав · низ изделия · пуговица | yoqa · yeng · etak · tugma | Part names in notes |
| Collection · lookbook · mood board | коллекция · лукбук · мудборд | kolleksiya · lukbuk · mudbord | |
| Atelier (workspace) | ателье | atelye | |
| Seamstress · cutter · technologist | швея · закройщик · технолог | tikuvchi · bichuvchi · texnolog | Production roles (context) |
| Dress form | манекен | maneken | |
| Credits | авторство | mualliflik | Masthead of who did what |
| Folio | портфолио | portfolio | Brand term "Folio" stays in English UI |
| Evidence · verified by | подтверждение · подтвердил(а) | dalil · tasdiqladi | |
| Proof of Skill | подтверждённые навыки | tasdiqlangan koʻnikmalar | |
| Mentor · learner | наставник · учащийся | ustoz · shogird | *Ustoz–shogird* is the native master–apprentice pairing |
| Shortlist · submission | шорт-лист · работа на бриф | saralanganlar · topshirilgan ish | |
| AI | ИИ | SI (sunʼiy intellekt) | |

Role names (messages/*/roles.json): Fashion designer · Дизайнер одежды · Kiyim dizayneri; Art director · Арт-директор ·
Art-direktor; Textile specialist · Специалист по текстилю · Tekstil mutaxassisi; 3D artist · 3D-художник · 3D-rassom;
Stylist · Стилист · Stilist; Photographer · Фотограф · Fotograf; Model · Модель · Model; Brand representative ·
Представитель бренда · Brend vakili; Mentor · Наставник · Ustoz.

Sources for usage: Uzbek garment-construction textbooks and theses use *model eskizi*, *konstruksiya*, *andoza
tayyorlash* ([Ziyonet thesis](https://api.ziyonet.uz/api/uzc/library/download?book_id=118294)); Tashkent atelier listings
in Uzbek use *atelye*, *buyurtma asosida tikib beramiz* ([OLX](https://www.olx.uz/d/obyavlenie/majnun-ms-tikuvchilik-uyi-atelye-ID4htQ8.html),
[Glotr](https://glotr.uz/uz/uslugi-atele-p-1155807/)); Russian terms from GOST (§2) and job postings. Terms not found in a
source are marked or follow common professional usage; Uzbek copy should be read once by a native fashion professional
before the demo.

---

## 5. Where our concept is weak — and the fix

1. **"GitHub for fashion" is our analogy, not our message.** Most fashion people do not use GitHub. Keep it for the
   pitch to IT judges; in the product and to fashion judges say "the atelier where work becomes proof".
2. **Browser 3D review is not unique** (CLO-SET, Stylezone already do it — landscape §2). The differentiator is the chain
   *attributed version → criteria-scored sign-off by a credible reviewer → portable evidence*. The demo must land that.
3. **Evidence can over-claim.** If any approved version evidences all of a role's skills, a designer who only changed a
   colour gets "silhouette design" evidence. **Fix (requested from lead/platform):** derive evidence skills from what
   actually changed — `ROLE_SKILLS[role] ∩ skills(changed scopes)`: colour → colour direction; fabric/pattern →
   textile selection, material realism; finish → material realism; accessories → styling; presentation → presentation &
   lighting; base garment imported/replaced by the contributor → silhouette design, digital garment build; brief
   criteria scored → brief interpretation; ≥2 approved pieces in one project → collection coherence; ≥2 roles credited →
   collaboration. The skills.json `evidence` lines already describe this rule.
4. **Verifier credibility can be gamed.** Anyone can call themselves an art director; two friends can approve each
   other. **Fix:** credibility tiers — reviewers acting for the brief's house (verified brand member) and mentors of a
   verified education partner rank highest; an AD who is also a team member ranks lower than an external one; repeated
   approvals between the same pair have diminishing weight; self-approval stays zero.
5. **"Critique" evidence risks rewarding volume.** A reviewer earning evidence for every review given is activity. **Fix:**
   critique evidence only when an independent outcome agrees (e.g. the work the reviewer approved was later selected by
   the house), or weight it very low.
6. **Production skills are invisible.** Uzbekistan's shortage is felt in production too (pattern makers, technologists,
   seamstresses — hackathon materials), and a visual 3D tool cannot prove those. Be explicit in the product: ATELIER
   evidences *design-development* skills today; physical-sample evidence is the next step (§6).
7. **Cold start of a two-sided network.** Houses will not post briefs without talent and vice versa. Start where both
   already meet: education providers running brand-set briefs (UAL-style live briefs; the new Tashkent International
   Fashion Academy's dual education — landscape §7) and local houses building their own labels.
8. **AI and authorship.** The hackathon deck flags that "AI learns from other people's models — authorship is an open
   question". Our answer must be visible: AI is credited as a tool, never as an author; AI proposals become versions only
   when a person accepts them; the product should state what is sent to the AI provider when a review runs.

---

## 6. Capabilities we overlooked (ranked)

| # | Capability | Why it matters in fashion | Cost | Proposed priority |
|---|---|---|---|---|
| 1 | **Line board** — all pieces of a project side by side (line heads + palette strip), adopt/cancel from there | This *is* the line review; the AD judges coherence across pieces, not one garment | Low (UI over existing data) | P1 (project page) |
| 2 | **Scope-aware evidence** (§5.3) | Keeps Proof of Skill honest | Low (pure function over `diffStates`) | P0 |
| 3 | **Colour difference in the change list** (ΔE between hex values, e.g. "shell shifted ΔE 14 towards terracotta") | Colour approval is a core gate; magnitude matters more than hex codes | Low (deterministic) | P1 |
| 4 | **Materials list export** per approved version (part → fabric, colour, finish + previews) — a digital конфекционная карта | First hand-off a factory or PLM can quote from; the step after sign-off | Low–medium | P1/P2 |
| 5 | **Approved colourways as parallel lanes** (§3.3) | Real assortments ship several colourways | Low (UI wording + approval marks) | P1 |
| 6 | **Physical-sample evidence** — attach fitting/sample photos to a version, sign off the physical sample | Bridges digital and physical; lets models, pattern makers and technologists earn evidence | Medium | P2 |
| 7 | **Open Badges 3.0 export** of evidence | Portability into wallets, LinkedIn, school records | Medium (signing keys) | P2 |
| 8 | **U3M import** into the project fabric library | Lets mills bring real digitised fabrics | Medium | P2 |
| 9 | **Public brief Q&A** (answers visible to every participant) | Fairness in open briefs; AI Architect already drafts questions for the brand | Low | P2 |
