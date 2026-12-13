# ATELIER 3D — judge demo script

Owner: `atelier-product`. The story is defined in `docs/product.md` §3. The seed that sets the stage is
`src/seed/content/**`: the live project "Concrete & Clay — TOLA AW27" and the personas below.

**Shape (5:00):** the problem (0:30) → **the chain in under three minutes**: version → sign-off → evidence →
discovery (0:30–3:20) → AI in depth (3:20–4:30) → close (4:30–5:00). A 60-second version and an Uzbek version follow.

---

## 0. Before you go on stage (15 minutes before)

1. **Fresh seed** on the demo server (lead runs `npm run db:seed`; the live demo is http://127.0.0.1:3000).
   Check: Nilufar's Folio shows *Colour direction — Emerging*. TOLA's overshirt shows Akmal's **open** note on the collar.
   Jasur's Folio opens on one piece, *Chinor polo: matte jersey finish*.
   Then render version previews for the seeded history (`scripts/3d-render-previews.ts`, run by the lead outside
   sandboxes), so the timeline, Discover and Folio show garments instead of "No preview yet".
2. **AI health**: open `/api/ai/health` → it must say the AI is available. If not, use the fallbacks in §6.
   **3D**: use Chrome with hardware acceleration on; the atelier renders the garment in real 3D. After any library
   update, hard-reload every window.
3. **Three browser windows**, each its own profile or incognito session, signed in from `/signin` → *Demo access*:
   - **A: Nilufar Ergasheva** (Talent), opened on her Studio (*Needs your attention* shows Akmal's changes request).
   - **B: Akmal Yunusov** (Direction & sign-off), opened on Studio → *Overview* (sign-off queue).
   - **C: Freja Holm** (Houses), opened on Studio → *Talent*, brief *Archive Tailoring — SS27* selected.
4. **Start two real AI runs about two minutes before you speak**, so they finish while you talk. Both are real; say so
   if asked.
   - In **A**: open *Look 03 — Dress* → AI panel → run the **Creative Director** review → go back to *Look 01 — Overshirt*.
   - In **C**: Studio → *Your house's briefs* → *Resort 2028 — knitwear from archive jersey* → **Continue the draft**
     (`/studio/briefs/new?draft=b-resort-2028`) → **Draft a plan with AI** (Project Architect) → return to *Talent*.
5. Screen: 1920×1080, browser zoom 90%, UI language **English** (or **Oʻzbekcha** for the Uzbek script). Content stays
   in each author's language: TOLA writes English, the model's fit notes are Uzbek, the photographer writes Russian.
   That is deliberate.
6. Close everything else. Turn notifications off.

## 1. Live-build status (update before rehearsal)

| Step | Route / screen | Status at 13 Dec, 07:40 (real library) | Fallback if missing |
|---|---|---|---|
| Demo access | `/signin` → Demo access | built: numbered *Demo path* first (1 Nilufar, 2 Akmal, 3 Freja), then role groups | — |
| Atelier: notes, inspector, Save version, Request sign-off, Compare | `/projects/p-concrete-clay/atelier/d-cc-overshirt` | page built; check save dialog + AI note draft | type the design note by hand |
| Sign-off review page | `/projects/p-concrete-clay/reviews/<new review>` | built (01:50): compare, what changed, why, decisions, **Evidence recorded** per person | review panel inside the atelier |
| Studio overview / sign-off queue | `/studio` | built: *Needs your attention* lists sign-off requests (reviewer) and changes requested (designer, via `getAttention`) | open the review link from the atelier |
| Folio | `/u/nilufar`, `/u/sevara`, `/u/jasur` | page built | — |
| 3D garment (atelier viewport, Folio piece, landing band) | atelier: real engine by default; public pages: uipub re-enables after its re-check | atelier **built** (real library, fitted pins, no dress form); Folio piece and landing band pending uipub's re-check | atelier: parts list + inspector + change list; Folio: previews, colour strips, design notes |
| Talent search + AI recommendations | `/studio/talent` | built: brief selector, roles default to the brief's, house members excluded, candidates by verified evidence, **AI recommendations live**, Shortlist, Invite | search + shortlist without AI; say the AI explains the same evidence |
| Brief draft + Project Architect | `/studio/briefs/new?draft=b-resort-2028` (Studio → *Continue the draft*) → **Draft a plan with AI** → edit → Approve | *Publish with these roles and criteria* builds a hand-written plan; or show TOLA's approved plan and say it is human-approved |
| Creative Director panel | atelier → AI tab | **in build** (ai) | skip §3.1 |
| Project page with the line board | `/projects/p-concrete-clay` | built: brief summary, criteria, *The line* (pieces side by side with colour strips) | — |

---

## 2. The 5-minute script (English)

Timings are cumulative. **Click** = what you do; *Say* = what you say (keep it close to verbatim).

### 0:00–0:30 · The problem

*Say:*
> "The research the organisers gave us says 72% of employers struggle to find qualified candidates, and that fashion
> courses often give a certificate, not a skill. Uzbekistan sews for Inditex and The North Face, but the same
> materials say the country needs its own brands and qualified people. A certificate says you attended. A portfolio
> says you can make pictures. A 3D tool stores the files. None of them tells a house **who actually did what, and who
> with authority judged it good.**
> ATELIER 3D produces that proof as a by-product of real work. Here is one overshirt, from feedback to a job offer."

(Numbers are claims from the hackathon research materials. Say "the research the organisers gave us".)

### 0:30–1:30 · Create: a version answers feedback on the garment (window A, Nilufar)

**Click:** window A shows Nilufar's Studio → *Needs your attention* → *Changes requested: Look 01 — Overshirt* (Akmal) →
the atelier opens on the overshirt (project *Concrete & Clay — TOLA AW27*).

*Say:*
> "Nilufar graduated this summer. Her team is answering a real brief from TOLA, a Tashkent label that used to sew
> for European brands and now makes its own. TOLA's art director left a note pinned on the collar."

**Click:** *Notes* tab → Akmal's note "The sand collar cuts the line at the neck…" → the view flies to the pin.

**Click:** select the **collar** (click it in the viewport or in *Parts*) → Inspector → colour → the brief palette →
**brick terracotta**. Select the **buttons** → colour **mosaic teal**.

*Say:*
> "This is the actual 3D piece, not a picture. The brief's palette sits in the inspector. Fabric and colour change
> per part, live."

**Click:** **Save version** → the dialog shows the exact change list and an AI-drafted design note (from that list;
edit a word) → credits already say *Nilufar — designer* → *Save*. V6 appears on the timeline.

*Say:*
> "Versions are immutable and hash-chained, so nobody can quietly rewrite history. The AI only wrote the note from a
> deterministic list of changes. It describes; it doesn't decide."

**Click:** **Request sign-off** → reviewer *Akmal Yunusov* → send.

### 1:30–2:15 · Collaborate: the house signs off against its own criteria (window B, Akmal)

**Click:** window B → switching to Akmal's window refreshes his Studio at once and the sign-off request is there (it also
refreshes every 10 s while visible; QA-027 fixed) → open the *Look 01 — Overshirt* review → compare
**V3 → V6** (split) → the change list: *collar sand → terracotta, buttons ochre → teal*.

*Say:*
> "Akmal sees exactly what changed since his note, who changed it and why. In the history he also sees the model's fit
> note from the physical fitting (fit is settled on the toile, never on screen) and the Indigo colourway he wants to
> keep as a second colourway. Now he scores TOLA's own criteria."

**Click:** scores (brand fit 4, colour and material 5, capsule 4, wearability 4, presentation 4) → summary: "Tonal
collar fixes the neck. Approved." → **Approve**.

*Say:*
> "This decision is the moment that matters. Watch what it records."

The review shows the evidence recorded and for whom: *Nilufar: colour direction, brief interpretation, collection
coherence*. *Zarina: textile selection, material realism* (she chose the cloth in V2). *Aziza: fit assessment*. Her fit note from the 4 December fitting was resolved inside this sign-off's
span, so catching the shoulder counts for the model too (D-014). Say: "One approval, three people credited, each only for
what they did: the designer for colour, the textile specialist for the cloth, the model for what she caught at the
fitting." (Verified in QA rehearsal run 1.)

**Click (3 s, no voice-over needed):** window C → **Rank 6 candidates with AI**. The ranking is a real run of about
40 s; it finishes while you show the Folio. Then go to window A.

### 2:15–2:55 · Prove: evidence, not activity (window A)

**Click:** window A → **View your Folio** (`/u/nilufar`) → *Verified skills*, then the newest evidence item: Akmal's
summary from the sign-off is quoted under his name.

*Say:*
> "Her Folio isn't a gallery she curated. Colour direction just moved from Emerging to Proficient, and it tells you
> why: approved by TOLA's art director, four out of five, today, in his own words. One credible approval moved it."

**Click:** `/u/jasur` → his one piece (*Chinor polo: matte jersey finish*), the *recorded activity* line and his skills.

*Say:*
> "Jasur saved ninety-four versions and wrote a hundred notes. That is recorded, and it counts for nothing. The one
> piece he shows is the polo finish a house approved, and his skills come from three verified items. Sevara has ten
> verified items from four projects for three houses, and three of her skills are Advanced. Volume is not expertise."

### 2:55–3:20 · Get hired: a different house finds her (window C, Freja)

**Click:** window C → the ranking you started at 2:15 has finished (its real steps stay visible) → point at Nilufar's
reason and its evidence links (the AI chooses which items to cite). Stay on this page. If the ranking is still running,
talk over the steps; they are real.

*Say:*
> "Freja runs talent at Halde Mørk in Copenhagen. Sevara, ten verified items for three houses, is already on her
> shortlist. The AI ranked six candidates using only evidence her house may see, and every reason links to the
> evidence behind it. Nilufar's newest item is the approval we just watched. What she cannot see is TOLA's
> unreleased capsule: it stays private until TOLA decides. She sees who verified the work and how it scored. Proof without leaking IP."

**Click:** Nilufar → **Shortlist** → **Invite**.

*Say:*
> "A Copenhagen house just found a Tashkent graduate through verified work."

### 3:20–4:30 · AI that knows the work

#### 3.1 Creative Director (window A)
**Click:** *Look 03 — Dress* → AI panel → the run started before the demo: its real steps (context → views →
reasoning → output → validated) → criteria scores against TOLA's brief → an observation pinned on the dress → a
**proposal** → **Preview** (the scene shows it, changed parts highlighted) → **Accept**, or discard.

*Say:*
> "This isn't a chatbot. It read TOLA's brief, this version, the open notes and rendered views. It answers with
> scores and a change you can preview on the garment before accepting. Accepted changes become a version credited to
> Nilufar, with the AI listed as a tool, never as an author. And it says what it can't judge: fit and manufacturing
> need the physical sample."

#### 3.2 Project Architect (window C)
**Click:** `/studio/briefs/new?draft=b-resort-2028` → the plan the AI drafted: roles with reasons, milestones, tasks
with dependencies, weighted criteria, risks, questions for the brand → edit one task → **Approve** (publishes the brief
with the AI run attached).

*Say:*
> "Houses write briefs in prose. The Architect turns one into a project: who is needed and why, milestones, criteria
> that add up to a hundred. Nothing is created until Freja approves it."

### 4:30–5:00 · Close

*Say:*
> "In October Uzbekistan created the Tashkent International Fashion Academy, with dual education: study while working
> on real industry briefs. That work needs a record that a house, a mentor and the next employer can all trust.
> ATELIER 3D is that record. Everything you saw ran live: the 3D, the versions, the AI runs. The history before today
> is labelled demo data. Make it. Prove it."

(Academy: presidential resolution of 16 Oct 2026, reported by Daryo, UzA and FashionUnited; see
`docs/research/product-landscape.md` §7.)

---

## 3. The 60-second version (English)

1. **(0–10 s)** "Employers say they can't find qualified people; courses give certificates, not skills. We produce
   proof from real work."
2. **(10–25 s)** Window A: Nilufar answers the art director's pinned note on TOLA's overshirt (collar terracotta,
   buttons teal) → **Save version** → **Request sign-off**. "Every change is an attributed, immutable version."
3. **(25–40 s)** Window B: Akmal compares V3 → V6, scores TOLA's criteria, **Approve**. "The house signs off on its
   own criteria."
4. **(40–50 s)** Nilufar's Folio: colour direction Emerging → Proficient, with the evidence behind it. "One credible
   approval, not a hundred uploads."
5. **(50–60 s)** Window C: Freja in Copenhagen finds her through that evidence → **Invite**. "Make it. Prove it."

---

## 4. Oʻzbekcha ssenariy (5 daqiqa)

Bosish ketma-ketligi yuqoridagi bilan bir xil. Interfeys tili **Oʻzbekcha** boʻlsa, tugmalar: *Versiyani saqlash*,
*Tasdiqlashga yuborish*, *Versiyalarni solishtirish*, *Izohlar*; demo kirish: *{ism} sifatida kirish*.

### 0:00–0:30 · Muammo
> "Tashkilotchilar bergan tadqiqotga koʻra, ish beruvchilarning 72 foizi malakali nomzod topishga qiynaladi, kurslar
> esa koʻpincha koʻnikma emas, sertifikat beradi. Oʻzbekiston Inditex va The North Face uchun tikadi, lekin oʻsha
> materiallar mamlakatga oʻz brendlari va malakali kadrlar kerakligini aytadi. Sertifikat — qatnashganingizni,
> portfolio — chiroyli surat qila olishingizni koʻrsatadi, 3D dastur esa fayllarni saqlaydi. Hech biri moda uyiga **kim aynan nima qilganini va uni
> qaysi vakolatli odam yaxshi deb baholaganini** aytmaydi. ATELIER 3D bu dalilni haqiqiy ish jarayonida yaratadi.
> Mana bitta ustki koʻylak: izohdan ish taklifigacha."

### 0:30–1:30 · Yaratish (A oynasi, Nilufar)
Studio → *Needs your attention* → Akmalning *Look 01 — Overshirt* boʻyicha oʻzgartirish soʻrovi → atelye ochiladi.
> "Nilufar bu yil oʻqishni bitirdi. Uning jamoasi TOLA brifi ustida ishlayapti. TOLA — avval Yevropa brendlari uchun
> tikkan, endi oʻz kiyimlarini chiqaradigan Toshkent brendi. TOLA art-direktori yoqa ustiga izoh qoldirgan."

*Izohlar* → Akmalning izohi → kamera belgiga uchadi. Yoqani tanlang → rang: brif palitrasidan **Brick terracotta** (gʻisht-terrakota).
Tugmalarni tanlang → rang **Mosaic teal** (mozaika-firuza). Rang nomlari TOLA brifidagi brend nomlari, ekranda
inglizcha turadi; ovoz chiqarib oʻzbekchasini ayting.
> "Bu rasm emas, haqiqiy 3D buyum. Brif palitrasi inspektorning oʻzida. Mato va rang har bir qism uchun darhol
> oʻzgaradi."

**Versiyani saqlash** → aniq oʻzgarishlar roʻyxati va SI yozgan izoh qoralamasi → mualliflik: *Nilufar — dizayner* →
saqlash.
> "Versiyalar oʻzgarmas va xesh-zanjir bilan bogʻlangan: tarixni hech kim jimgina qayta yoza olmaydi. SI izohni
> faqat oʻzgarishlar roʻyxatidan yozdi: u tasvirlaydi, qaror qilmaydi."

**Tasdiqlashga yuborish** → tasdiqlovchi: *Akmal Yunusov*.

### 1:30–2:15 · Hamkorlik (B oynasi, Akmal)
Tasdiqlash soʻrovini oching → **V3 → V6** solishtirish → oʻzgarishlar: *yoqa: qum → terrakota; tugmalar: oxra →
firuza*.
> "Akmal oʻz izohidan keyin aynan nima oʻzgarganini, kim va nega oʻzgartirganini koʻradi. Tarixda modelning kiyib
> koʻrishdan keyingi izohi ham bor: oʻtirish ekranda emas, maketda hal qilinadi. Indigo rang varianti esa ikkinchi
> variant sifatida qoladi. Endi u TOLAning oʻz mezonlari boʻyicha baholaydi."

Baholar → **Tasdiqlash**.
> "Eng muhim lahza shu qaror. Qarang, u nimani qayd etadi."

C oynasi → **Rank 6 candidates with AI** (haqiqiy ish, taxminan 40 soniya; portfolio koʻrsatilayotganda tugaydi) →
A oynasiga qayting.

### 2:15–2:55 · Isbot (A oynasi, portfolio)
A oynasi → **View your Folio** → *Verified skills* va eng yangi dalil: Akmalning tasdiqdagi soʻzlari uning nomi
ostida keltirilgan.
> "Nilufarning portfoliosi u oʻzi tanlagan galereya emas. Rang yoʻnalishi hozirgina Boshlangʻichdan Malakaliga
> koʻtarildi va sababini koʻrsatadi: TOLA art-direktori oʻz soʻzlari bilan tasdiqlagan, beshdan toʻrt, bugun. Uni
> bitta ishonchli tasdiq koʻtardi."
> "Jasur toʻqson toʻrtta versiya saqlab, yuzta izoh yozgan: bular qayd etiladi, lekin hisobga olinmaydi. Portfoliosidagi
> yagona ish — moda uyi tasdiqlagan polo, koʻnikmalari esa uchta tasdiqlangan dalildan keladi. Sevarada uchta moda uyi
> uchun toʻrtta loyihadan oʻnta tasdiqlangan dalil bor, uchta koʻnikmasi Yuqori darajada. Koʻp faollik — mahorat emas."

### 2:55–3:20 · Ishga olinish (C oynasi, Freja)
C oynasi → 2:15 da boshlangan reyting tugagan → Nilufarning sababi va dalil havolalarini koʻrsating (qaysi dalilni
keltirishni SI tanlaydi). Shu sahifada qoling.
> "Freja Kopengagendagi Halde Mørk uyida iqtidorlar bilan ishlaydi. Uchta moda uyi uchun oʻnta tasdiqlangan dalili
> bor Sevara allaqachon uning saralanganlar roʻyxatida. SI oltita nomzodni faqat uning uyi koʻra oladigan dalillar
> boʻyicha saraladi, har bir sabab oʻz daliliga bogʻlangan. Nilufarning eng yangi dalili — biz hozir koʻrgan tasdiq. U TOLAning hali chiqmagan kapsulasini
> koʻrmaydi: TOLA qaror qilmaguncha u yopiq. Freja ishni kim tasdiqlaganini va qanday baholanganini koʻradi. Mualliflik
> huquqi buzilmaydi, isbot esa koʻrinadi."

**Saralanganlar** → **Taklif qilish**.
> "Kopengagendagi moda uyi toshkentlik bitiruvchini tasdiqlangan ishi orqali topdi."

### 3:20–4:30 · Ishni biladigan SI
> "Bu chatbot emas. Creative Director TOLA brifini, versiyani, ochiq izohlarni va renderlarni oʻqidi. U mezonlar
> boʻyicha baho va buyumda oldindan koʻrish mumkin boʻlgan taklif beradi. Qabul qilingan taklif Nilufar nomidan
> versiyaga aylanadi; SI muallif emas, vosita sifatida koʻrsatiladi. U nimani baholay olmasligini ham aytadi: oʻtirish
> va ishlab chiqarish uchun jismoniy namuna kerak."
> "Moda uylari brifni oddiy matn bilan yozadi. Project Architect undan loyiha yasaydi: kim kerak va nega, bosqichlar,
> yigʻindisi yuzga teng mezonlar. Freja tasdiqlamaguncha hech narsa yaratilmaydi."

### 4:30–5:00 · Yakun
> "Oktabr oyida Oʻzbekistonda dual taʼlimga asoslangan Toshkent xalqaro moda akademiyasi tashkil etildi: haqiqiy
> sanoat brifi ustida ishlab oʻqish. Bu ishga moda uyi, ustoz va keyingi ish beruvchi ishonadigan qayd kerak.
> ATELIER 3D shu qayd. Siz koʻrgan hamma narsa jonli ishladi: 3D, versiyalar, SI. Bugungacha boʻlgan tarix demo
> maʼlumot deb belgilangan. Yarat. Isbotla."

### 60 soniyalik variant
1. "Ish beruvchilar malakali odam topa olmaydi, kurslar koʻnikma emas, sertifikat beradi. Biz haqiqiy ishdan isbot
   yaratamiz."
2. Nilufar art-direktorning ustki koʻylakdagi izohiga javob beradi → **Versiyani saqlash** → **Tasdiqlashga yuborish**.
3. Akmal V3 → V6 ni solishtiradi, TOLA mezonlari boʻyicha baholaydi → **Tasdiqlash**.
4. Portfolio: rang yoʻnalishi Boshlangʻich → Malakali, ortidagi dalil bilan.
5. Kopengagendagi Freja uni shu dalil orqali topadi → **Taklif qilish**. "Yarat. Isbotla."

---

## 5. Questions judges will ask (honest answers)

| Question | Answer |
|---|---|
| Is the AI output real? | Yes. Every run goes through the local Codex bridge; the steps you see are real events. Seeded history contains no AI output at all. If the AI is down, the UI says "AI unavailable" instead of faking it. |
| Does this replace CLO 3D or Browzwear? | No. They do patterns and simulation and export glTF/GLB, which we import. We are the layer where teams across companies decide, sign off and earn credit. |
| Where do Jasur's skills come from? | Only from three contributions others verified: a polo finish approved by Chinor Knit and shortlisted, plus a peer approval. That polo is also the one piece in his Folio. Verified work counts; his 94 versions and 100 notes don't. |
| Can I farm evidence with a friend's account? | No. A verifier with no verified standing (not a member of a verified house or school, never verified by one) counts 0.15. Brand and mentor roles need real membership, and self-approval is refused. |
| What stops friends approving each other? | Credibility tiers: reviewers acting for the brief's house and verified education partners weigh most; a team art director less; repeated pairs diminish (D-012). Self-approval is refused by the server outright. Show it live if asked: as Jasur, request sign-off from yourself and the request is rejected. |
| Can a colour tweak earn "silhouette design"? | No. Evidence records only the skills the contributor actually demonstrated, derived from the exact changes (D-012). |
| What about fit? | Fit is judged on the physical toile. Models record fit notes on the 3D piece; designers resolve them; the AI says it cannot validate fit. |
| Unreleased collections? | Private by default. Brief work is visible to the team and the brief's house. Publication follows the brief's IP terms, and evidence can show who verified what without showing the design. |
| Why would a house pay? | Briefs and talent search, with less hiring risk. Education partners pay for verified programmes. Individuals are free and keep their evidence. |
| Are the people real? | No. All seeded houses and people are fictional and labelled "Demo data". |
| Is the 72% figure yours? | No, it comes from the hackathon research materials, which cite their own sources. We quote it as their claim. |

## 6. Fallbacks

- **AI quota (known risk):** the product's AI and the Codex coding sessions share one ChatGPT plan; on 13 Dec it was
  exhausted from 07:10 to 11:12 (the talent page said so honestly; available again at 12:10). After every reset, run the three demo AI jobs once
  for real (Architect on *Resort 2028*, Creative Director on the overshirt or dress, talent ranking for *Archive
  Tailoring*), so they exist as genuine history. On stage, if the AI is unavailable: open those runs ("this ran at
  11:15 today; here is what it produced") and show the unavailable state. Never present an old run as live, and never
  fake one.
- **3D view fails on the stage machine** (no GPU or WebGL): the atelier says *The 3D view stopped working* and offers
  **Reload 3D**; notes, versions and sign-off keep working. Reload once. If it fails again, carry on with the parts
  list, inspector and change list, and say the garment renders in 3D in a GPU browser. Never show a screenshot as live.
- **AI unavailable or slow:** in the Save dialog, type the design note yourself. Skip §3.1/§3.2 and say: "AI runs are
  real jobs; today the provider is unavailable, and the product says so instead of faking an answer." Show the
  "AI unavailable" state; it is part of the design.
- **Sign-off page not ready:** approve from the review panel in the atelier, then go straight to the Folio.
- **Talent page not ready:** show Nilufar's Folio next to Sevara's and Jasur's, and say the discovery query runs on
  exactly this evidence.
- **3D slow to load:** stay on the timeline and compare list; the change list tells the same story.
- **Seed not fresh** (someone already approved V6): re-seed (`npm run db:seed`, about a minute) or use the dress:
  Nilufar makes the dress trim deeper and requests sign-off.
