# UX v3 copy changes, key by key

Owner: `atelier-product` · 13 Dec 2026 · applies `docs/product/glossary.md` (signed off by the lead).

Each owner applies their own rows. "=" means keep the current text in that locale. Keys are `namespace:path`.
Brand mentions ("ATELIER 3D") and "one per line" form hints are not violations and are not listed. Presentation
strings are out of scope.

## uipub · studio, auth, folio, discover, house, landing, shell

| Key | en | ru | uz |
|---|---|---|---|
| auth:signin.title | Welcome back. | С возвращением. | Xush kelibsiz. |
| auth:signup.lede | Your portfolio grows from verified work only. | = | = |
| auth:signup.handleHint | Your portfolio address will be /u/{handle}. Lowercase Latin letters, numbers, hyphens and underscores. | = | = |
| auth:signup.aside.title | What your portfolio counts | = | = |
| auth:demo.groups.direction | Art direction & review | = | = |
| discover:piece.viewer.approval | Approval | = | = |
| discover:piece.viewer.folio | Portfolio | = | = |
| discover:person.folio | View portfolio | = | = |
| folio:meta.title | {name} · Portfolio | = | = |
| folio:meta.description | Work and verified skills of {name} on ATELIER 3D. | = | = |
| folio:nav.label | Portfolio sections | = | = |
| folio:nav.evidence | Verified work | = | = |
| folio:ledger.title | Verified work | = | = |
| folio:ledger.filtered | Verified work for {skill} | = | = |
| folio:work.evidence | Verified work behind this piece | = | = |
| folio:skills.seeEvidence | See the verified work | = | = |
| folio:masthead.own | This is your portfolio. | = | = |
| folio:work.empty | Nothing has been added to this portfolio yet. | В это портфолио пока ничего не добавлено. | Bu portfolioga hali hech narsa qoʻshilmagan. |
| folio:error | This portfolio could not be loaded. Try again in a moment. | Не удалось загрузить портфолио. Попробуйте чуть позже. | Portfolioni yuklab boʻlmadi. Birozdan soʻng qayta urinib koʻring. |
| house:brief.criteriaNote | Every review scores these criteria. | = | = |
| house:brief.submit.noVersions | This project has no saved versions yet. Save a version in Studio first. | В проекте пока нет сохранённых версий. Сначала сохраните версию в студии. | Loyihada hali saqlangan versiya yoʻq. Avval studiyada versiya saqlang. |
| landing:now.pieces | Approved | = | = |
| landing:versions.origin.adopt | Made the main design | Сделан основным | Asosiy qilingan |
| shell:account.folio | Your portfolio | = | = |
| shell:credits.lede | Typefaces, icons, images, 3D models and software used in ATELIER 3D, with their licences. | Шрифты, иконки, изображения, 3D-модели и программы, использованные в ATELIER 3D, с их лицензиями. | ATELIER 3D da ishlatilgan shriftlar, ikonkalar, rasmlar, 3D modellar va dasturlar hamda ularning litsenziyalari. |
| studio:header.reviewQueue | Review requests ({count}) | Запросы на утверждение ({count}) | Tasdiqlash soʻrovlari ({count}) |
| studio:attention.reviews | Review requests | = | = |
| studio:publish.title | Add to your portfolio | Добавить в портфолио | Portfolioga qoʻshish |
| studio:publish.dialogTitle | Add to your portfolio | Добавить в портфолио | Portfolioga qoʻshish |
| studio:publish.done | Added to your portfolio. | Добавлено в портфолио. | Portfolioga qoʻshildi. |
| studio:publish.viewFolio | View your portfolio | = | = |
| studio:signedOut.body | Sign in to see your projects, review requests and invitations. | = | = |
| studio:new.fields.ipHint | Who owns the work, and what contributors may show in their portfolio. | = | = |
| studio:new.fields.portfolioPolicy | Adding to portfolios | Добавление в портфолио | Portfoliolarga qoʻshish |

Also on uipub's pages (from the audit, not key renames): the landing's "Enter Studio" CTA goes to Create
(D-022: one entry point, `/create`). The Studio home's h1 is the user's name; with the new nav, the page is
"Projects".

## uiws · workspace, project, review

### Main design and alternatives (was "line", "adopt", «альтернатива», «muqobil»)

| Key | en | ru | uz |
|---|---|---|---|
| project:line.title | Main design | Основной вариант | Asosiy variant |
| project:line.headApproved | Main design approved | Основной вариант утверждён | Asosiy variant tasdiqlangan |
| project:line.headNotApproved | Main design not yet approved | Основной вариант ещё не утверждён | Asosiy variant hali tasdiqlanmagan |
| project:line.alternatives | = | Варианты: {title} | {title} variantlari |
| project:line.adopt | Use as main | Сделать основным | Asosiy qilish |
| project:line.adoptTitle | Use “{name}” as the main design? | Сделать «{name}» основным вариантом? | «{name}» asosiy variant qilinsinmi? |
| project:line.adoptBody | Its latest version becomes the next version of {piece}. Credits are kept. | Его последняя версия станет следующей версией изделия «{piece}». Авторство сохраняется. | Uning oxirgi versiyasi «{piece}»ning keyingi versiyasi boʻladi. Mualliflar saqlanadi. |
| project:line.adoptConfirm | Use as main design | Сделать основным | Asosiy qilish |
| project:line.adopted | “{name}” is now the main design (V{number}) | Вариант «{name}» стал основным (V{number}) | «{name}» asosiy variant boʻldi (V{number}) |
| project:line.archiveBody | = | Вариант уйдёт в архив. Его версии останутся в истории и доступны для просмотра. | Variant arxivga oʻtadi. Uning versiyalari tarixda qoladi va ochish mumkin. |
| project:line.archiveConfirm | = | Закрыть вариант | Variantni yopish |
| project:activity.verb.alternative_created | = | начал(а) вариант: | variant boshladi: |
| project:activity.verb.alternative_adopted | chose as main design: | сделал(а) основным: | asosiy qildi: |
| review:origin.adopt | Came from an alternative | Из варианта | Variantdan olingan |
| workspace:alternatives.line | Main design | Основной вариант | Asosiy variant |
| workspace:alternatives.kind.main | Main | Основной | Asosiy |
| workspace:alternatives.switch | = | Сменить вариант | Variantni almashtirish |
| workspace:alternatives.new | Try an alternative from this version… | Попробовать вариант от этой версии… | Shu versiyadan variant sinash… |
| workspace:alternatives.status.adopted | Now the main design | Стал основным | Asosiy qilingan |
| workspace:capability.design_alternative | Try alternatives | Создавать варианты | Variantlar yaratish |
| workspace:capability.alternative_adopt | Make an alternative the main design | Делать вариант основным | Variantni asosiy qilish |
| workspace:viewing.newAlternative | Try an alternative… | Попробовать вариант… | Variant sinash… |
| workspace:timeline.alternative | Try an alternative from here… | Попробовать вариант отсюда… | Shu yerdan variant sinash… |
| workspace:timeline.adopt | Use as main design… | Сделать основным… | Asosiy qilish… |
| workspace:timeline.origin.adopt | Made main | Стал основным | Asosiy qilingan |
| workspace:timeline.approvedParallelHelp | Approved as a parallel option. Using it as the main design replaces the current one. | Утверждён как параллельный вариант. Если сделать его основным, он заменит текущий. | Parallel variant sifatida tasdiqlangan. Uni asosiy qilsangiz, joriy asosiy variant almashadi. |
| workspace:alternative.title | Try an alternative from V{number} | Новый вариант от V{number} | V{number} dan yangi variant |
| workspace:alternative.explain | An alternative tries a direction next to the main design. The art director can approve it as a parallel option or make it the main design. | Вариант пробует направление рядом с основным. Арт-директор может утвердить его как параллельный вариант или сделать основным. | Variant asosiy variant bilan yonma-yon boshqa yoʻnalishni sinaydi. Art-direktor uni parallel variant sifatida tasdiqlashi yoki asosiy qilishi mumkin. |
| workspace:alternative.submit | = | Создать вариант | Variant yaratish |
| workspace:alternative.created | = | Вариант «{name}» создан | «{name}» varianti yaratildi |
| workspace:alternative.failed | = | Вариант не создан. | Variant yaratilmadi. |
| workspace:adopt.title | Use “{name}” as the main design? | Сделать «{name}» основным вариантом? | «{name}» asosiy variant qilinsinmi? |
| workspace:adopt.explain (first sentence; keep the rest) | V{number} of “{name}” becomes the next version of the main design. Credits are kept. | V{number} варианта «{name}» станет следующей версией основного варианта. Авторство сохраняется. | «{name}»ning V{number} versiyasi asosiy variantning keyingi versiyasi boʻladi. Mualliflar saqlanadi. |
| workspace:adopt.confirm | Use as main design | Сделать основным | Asosiy qilish |
| workspace:adopt.done | Now the main design as V{number} | Теперь основной вариант — V{number} | Endi asosiy variant — V{number} |
| workspace:adopt.failed | The alternative was not made the main design. | Вариант не стал основным. | Variant asosiy qilinmadi. |
| workspace:conflict.alternative | = | Сохранить мою версию как вариант | Versiyamni variant sifatida saqlash |
| workspace:conflict.alternativeSubmit | = | Сохранить как вариант | Variant sifatida saqlash |
| workspace:comparePanel.differentLines | These versions are on different alternatives; the list shows what separates them, not one person’s edit. | Эти версии в разных вариантах; список показывает разницу между ними, а не правку одного человека. | Bu versiyalar turli variantlarda; roʻyxat ular orasidagi farqni koʻrsatadi, bir kishining tahririni emas. |

### Someone saved meanwhile, and your unsaved changes (was "on this line", "working copy")

| Key | en | ru | uz |
|---|---|---|---|
| workspace:lineMoved.text | {name} saved V{number} while you were working. Your changes start from V{base}. | {name} сохранил(а) V{number}, пока вы работали. Ваши изменения начаты с V{base}. | Siz ishlayotganingizda {name} V{number} ni saqladi. Oʻzgarishlaringiz V{base} dan boshlangan. |
| workspace:conflict.title | Someone saved while you worked | Пока вы работали, сохранили новую версию | Siz ishlayotganingizda yangi versiya saqlandi |
| workspace:conflict.explain | same as lineMoved.text | same | same |
| workspace:restore.conflict | Someone saved a newer version. Look at it, then restore again. | Появилась более новая версия. Посмотрите её и восстановите снова. | Yangiroq versiya saqlandi. Uni koʻrib chiqing va qayta tiklang. |
| workspace:garment.conflict | Someone saved a newer version. Studio has loaded it; try again. | Сохранили более новую версию. Студия её загрузила — попробуйте ещё раз. | Yangiroq versiya saqlandi. Studiya uni yukladi — qaytadan urinib koʻring. |
| workspace:compare.working | Your unsaved changes | Ваши несохранённые изменения | Saqlanmagan oʻzgarishlaringiz |
| workspace:viewing.back | Back to your changes | К вашим изменениям | Oʻzgarishlaringizga qaytish |
| workspace:working.basedOnDirty | Unsaved changes · from V{number} | Несохранённые изменения · от V{number} | Saqlanmagan oʻzgarishlar · V{number} dan |
| workspace:timeline.compareWorking | Compare with your unsaved changes | Сравнить с несохранёнными изменениями | Saqlanmagan oʻzgarishlar bilan solishtirish |
| workspace:discard.explain | Your unsaved changes go back to the version they started from. You can undo this. | Несохранённые изменения вернутся к версии, с которой начаты. Это можно отменить. | Saqlanmagan oʻzgarishlar boshlangan versiyasiga qaytadi. Buni bekor qilish mumkin. |
| workspace:saveState.clean | Saved as V{number} | Сохранено как V{number} | V{number} sifatida saqlangan |

### Review (was en "sign-off"; ru/uz already right unless shown)

| Key | en | ru | uz |
|---|---|---|---|
| project:aside | Reviews, credits and team | = | = |
| project:signoff.title | Reviews | = | = |
| project:signoff.empty | No review requests yet | = | = |
| project:signoff.emptyHelp | Designers request a review of a version from Studio. | Дизайнеры отправляют версию на утверждение из студии. | Dizaynerlar versiyani studiyadan tasdiqlashga yuboradi. |
| project:masthead.credited | Credited — not yet approved | = | = |
| project:activity.verb.review_requested | requested a review of | = | = |
| review:breadcrumb | Project, piece and review | = | = |
| review:loading | Loading the review | = | = |
| review:error.title | The review could not open | = | = |
| review:decision.title | Your decision | = | = |
| review:decision.asDecider | Your role can approve this project’s work. | = | = |
| review:decision.forbidden | Your role cannot approve work here. | = | = |
| review:decision.waitingYou | You requested this review; it waits for the reviewers. | = | = |
| review:decision.requestChanges | Ask for changes | = | = |
| review:decision.approvedToast | Approved — added to the contributors’ verified work | Утверждено — добавлено в подтверждённые работы авторов | Tasdiqlandi — mualliflarning tasdiqlangan ishlariga qoʻshildi |
| review:pending.title | In review | На утверждении | Tasdiqlashda |
| workspace:actions.requestSignoff | Request review | = | = |
| workspace:actions.signoffPending | In review · open | = | Tasdiqlashda · ochish |
| workspace:capability.review_request | Request review | = | = |
| workspace:capability.review_decide | Review: approve or ask for changes | = | = |
| workspace:timeline.signoff | Request review… | = | = |
| workspace:timeline.openReview | Open review | = | = |
| workspace:timeline.inReview | In review | На утверждении | Tasdiqlashda |
| workspace:signoff.title | Request review of V{number} | = | = |
| workspace:signoff.noReviewers | Nobody in this project can approve work yet. Invite an art director or the house. | В проекте пока некому утверждать. Пригласите арт-директора или дом моды. | Loyihada hali tasdiqlay oladigan hech kim yoʻq. Art-direktor yoki moda uyini taklif qiling. |
| workspace:signoff.submit | Request review | = | = |
| workspace:signoff.sent | Review requested for V{number} | = | = |
| workspace:signoff.exists | A review is already open for this version. | = | = |

### Studio as a word (was "atelier"), the 3D garment (was "garment file"), finish controls

| Key | en | ru | uz |
|---|---|---|---|
| project:line.open | Open {title} in Studio | Открыть {title} в студии | {title} ni studiyada ochish |
| project:line.openAtelier | Open in Studio → | Открыть в студии → | Studiyada ochish → |
| review:openAtelier | Open in Studio → | Открыть в студии → | Studiyada ochish → |
| workspace:pageError.title | Studio could not open | Студия не открылась | Studiya ochilmadi |
| workspace:timeline.noPreviewHelp | Previews are captured when a version is saved in Studio. | Превью снимаются при сохранении версии в студии. | Prevyular versiya studiyada saqlanganda olinadi. |
| workspace:environment.atelier | Workroom | Мастерская | Ustaxona |
| workspace:environment.studio | Photo studio | Фотостудия | Fotostudiya |
| project:line.emptyBody | Create the first piece: choose a garment, then its fabrics and colours. | Создайте первое изделие: выберите вид одежды, затем ткани и цвета. | Birinchi kiyimni yarating: kiyim turini, soʻng mato va ranglarni tanlang. |
| workspace:viewportError.asset_load_failed.title | The 3D garment did not load | 3D-модель не загрузилась | 3D model yuklanmadi |
| workspace:parts.empty | This 3D garment has no editable parts. | В этой 3D-модели нет редактируемых деталей. | Bu 3D modelda tahrirlanadigan qismlar yoʻq. |
| workspace:parts.asset | 3D garment | 3D-модель | 3D model |
| workspace:parts.uv | Pattern pieces | Лекала | Andozalar |
| workspace:tools.pattern | Pattern pieces | Лекала | Andozalar |
| workspace:shortcuts.commands.tool_pattern | Pattern pieces | Лекала | Andozalar |
| workspace:inspector.asAuthoredHint | As in the 3D garment | Как в 3D-модели | 3D modeldagidek |
| workspace:inspector.roughness | Matte (slider ends: Glossy ↔ Matte; value = roughness) | Матовость (глянцевая ↔ матовая) | Xiralik (yaltiroq ↔ xira) |
| workspace:inspector.sheen / sheenColour | = | Сияние / Цвет сияния | Tovlanish / Tovlanish rangi |
| workspace:inspector.metalness | Metallic | Металлик | Metallik |
| workspace:inspector.exposure | Light | Свет | Yorugʻlik |
| workspace:inspector.pattern | Print: size and placement | Принт: размер и положение | Naqsh: oʻlcham va joylashuv |
| workspace:library.tile | Print repeat | Раппорт | Naqsh takrori |
| workspace:changes.scope.base | 3D garment | 3D-модель | 3D model |
| workspace:changes.field.asset | 3D garment | 3D-модель | 3D model |
| workspace:changes.field.roughness | Matte | Матовость | Xiralik |
| workspace:changes.field.sheen / sheenColor / sheenRoughness | = | Сияние / Цвет сияния / Мягкость сияния | Tovlanish / Tovlanish rangi / Tovlanish mayinligi |
| workspace:changes.field.metalness | Metallic | Металлик | Metallik |
| workspace:changes.field.exposure | Light | Свет | Yorugʻlik |
| workspace:changes.field.pattern | Print | Принт | Naqsh |
| workspace:garment.open | Replace 3D garment… | Заменить 3D-модель… | 3D modelni almashtirish… |
| workspace:garment.title, garment.submit | Replace 3D garment | Заменить 3D-модель | 3D modelni almashtirish |
| workspace:garment.updated | 3D garment replaced in V{number} | 3D-модель заменена в V{number} | 3D model V{number} da almashtirildi |
| workspace:garment.failed | The 3D garment could not be replaced. Nothing was changed. | Не удалось заменить 3D-модель. Ничего не изменено. | 3D modelni almashtirib boʻlmadi. Hech narsa oʻzgarmadi. |
| workspace:parts.authored | Original | Оригинал | Asl holi |
| workspace:changes.default | Original | Оригинал | Asl holi |
| workspace:changes.authoredFabric | Original | Оригинал | Asl holi |
| workspace:inspector.asAuthored | original | оригинал | asl holi |
| workspace:inspector.resetToAuthored | Use the original colour | Оригинальный цвет | Asl rang |
| workspace:inspector.authoredSheenColour | Original sheen colour | Оригинальный цвет сияния | Asl tovlanish rangi |
| workspace:save.title | Save V{number} (drop " · {lane}" on the main design; keep the alternative's name otherwise) | = | = |
| workspace:save.previews | We save front, back and three-quarter pictures so versions line up. | Мы сохраняем виды спереди, сзади и в три четверти, чтобы версии совпадали. | Versiyalar mos tushishi uchun old, orqa va uchdan toʻrt koʻrinishlarni saqlaymiz. |
| workspace:narrow.message | Replaced by the mobile studio (D-022). Desktop-only tools say: "Replacing the 3D garment needs a larger screen." | «Замена 3D-модели доступна на большом экране.» | «3D modelni almashtirish katta ekranda mavjud.» |

## atelier-ai · ai

| Key | en | ru | uz |
|---|---|---|---|
| ai:stats.decisions | {n, plural, =0 {no review decisions} one {# review decision} other {# review decisions}} | = | = |
| ai:errors.proposal_stale | A newer version was saved since this one was reviewed. Review the latest version to get proposals for it. | С момента разбора этой версии сохранили более новую. Запросите разбор последней версии, чтобы получить предложения для неё. | Bu versiya tahlil qilinganidan keyin yangiroq versiya saqlandi. Takliflar olish uchun eng soʻnggi versiyani tahlil qiling. |
| ai:errors.version_conflict | A newer version was saved since this one was reviewed. | С момента разбора этой версии сохранили более новую. | Bu versiya tahlil qilinganidan keyin yangiroq versiya saqlandi. |
| ai:cd.suggestions.lineMoved | a newer version was saved after V{number}; restore from the version history | после V{number} сохранили более новую версию; восстановите из истории версий | V{number} dan keyin yangiroq versiya saqlandi; versiyalar tarixidan tiklang |
| ai:cd.change.roughness | Matte: {value} | Матовость: {value} | Xiralik: {value} |
| ai:cd.field.roughness | matte | матовость | xiralik |
| ai:cd.change.metalness | Metallic: {value} | Металлик: {value} | = |
| ai:cd.field.metalness | metallic | металлик | = |
| ai:cd.change.exposure | Light: {value} | Свет: {value} | Yorugʻlik: {value} |
| ai:cd.environment.atelier / .studio | Workroom / Photo studio | Мастерская / Фотостудия | Ustaxona / Fotostudiya |
| ai:cd.change.clear | Back to the original look: {fields} | = | = |
| ai:plan.instructionsPlaceholder | Add a textile specialist and a fitting milestone before the review | = | = |
| ai:talent.notRankedHint | No relevant verified work visible to your house — look at their portfolio yourself. | = | = |
| ai:talent.openFolio | Open {name}’s portfolio | = | = |

## platform · errors

| Key | en | ru | uz |
|---|---|---|---|
| errors:version_conflict | Someone saved a newer version while you were editing. Look at it, or save your work as an alternative. | Пока вы редактировали, сохранили более новую версию. Посмотрите её или сохраните свою работу как вариант. | Siz tahrirlayotganingizda yangiroq versiya saqlandi. Uni koʻrib chiqing yoki ishingizni variant sifatida saqlang. |
| errors:alternative_closed | This alternative is closed (it became the main design or was archived). | Этот вариант закрыт (стал основным или в архиве). | Bu variant yopilgan (asosiy qilingan yoki arxivlangan). |
| errors:alternative_empty | = | В этом варианте ещё нет версий. | Bu variantda hali versiya yoʻq. |
| errors:main_alternative | The main design cannot be made main or archived. | Основной вариант нельзя сделать основным или архивировать. | Asosiy variantni asosiy qilib yoki arxivlab boʻlmaydi. |
| errors:review_closed | This review is already closed. | = | = |
| errors:review_exists | This version already has an open review. | = | = |
| errors:review_self_approval | You cannot approve your own review request. | = | = |
| errors:reviewer_invalid | This person cannot approve work in this project. | = | = |
| errors:portfolio_exists | This version is already in your portfolio. | = | = |

## identity · common

| Key | en | ru | uz |
|---|---|---|---|
| common:meta.description | The professional 3D studio where fashion talent creates, collaborates, proves its skills and connects with the industry. | Профессиональная 3D-студия, где модные таланты создают, сотрудничают, подтверждают навыки и находят путь в индустрию. | Moda isteʼdodlari yaratadigan, hamkorlik qiladigan, mahoratini isbotlaydigan va sanoat bilan bogʻlanadigan professional 3D studiya. |

## lead · create

The ru builder says «вещь» in 12 keys (`create:metaTitle`, `title`, `steps.garment`, `garment.empty`, `style.hint`,
`style.whole`, `save.create`, `save.signinHint`, `errors.network`, `errors.forbidden`, `errors.invalid`,
`errors.unknown`). Everywhere else the product says «изделие», so the builder should match (glossary rule 1):
«Создать изделие», «изделие», with matching endings (вещь is feminine, изделие is neuter: «эта вещь» → «это изделие»).

## product · roles, skills (applied by product)

`roles:*` and `skills:*` follow the glossary in the same change: review instead of sign-off, main design instead of
line, 3D garment instead of garment file, light and views instead of exposure and cameras, portfolio instead of Folio,
Studio instead of atelier.
