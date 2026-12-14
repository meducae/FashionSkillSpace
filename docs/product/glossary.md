# ATELIER 3D: UI glossary (UX v3)

Owner: `atelier-product` · 13 Dec 2026 · Decision D-022 §5 ("language of fashion, not Git") · Signed off by the lead
(13 Dec). "Studio" is the 3D workspace in UI text, not a global nav item; the `/studio` route is the Projects home.

Use these words in every visible string, in en, ru and uz. Code, routes, API names and database columns keep their
engineering names (`design`, `alternative`, `review_request`, `evidence`, `/studio`, `atelier/[designId]`).

**Rules**

1. Use one word per concept and the same word on every screen. A synonym makes a user think it is a different
   thing.
2. Use the words a fashion student already uses: piece, version, fabric, colour, review, approve, portfolio. Avoid
   Git words (commit, branch, merge, fork, head, pull request) and 3D-pipeline words (asset, mesh, UV, roughness,
   metalness, exposure, viewport).
3. A button says what happens: "Save version", "Request review", "Use as main design". It does not say "Submit",
   "OK" or "Adopt".
4. File formats (GLB, glTF) appear only next to the upload control and in its errors, never in a heading or a button.
5. Russian and Uzbek use their own fashion words, not word-for-word translations. Uzbek Latin uses ʻ (U+02BB) in
   oʻ/gʻ and ʼ (U+02BC) for the tutuq belgisi.

## 1. Places (navigation)

| Concept (code) | en | ru | uz | Notes |
|---|---|---|---|---|
| Public browsing (`/discover`, briefs, pieces, people, houses) | **Discover** | Обзор | Kashf etish | Briefs, people and houses are tabs inside Discover, not separate nav items. |
| Your projects (`/studio` home) | **Projects** | Проекты | Loyihalar | Replaces "Studio" as the name of the home page. |
| The 3D workspace for one piece (`/projects/[id]/atelier/[designId]`) | **Studio** | Студия | Studiya | Replaces "atelier" as a noun: "Open in Studio". ATELIER stays only as the brand name. |
| A person's public page (`/u/[handle]`) | **Profile** (nav) · **portfolio** (in text) | Профиль · портфолио | Profil · portfolio | Replaces "Folio" in en text: "View your portfolio". ru/uz already say портфолио/portfolio. |
| Global create action | **Create** → Create a design · Use a template · Import 3D · New project (houses: Write a brief) | Создать → Создать дизайн · Начать с шаблона · Импорт 3D · Новый проект (Написать бриф) | Yaratish → Dizayn yaratish · Shablondan boshlash · 3D import · Yangi loyiha (Brif yozish) | FDS (D-023): "Create a design" builds from a GarmentSpec; "Use a template" is the library builder (D-022). Either way the result is a piece. |
| garment anatomy (types, necklines, closures, regions, measures) | see `messages/*/garment.json` | | | The FDS vocabulary, keyed by `src/contracts/garment.ts` ids. Owned by product. |
| House home (houses only) | **Briefs** · **Talent** | Брифы · Таланты | Briflar · Isteʼdodlar | Houses see these instead of Projects. |

## 2. Things

| Concept (code) | en | ru | uz | Notes |
|---|---|---|---|---|
| `design` | **piece** | изделие | kiyim | One garment in a project, with all its versions. |
| garment kind (library type) | **garment**: Shirt, Trousers, Dress | одежда: Рубашка, Брюки, Платье | kiyim: Yoqali koʻylak, Shim, Koʻylak | Use "garment" when choosing a type ("Choose a garment"); the result is a piece. uz uses «Yoqali koʻylak» (collared shirt) for the shirt, because «koʻylak» alone means the dress. Not «Rubashka», a Russian loan. |
| library template | **base garment** | базовая модель | bazaviy model | "Built on an ATELIER 3D base garment: your fabrics and colours applied." Do NOT call it a "pattern": a fashion user reads that as a sewing pattern. |
| uploaded GLB/glTF | **your own 3D garment** | свой 3D-файл одежды | oʻz 3D kiyim faylingiz | Upload label: "Upload your own 3D garment (.glb from CLO 3D, Marvelous Designer or Blender)". "Bring your own pattern" is inaccurate: a GLB is a 3D model, not a pattern. |
| replace the GLB of a piece (`garment` route) | **Replace 3D garment…** | Заменить 3D-модель… | 3D modelni almashtirish… | Advanced, desktop only. Was "Update garment file…". |
| `version` | **version** (V1, V2…) | версия | versiya | Every save is a version. Never "commit" or "snapshot". |
| main `alternative` (was "the Line") | **main design** | основной вариант | asosiy variant | The direction the art director approves. Replaces "Line", "the line", "line head". |
| other `alternative` | **alternative** | вариант | variant | A parallel direction tried without touching the main design. Was ru «альтернатива», uz «muqobil». |
| `part` | **part**: Collar, Body, Buttons… | деталь | qism | The region you tap or click to change. |
| `fabric`, colour | **fabric**, **colour** | ткань, цвет | mato, rang | en uses British "colour" everywhere. |
| `note` | **note** | заметка | izoh | Pinned on the garment or on a version. Never "issue" or "comment thread". |
| `task` | **task** | задача | vazifa | |
| `review_request` | **review** | утверждение | tasdiqlash | The request and its decision. Replaces en "sign-off" (43 strings). ru/uz already use these words. |
| AI Creative Director output | **creative review** · **suggestions** | разбор · предложения | tahlil · takliflar | Never a bare "review" in en: "review" is the human approval flow. |
| AI colour proposal in the builder | **colour story** | цветовое решение | rang yechimi | Preview («Примерить», «Sinab koʻrish») → Keep → Applied. |
| credit | **credits** (who did what) | авторы | mualliflar | |
| contribution | **contribution** | вклад | hissa | What one person did on a version. |
| `evidence` | **verified work** (section) · **verified item** (count) | подтверждения | tasdiqlangan dalillar | Section label "Verified work" instead of "Evidence". Counts stay "3 verified items". |
| `review_given` evidence | **review given** | проведённое ревью | berilgan baho | Shipped 13 Dec (reviewer portfolios). |
| `house` | **house** | дом моды | moda uyi | |
| `brief` | **brief** | бриф | brif | |
| staging (backdrop + light) | **scene** | сцена | sahna | Presets: **Workroom** (was "Atelier"), **Photo studio** (was "Studio", which clashed with Studio the workspace), Daylight, Evening. ru Мастерская · Фотостудия; uz Ustaxona · Fotostudiya. |
| mannequin | **dress form** | манекен | maneken | |
| value from the 3D file ("as authored") | **Original** | Оригинал | Asl holi | "Original fabric", "Use the original colour", "Back to the original look". Never "as authored" or «как в файле». |
| accessory | **accessories** | аксессуары | aksessuarlar | |

## 3. Actions

| Concept (code) | en | ru | uz | Notes |
|---|---|---|---|---|
| create version | **Save version** · Save V{n} | Сохранить версию · Сохранить V{n} | Versiyani saqlash · V{n} ni saqlash | |
| create alternative | **Try an alternative from here…** | Попробовать вариант отсюда… | Shu yerdan variant sinash… | Was "New alternative from this version…". |
| adopt alternative | **Use as main design** | Сделать основным | Asosiy qilish | Dialog: "Use “{name}” as the main design? Its latest version becomes V{n} of {piece}. Credits are kept." Was "Adopt into the line". |
| archive alternative | **Close alternative** | Закрыть вариант | Variantni yopish | |
| restore | **Restore as a new version…** | Восстановить как новую версию… | Yangi versiya sifatida tiklash… | The history is never rewritten, so say "as a new version". |
| compare | **Compare versions** | Сравнить версии | Versiyalarni solishtirish | "Compare with your unsaved changes" replaces "Compare with working copy". |
| discard | **Discard changes** | Отменить изменения | Oʻzgarishlarni bekor qilish | |
| request review | **Request review** | Отправить на утверждение | Tasdiqlashga yuborish | Was "Request sign-off". |
| approve | **Approve** | Утвердить | Tasdiqlash | |
| request changes | **Ask for changes** | Вернуть на доработку | Oʻzgartirish soʻrash | Was "Request changes" (en only). |
| publish to portfolio | **Add to portfolio** | Добавить в портфолио | Portfolioga qoʻshish | |
| upload | **Upload your own 3D garment** | Загрузить свой 3D-файл | Oʻz 3D faylingizni yuklash | |

## 4. States (always visible in Studio)

| State | en | ru | uz |
|---|---|---|---|
| autosaved draft | **Draft saved · {time}** | Черновик сохранён · {time} | Qoralama saqlandi · {time} |
| saving | **Saving…** | Сохраняем… | Saqlanmoqda… |
| no unsaved work (was "Up to date with V{n}") | **Saved as V{n}** | Сохранено как V{n} | V{n} sifatida saqlangan |
| unsaved changes | **Unsaved changes** | Несохранённые изменения | Saqlanmagan oʻzgarishlar |
| offline | **Offline: your draft is kept on this device** | Нет сети: черновик сохранён на устройстве | Tarmoq yoʻq: qoralama shu qurilmada saqlangan |
| review pending | **In review** | На утверждении | Tasdiqlashda |
| approved | **Approved** | Утверждено | Tasdiqlandi |
| changes requested | **Changes asked** | На доработке | Oʻzgartirish soʻralgan |
| someone else saved meanwhile (was "{name} saved V{n} on this line. Your changes are based on V{base}.") | **{name} saved V{n} while you were working. Your changes start from V{base}.** | {name} сохранил(а) V{n}, пока вы работали. Ваши изменения начаты с V{base}. | Siz ishlayotganingizda {name} V{n} ni saqladi. Oʻzgarishlaringiz V{base} dan boshlangan. |

## 5. Studio controls

Basic, always visible: **Part**, **Fabric**, **Colour**, **Save version**, **Request review**.
Under **More** (ru «Ещё», uz «Yana»):

| Code | en | ru | uz | Notes |
|---|---|---|---|---|
| roughness | **Matte**, slider ends Glossy ↔ Matte | Матовость (глянцевая ↔ матовая) | Xiralik (yaltiroq ↔ xira) | Value = roughness, so no inversion is needed; "Matte: 0.8" reads right. Lives in the **Finish** group (ru «Фактура», uz «Sirt»). |
| sheen / sheenColor / sheenRoughness | **Sheen** · Sheen colour · Sheen softness | Сияние · Цвет сияния · Мягкость сияния | Tovlanish · Tovlanish rangi · Tovlanish mayinligi | Velvet, satin, jersey. Not «блеск», which would read as gloss. |
| metalness | **Metallic** | Металлик | Metallik | Lamé, foil, hardware. |
| pattern placement / tile | **Print: size and placement** · Print repeat | Принт: размер и положение · Раппорт | Naqsh: oʻlcham va joylashuv · Naqsh takrori | "Pattern" here means the print. Use "print", so it isn't confused with sewing patterns. |
| exposure | **Light** | Свет | Yorugʻlik | |
| camera | **View** (Front, Back, Three-quarter) | Вид | Koʻrinish | |
| UV view ("Pattern view", "Pattern layout (UVs)") | **Pattern pieces** | Лекала | Andozalar | Drop "UVs". Лекала/andoza are the real words for pattern pieces. |
| dress form toggle | **Dress form** | Манекен | Maneken | |
| garment file | **Replace 3D garment…** | Заменить 3D-модель… | 3D modelni almashtirish… | Desktop only; phones say so. |

## 6. Words we don't show (and what replaces them)

| Avoid | Use |
|---|---|
| atelier (as a noun), "Open in the atelier" | Studio, "Open in Studio" |
| Folio, "View your Folio" | portfolio, "View your portfolio"; nav: Profile |
| sign-off, "Request sign-off", "Awaiting sign-off" | review: "Request review", "In review" |
| Line, the line, line head, "Line head approved" | main design: "Main design approved (V{n})" |
| adopt, "Adopt into the line" | "Use as main design" |
| commit, branch, merge, fork, pull request, repository, head, base | save version, alternative, use as main design, project |
| working copy | your unsaved changes |
| garment file, GLB/glTF in headings | your own 3D garment; formats only in the upload hint |
| roughness, metalness, exposure, UVs | matte, metallic, light, pattern pieces |
| pattern (meaning the library template) | base garment |
| evidence (as a section title) | verified work |
| asset, mesh, manifest, viewport | garment, 3D view |
| as authored, «как в файле», «fayldagidek» | Original, «Оригинал», «Asl holi» |
| renders, «рендеры», «renderlar» (of a version) | pictures (front, back, three-quarter), «виды», «koʻrinishlar» |

## 7. Applying it

Each namespace owner applies these words to their own strings:

| Owner | Namespaces |
|---|---|
| uiws | workspace, project, review |
| uipub | shell, studio, folio, discover, house, auth, landing |
| atelier-ai | ai |
| components | ui |
| platform | errors |
| identity | common |
| product | roles, skills |

The key-by-key list with en/ru/uz values for every current string that breaks these rules is in
`docs/product/ux-v3-copy.md`. The presentation (`presentation.json`) is out of scope in this phase.
