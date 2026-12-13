# Copy v2 — audit, landing, sample-data rule, core workflow

Owner: `atelier-product` · Redesign v2, Phase 1 (13 Dec 2026) · Source: founder's redesign brief §04, §09, §16 and
`docs/sessions/redesign-v2.md` (rules 1–2). Audited: every `messages/en/*.json` key (2,143), with uz/ru checked where
noted.

**How to read the audit (§4).** For each namespace, only **REMOVE** and **REWRITE** keys are listed, with replacement
text in en · ru · uz. **Every key not listed is KEEP**: functional labels, accessibility labels, validation, error
recovery and text that states the consequence of an action. When a key is removed, delete it in all three locales and
remove the element that rendered it. Don't leave an empty container behind.

---

## 1. Copy rules for v2

1. **Every string has a job.** It names something, labels a control, says what happens, explains an error, or states
   a rule the user must know. Otherwise it goes.
2. **No eyebrows.** Small uppercase or mono labels above titles ("SIGN IN", "FOLIO", "PROOF OF SKILL", "Nº 01 —",
   "I / IV") are removed everywhere. A title stands alone.
3. **No lede paragraphs under titles** that restate the title or describe the page ("Calls for work from houses…").
   The page shows it.
4. **No instructions for obvious actions** ("What the work is, in a few words"). Keep hints that carry a format
   ("One per line"), a constraint ("Choose up to four") or a non-obvious gesture ("⌘/Shift-click two to compare").
5. **No technical vocabulary in the interface:** hash, chain, schema, engine, Codex, tokens, catalogue. Say what it
   means for the person: "History verified", "AI unavailable".
6. **No buzzwords:** AI-powered, intelligence, next generation, revolutionary, ecosystem. "Talent Intelligence" becomes
   "AI recommendations".
7. **Say the value once.** "Create. Collaborate. Prove. Get hired." no longer repeats in footers, closings and heroes.
   The hero says it, once.
8. **No statistics on the landing.** The research-claims section goes. The numbers belong in the pitch, attributed.
9. **Consequences stay.** Text that says what an action does stays: "Approving records evidence for each credited
   contributor…", "Nothing in the history is changed", "The house sees exactly the versions you choose".
10. **Capitals are typography, not text.** Store sentence case; uppercase display is a CSS decision (identity).

---

## 2. Landing v2 copy (uipub · `messages/<locale>/landing.json`)

Structure from brief §09: hero → interactive 3D garment → real discovery → collaboration → evidence → studio entry.
Replace the whole namespace with these keys. Functional keys from v1 that the new sections still need are listed at
the end under *Carried over*.

### Hero: one headline, one line, one action

**Headline.** The founder suggested "CREATE WHAT'S NEXT." I propose **"MAKE IT. PROVE IT."** Why it beats the suggestion:
- It carries both halves of the product: the atelier, and the proof that comes out of it. "Create what's next" could be
  any creative tool.
- It is two short beats, the cadence of the references ("Fait pour ceux qui bougent.", "We build armor for every winter.").
- It stays two words in Russian and Uzbek, so the oversized type and the garment layered through it survive translation.

| key | en | ru | uz |
|---|---|---|---|
| `meta.title` | ATELIER 3D — the collaborative 3D studio for fashion | ATELIER 3D — совместная 3D-студия для моды | ATELIER 3D — moda uchun hamkorlikdagi 3D studiya |
| `meta.description` | Design garments together in 3D. Approved work becomes proof of your skill. | Создавайте одежду вместе в 3D. Утверждённая работа становится доказательством мастерства. | Kiyimni 3D da birga yarating. Tasdiqlangan ish mahoratingiz isbotiga aylanadi. |
| `hero.headline` | Make it. Prove it. | Создай. Докажи. | Yarat. Isbotla. |
| `hero.line` | Design garments together in 3D. Approved work is proof of your skill. | Создавайте одежду вместе в 3D. Утверждённая работа — доказательство мастерства. | Kiyimni 3D da birga yarating. Tasdiqlangan ish — mahoratingiz isboti. |
| `hero.cta` | Enter Studio | Войти в студию | Studiyaga kirish |
| `hero.ctaSignedIn` | Open Studio | Открыть студию | Studiyani ochish |

Fallback if the founder prefers his line: `hero.headline` = "Create what's next." · "Создай то, что будет дальше." ·
"Kelajakni yarat." The rest of the section stays unchanged.

### 3D garment: the product as the demonstration

| key | en | ru | uz |
|---|---|---|---|
| `garment.title` | Change the cloth. | Смени ткань. | Matoni almashtir. |
| `garment.fabricLabel` | Fabric | Ткань | Mato |
| `garment.colourLabel` | Colour | Цвет | Rang |
| `garment.open` | Open in Studio | Открыть в студии | Studiyada ochish |
| `garment.viewerLabel` | 3D garment — drag to turn | 3D-изделие — потяните, чтобы повернуть | 3D buyum — aylantirish uchun torting |
| `garment.unavailable` | 3D preview unavailable on this device. | 3D-просмотр недоступен на этом устройстве. | Bu qurilmada 3D koʻrinish mavjud emas. |

(`viewerLabel` is an aria label, not visible text. Fabric and colour names come from the library and the brief palette.)

### Discovery: real briefs and signed-off pieces

| key | en | ru | uz |
|---|---|---|---|
| `now.title` | In the studio now | Сейчас в студии | Hozir studiyada |
| `now.briefs` | Open briefs | Открытые брифы | Ochiq briflar |
| `now.pieces` | Signed off | Утверждено | Tasdiqlangan |
| `now.all` | See all | Смотреть все | Hammasi |

### Collaboration

| key | en | ru | uz |
|---|---|---|---|
| `together.title` | One piece. Many hands. | Одно изделие. Много рук. | Bitta buyum. Koʻp qoʻl. |
| `together.line` | Every change is a version with its authors. The art director signs it off against the brief. | Каждое изменение — версия с авторами. Арт-директор утверждает её по критериям брифа. | Har bir oʻzgarish — mualliflari bilan versiya. Art-direktor uni brif mezonlari boʻyicha tasdiqlaydi. |

### Evidence

| key | en | ru | uz |
|---|---|---|---|
| `proof.title` | Evidence, not activity. | Подтверждения, а не активность. | Faollik emas, dalil. |
| `proof.line` | A skill counts only when an art director, a house or a mentor signs off. | Навык засчитывается, только когда работу утверждает арт-директор, дом моды или наставник. | Koʻnikma faqat art-direktor, moda uyi yoki ustoz tasdiqlaganda hisobga olinadi. |

### Studio entry (the close)

| key | en | ru | uz |
|---|---|---|---|
| `entry.cta` | Enter Studio | Войти в студию | Studiyaga kirish |

The close is just the action, set large. No title, no body, no second button.

**Carried over from v1** (keep the values, move under the new sections): `live.briefsEmpty`, `live.piecesEmpty`,
`live.error`, `live.deadline`, `live.teams`, `live.approvedBy`, `versions.approvedMark`, `versions.origin.*`,
`evidence.verifiedBy`.

**Removed from v1 landing:**
- `opening.*` (eyebrow, manifesto ×4, lede, primary/secondary, sequenceLabel, sequenceCaption)
- `chapters.*` (numerals I–IV, verbs, titles, bodies, points, moments)
- `flow.*` (the 7-step explainer)
- `audiences.*` (the three-column cards)
- `research.*` (statistics)
- `masthead.*` and `issue` ("Nº 01 —", "hash-chained", dateline)
- `sequence.*`
- `closing.title`, `closing.body`, `closing.secondary`
- `live.eyebrow`

---

## 3. One quiet sample-data marker (identity + product; keys in `common.json`, identity)

Replaces every dashed "DEMO DATA" badge.

1. **One word.** Seeded records carry the word **Demo** (ru **Демо**, uz **Demo**), set exactly like the rest of the
   record's metadata: same size, same colour, sentence case. No border, no fill, no uppercase, no badge.
2. **Once per record, in its metadata line:** "TOLA · Tashkent · Demo", "Fashion designer · Demo".
3. **Detail pages** (Folio, House, Brief, Project, the piece in Studio): once, in the header metadata line. Nothing per
   row inside: no marker on each evidence row, version, note or credit of a demo page.
4. **Explanation on demand.** The marker is focusable and shows `demoExplain` in a small popover. Its accessible name
   is `demoData`.
5. **The demo-access group on /signin** is titled by its existing heading; its cards carry no marker (the whole group
   is demo by definition).
6. **Never colour-code demo.** Identity owns the exact type token: secondary text, nothing louder.

| key (`common.json`) | en | ru | uz |
|---|---|---|---|
| `demoData` (keep; accessible name, popover title) | Demo data | Демо-данные | Demo maʼlumot |
| `demoShort` (new) | Demo | Демо | Demo |
| `demoExplain` (new) | Fictional houses, people and work created to show how ATELIER 3D works. | Вымышленные дома моды, люди и работы, созданные, чтобы показать, как работает ATELIER 3D. | ATELIER 3D qanday ishlashini koʻrsatish uchun yaratilgan toʻqima moda uylari, odamlar va ishlar. |

---

## 4. Namespace audit (REMOVE / REWRITE; unlisted = KEEP)

### `common` (identity)
| key | action | en · ru · uz |
|---|---|---|
| `tagline` | REWRITE | Make it. Prove it. · Создай. Докажи. · Yarat. Isbotla. (used in metadata only, never as a repeated page block) |
| `meta.description` | REWRITE | The collaborative 3D studio for fashion, where approved work becomes proof of skill. · Совместная 3D-студия для моды, где утверждённая работа становится доказательством мастерства. · Moda uchun hamkorlikdagi 3D studiya: tasdiqlangan ish mahorat isbotiga aylanadi. |
| `demoShort`, `demoExplain` | ADD | see §3 |

### `shell` (uipub)
| key | action | en · ru · uz |
|---|---|---|
| footer slogan block (renders `common.tagline` large on every page) | REMOVE | the value is said once, on the landing |
| `footer.demoNote` | REMOVE | replaced by the marker popover (§3) |
| `footer.aiNote` | REMOVE | AI output is labelled where it appears |
| `footer.colophon` | REMOVE | keep the single "Credits & licences" link |
| `notFound.eyebrow`, `error.eyebrow`, `credits.eyebrow` | REMOVE | — |
| `viewer.pending` | REWRITE | 3D preview unavailable · 3D-просмотр недоступен · 3D koʻrinish mavjud emas |
| `credits.lede` | REWRITE | Typefaces, icons, images, 3D assets and software used in ATELIER 3D, with their licences. · Шрифты, иконки, изображения, 3D-ассеты и программы, использованные в ATELIER 3D, с их лицензиями. · ATELIER 3D da ishlatilgan shriftlar, ikonkalar, rasmlar, 3D aktivlar va dasturlar hamda ularning litsenziyalari. |
| `credits.libraryPending` | REWRITE | The 3D library is not published yet. · 3D-библиотека ещё не опубликована. · 3D kutubxona hali eʼlon qilinmagan. |

### `auth` (uipub)
| key | action | en · ru · uz |
|---|---|---|
| `signin.eyebrow`, `signup.eyebrow`, `demo.eyebrow` | REMOVE | — |
| `signin.lede` | REMOVE | — |
| `signup.lede` | REWRITE | Your Folio grows from verified work only. · Ваше портфолио растёт только из подтверждённых работ. · Portfoliongiz faqat tasdiqlangan ishlardan oʻsadi. |
| `demo.lede` | REWRITE | Fictional accounts for walking through each role. · Вымышленные аккаунты, чтобы пройти путь каждой роли. · Har bir rol yoʻlini koʻrish uchun toʻqima akkauntlar. |

### `discover` (uipub)
| key | action | en · ru · uz |
|---|---|---|
| `header.eyebrow`, `briefsIndex.eyebrow`, `housesIndex.eyebrow` | REMOVE | — |
| `header.lede`, `briefsIndex.lede`, `housesIndex.lede` | REMOVE | — |
| `sections.briefs.lede`, `sections.pieces.lede`, `sections.pieces.ledeStill`, `sections.houses.lede` | REMOVE | — |
| `sections.people.lede` | REWRITE | Ordered by verified evidence · По подтверждённым работам · Tasdiqlangan ishlar boʻyicha |

### `folio` (uipub)
| key | action | en · ru · uz |
|---|---|---|
| `masthead.eyebrow`, `work.eyebrow`, `skills.eyebrow`, `ledger.eyebrow`, `credits.eyebrow`, `briefs.eyebrow` | REMOVE | — |
| `skills.lede`, `ledger.lede` | REMOVE | the "How skills are computed" disclosure (`skills.method`) says it once |
| weight line ("Weighs ×0.52 = House ×1 · …") | MOVE | show only inside the `ledger.weights.label` disclosure, not in every row |

KEEP and protect: `masthead.standing` and `masthead.notCounted` ("7 versions saved · 1 note written — recorded, not
counted toward skills"). That line *is* the product's principle.

### `house` (uipub)
| key | action | en · ru · uz |
|---|---|---|
| `house.eyebrow`, `brief.eyebrow`, `brief.plan.eyebrow`, `brief.start.eyebrow` | REMOVE | — |
| `house.work.lede`, `brief.start.lede`, `brief.start.projectTitleHint` | REMOVE | — |
| `brief.criteriaNote` | REWRITE | Every sign-off scores these criteria. · Каждое утверждение оценивает эти критерии. · Har bir tasdiqlash shu mezonlar boʻyicha baholanadi. |
| `brief.submit.lede` | REWRITE | The house sees exactly the versions you choose. · Дом моды увидит ровно те версии, которые вы выберете. · Moda uyi aynan siz tanlagan versiyalarni koʻradi. |

### `studio` (uipub)
| key | action | en · ru · uz |
|---|---|---|
| `header.eyebrow`, `new.eyebrow`, `talent.eyebrow` | REMOVE | — |
| `new.fields.titleHint`, `new.manual.lede` | REMOVE | — |
| `new.lede` | REWRITE | The Project Architect drafts the plan. You approve every line. · Project Architect готовит план. Каждую строку утверждаете вы. · Project Architect rejani tayyorlaydi. Har bir qatorni siz tasdiqlaysiz. |
| `talent.lede` | REWRITE | The AI explains each recommendation with evidence. You decide. · ИИ объясняет каждую рекомендацию подтверждениями. Решаете вы. · SI har bir tavsiyani dalil bilan tushuntiradi. Qarorni siz qabul qilasiz. |
| `talent.recommendationsLede` | REWRITE | Every claim cites evidence you can open. · Каждое утверждение ссылается на подтверждение, которое можно открыть. · Har bir daʼvo ochib koʻrish mumkin boʻlgan dalilga tayanadi. |
| `publish.lede` | REWRITE | Approved versions you are credited on. Publishing follows the brief's IP terms. · Утверждённые версии, где вы указаны. Публикация — по условиям брифа. · Siz koʻrsatilgan tasdiqlangan versiyalar. Eʼlon qilish brif shartlariga koʻra. |

### `project` (uiws)
| key | action | en · ru · uz |
|---|---|---|
| `line.help`, `masthead.help` | REMOVE | — |
| `mentor.help` | REWRITE | Each verification becomes evidence on the learner's Folio. · Каждое подтверждение попадает в портфолио учащегося. · Har bir tasdiq shogird portfoliosida dalil boʻladi. |

### `review` (uiws)
| key | action | en · ru · uz |
|---|---|---|
| `compare.chain` | REWRITE | History verified · История проверена · Tarix tekshirilgan |
| `compare.chainHelp` | REMOVE | — |
| `compare.broken` | REWRITE | History check failed: this version's record does not match. · Проверка истории не прошла: запись версии не совпадает. · Tarix tekshiruvi oʻtmadi: versiya yozuvi mos kelmaydi. |
| `pending.help` | REMOVE | — |

### `workspace` (uiws)
| key | action | en · ru · uz |
|---|---|---|
| `inspector.asAuthoredHint` | REWRITE | As in the garment file · Как в файле изделия · Kiyim faylidagidek |
| `inspector.selectHint` | REWRITE | Select a part to change its fabric and colour. · Выберите деталь, чтобы сменить ткань и цвет. · Mato va rangini oʻzgartirish uchun qismni tanlang. |
| `notes.fitLabel` | REWRITE | Fit note · Замечание по посадке · Kiyim oʻtirishi |
| `save.creditsHelp` | REWRITE | Suggested from what changed. · Предложено по изменениям. · Oʻzgarishlar asosida taklif qilingan. |
| "Up to date with V6" top-bar version labels | KEEP | functional |
| decorative version numbers outside the timeline, compare and save dialog | REMOVE | — |

KEEP and protect: `alternative.explain`, `restore.explain`, `adopt.explain`, `discard.explain`, `conflict.*`,
`save.noteHelp`, `timeline.hint`, `annotate.hint`, `inspector.patternHint`. They state consequences or non-obvious
gestures.

### `ai` (atelier-ai)
| key | action | en · ru · uz |
|---|---|---|
| `steps.dispatch.pending` / `.active` / `.done` / `.failed` | REWRITE | Start the AI · Starting the AI · AI started · The AI did not start — ru: Запуск ИИ · Запускается ИИ · ИИ запущен · ИИ не запустился — uz: SIni ishga tushirish · SI ishga tushmoqda · SI ishga tushdi · SI ishga tushmadi |
| `steps.context.done` / `.failed` | REWRITE | Brief, version and notes gathered · Could not gather the brief, version and notes — ru: Бриф, версия и заметки собраны · Не удалось собрать бриф, версию и заметки — uz: Brif, versiya va izohlar yigʻildi · Brif, versiya va izohlarni yigʻib boʻlmadi |
| `stepNote.tokens` | REMOVE | — |
| `unavailable.reasons.codex_missing`, `errors.codex_missing` | REWRITE | AI is not set up on this server. · ИИ не настроен на этом сервере. · Bu serverda SI sozlanmagan. |
| `unavailable.reasons.auth_required`, `errors.auth_required` | REWRITE | AI is not signed in on this server. · ИИ не авторизован на этом сервере. · Bu serverda SI tizimga kirmagan. |
| `unavailable.reasons.usage_limited`, `errors.usage_limited` | REWRITE | The AI has reached its usage limit for now. · ИИ пока исчерпал лимит. · SI hozircha limitga yetdi. |
| `errors.rate_limited` | REWRITE | The AI is busy. Try again in a minute. · ИИ занят. Попробуйте через минуту. · SI band. Bir daqiqadan keyin urinib koʻring. |
| `errors.network` | REWRITE | The AI could not reach its service. · ИИ не смог связаться с сервисом. · SI xizmatga ulana olmadi. |
| `errors.codex_failed` | REWRITE | The AI could not finish this task. · ИИ не смог выполнить задачу. · SI bu vazifani bajara olmadi. |
| `talent.title` | REWRITE | AI recommendations · Рекомендации ИИ · SI tavsiyalari |

The real steps stay real; only their names stop naming the vendor CLI. The provider and model can live in a details
row for the curious.

### `skills`, `roles` (product)
No changes. Both are labels and tooltips; `skills.method` is the single "how it's computed" text the Folio links to.

### `errors` (platform), `ui` (components)
KEEP all. Validation and error recovery. `ui.design.lede` is an internal page.

---

## 5. The founder's core workflow (brief §16) on the product

| # | Step | Where it happens | State (13 Dec, ~02:10) | Gap → owner |
|---|---|---|---|---|
| 1 | Opens ATELIER 3D | `/` hero → **Enter Studio** | v1 landing live; v2 in redesign | uipub: v2 landing with one CTA |
| 2 | Discovers or creates a project | `/discover`, `/briefs/[id]` → *Take part* → `/briefs/[id]/start` | brief-based project creation works | **uipub + platform: a project without a brief.** Studio needs a "New project" action (API `POST /api/projects` exists). Verify, or add the minimum form: title + description. |
| 3 | Enters the 3D studio | `/projects/[id]` → piece → `/projects/[id]/atelier/[designId]` | works | — |
| 4 | Selects or imports a garment | project page: new piece from the library or GLB/glTF upload | **verify the visible entry point** on the redesigned project page | uiws: "New piece" must stay one click from the project page (library grid + upload) |
| 5 | Modifies garment properties | atelier inspector: fabric, colour, finish, pattern scale, visibility | works on the dev stub; real 3D at codex 04:47 | codex-engine; uiws: inspector v2 keeps every working control |
| 6 | Saves a new version | **Save version** dialog (note + credits + AI draft) | works | — |
| 7 | Requests AI or art director feedback | AI Creative Director panel; **Request sign-off** | sign-off works; AI composer v2 in redesign | ai + uiws: AI v2 must keep apply/reject producing attributed versions |
| 8 | Reviews feedback and changes | Studio → *Needs your attention* → notes on the garment; AI proposals | works | — |
| 9 | Submits or approves | review page → **Approve** (AD); `/briefs/[id]` → submit | works | — |
| 10 | Contribution appears in the portfolio | Folio: evidence appears on approval; the 3D piece appears after **Publish** (brief IP terms) | works | uipub: Folio v2 shows the new evidence at the top, with what changed and who approved, without a page reload after returning from the review |

**One thing to say clearly in the product and the demo (step 10):** on a brief with "after the house's decision" terms
(TOLA's), the approved contribution appears in the Folio as **verified evidence** at once. The **3D piece** joins
the portfolio after TOLA decides. That's not a gap; it is IP respect, and it should read that way in the Folio: "Piece
publishable after TOLA's decision on 30 Jan 2027".

## Addendum (13 Dec) — a line for houses on the landing (release checklist C6)

A house that lands on `/` reads only the designer promise. Add one line and one CTA to the proof section, after
`proof.line`. Suggested keys: `landing.proof.houses`, `landing.proof.housesCta` (→ the brief editor; sign-in first if
needed).

| key | en | ru | uz |
|---|---|---|---|
| `proof.houses` | For houses: publish a brief, see who did what, hire on verified work. | Для домов моды: опубликуйте бриф, посмотрите, кто что сделал, и нанимайте по подтверждённой работе. | Moda uylari uchun: brif eʼlon qiling, kim nima qilganini koʻring va tasdiqlangan ish boʻyicha ishga oling. |
| `proof.housesCta` | Write a brief | Написать бриф | Brif yozish |
