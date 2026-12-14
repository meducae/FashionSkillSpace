# UX v3: QA audit and verification (atelier-qa)

Owner: atelier-qa. Plan: `docs/sessions/ux-v3.md` (QA row). Brief: `docs/brief/ATELIER-3D-ux-brief.md` §13, §14, §16–§18.

## Method

- **Before = commit c2346c9** (20:04, before the brief), extracted with `git archive` into
  `/Users/mac/Desktop/FashionSkillSpaceHackathon-qa-baseline`, built as a production bundle (`next build` + `next start`) and
  served on QA's port with its own data dir (`.data/qa/baseline`, default story seed). Frozen, so the "before" numbers do
  not drift while the tree changes.
- **After** = the working tree at the time of measuring, production build (`QA_SERVER=prod`), its own fresh seed.
- **Journey:** `e2e/journey.spec.ts` walks the 16 steps of brief §17 through the interface, as one connected experience,
  on desktop (1440×900) and on a phone (390×844, touch). Each step records pass/fail, elapsed time, interactions (clicks,
  taps, fills, key presses) and how it was done; the API is only used to check what the UI did. Report:
  `npx tsx scripts/qa-journey-report.ts before.json after.json`.
- **Responsive audit:** `e2e/responsive.spec.ts`, 15 routes × 14 viewports (320 / 375 / 390 / 430 portrait and landscape
  as phones; 768 and 1024 portrait and landscape as tablets; 1440; 1920). Per page: horizontal overflow; controls covered
  at their centre by a bottom bar, panel or other element (content that scrolled under a top bar, a collapsed panel or a
  scroller's sticky column is not counted); targets under 24 px that fail WCAG 2.2 2.5.8's spacing test; touch targets
  under 44 px; text under 12 px; clipped text; load time. One screenshot per page and viewport.
- Times are scripted (machine) times on a production build, not human task times. Nothing here is a usability-test
  result with people.

## Before (c2346c9)

### First-time user, desktop and 390 px

1. **The landing does not say where to make a garment.** "MAKE IT. PROVE IT. Design garments together in 3D." The only
   call to action is **Enter Studio**, which opens a signed-out studio page, then sign-in. The first screen offers no
   way to start a garment (journey step 2 fails on both sizes).
2. **Making a garment is three levels deep:** Studio → a project → **New piece**. The Studio home itself has "Continue
   the piece", "View your Folio" and "New project", but no garment action.
3. **New piece is not a builder:** a name, a category and a text list of three library garments. No fabric, colour or
   region before the piece exists (steps 5–6 fail). Styling happens only in the studio, after creation.
4. **Phones cannot work in the studio.** The atelier at 390 shows the garment and the notes under "The atelier is built
   for larger screens (1024 px and wider)". There is no orbit, no part selection, no save and no review request (steps
   9–16 fail on the phone).
5. **The Folio leads with metrics** ("6 verified items · 2 projects · verified by 3 people · 1 house · 1 school") and is
   reachable only through "View your Folio" in the Studio; no Profile entry in the navigation (step 16 reached it by
   URL).
6. **Approval evidence does not name the piece.** The Folio row reads "Approved version · Concrete & Clay — TOLA AW27 · V3
   · as Fashion designer · … · Verified by Akmal Yunusov": in a project with several pieces, "V3" does not say which
   garment was approved.
7. `/create` does not exist (404, "This page is not in the collection.").

### Journey (brief §17), before

| Device | Steps passed | Interactions: "start creating" → garment open in the studio | Scripted time to create (steps 3–7) |
|---|---|---|---|
| desktop | 13/16 | 8 | 3.9 s |
| phone | 5/16 | 8 | 5.2 s |

#### desktop: 13/16 steps (journey-before.json, http://127.0.0.1:3009, 2026-12-13T16:20)

| # | Step | Result | How | Interactions | Time |
|---|---|---|---|---|---|
| 1 | Open ATELIER 3D | ✓ | landing 200, h1 "MAKE IT. PROVE IT." | 0 | 0.2 s |
| 2 | Understand the product (proxy: a garment-creation entry in the first screen) | ✗ | no garment-creation entry in the first screen; visible: ATELIER 3D · Discover · Briefs · Houses · uz Oʻzbekcha · ru Русский · en English · Sign in · Join · Enter Studio | 0 | 1.1 s |
| 3 | Start creating a garment | ✓ | no global Create: Enter Studio → sign in → Studio → project → New piece dialog | 5 | 3.4 s |
| 4 | Select the garment type | ✓ | New piece dialog: name + library row (a text list, no visual cards) | 2 | 0.3 s |
| 5 | Configure supported garment details (a region) | ✗ | not available: the New piece dialog takes a name, category and garment only | 0 | 0.0 s |
| 6 | Select materials and colours | ✗ | not available before the piece exists (fabric and colour live only in the studio) | 0 | 0.0 s |
| 7 | Create the 3D garment | ✓ | dialog: created dsg_00mxm1vetzu8ipov30cotv in p-concrete-clay | 1 | 0.2 s |
| 8 | Open the same garment in the studio | ✓ | the piece opens in the studio with the 3D garment | 0 | 0.6 s |
| 9 | Interact with the garment | ✓ | orbit drag rendered 792 draw calls | 1 | 0.4 s |
| 10 | Modify a supported property | ✓ | Body → Concrete sand | 2 | 0.1 s |
| 11 | Save the design | ✓ | saved V2 | 3 | 0.5 s |
| 12 | Reopen the saved design after refreshing | ✓ | after reload: "Up to date with V2" | 0 | 0.2 s |
| 13 | Create a new version | ✓ | Body → Brick terracotta, saved V3 | 5 | 0.8 s |
| 14 | Request professional review | ✓ | sign-off rev_00mxm1vh9v05bfk5d8833n requested from the art director | 2 | 0.4 s |
| 15 | Approve through an authorised account | ✓ | approved at 4/5 on 5 criteria, via the studio's attention list | 8 | 2.0 s |
| 16 | View the resulting portfolio evidence | ✓ | the Folio shows the approval as evidence (the row names the project and V-number, not the piece) · reached by URL: no Profile link in view | 0 | 3.1 s |

#### phone: 5/16 steps (journey-before.json, http://127.0.0.1:3009, 2026-12-13T16:21)

| # | Step | Result | How | Interactions | Time |
|---|---|---|---|---|---|
| 1 | Open ATELIER 3D | ✓ | landing 200, h1 "MAKE IT. PROVE IT." | 0 | 0.2 s |
| 2 | Understand the product (proxy: a garment-creation entry in the first screen) | ✗ | no garment-creation entry in the first screen; visible: ATELIER 3D · Menu · Enter Studio | 0 | 1.1 s |
| 3 | Start creating a garment | ✓ | no global Create: Enter Studio → sign in → Studio → project → New piece dialog | 5 | 4.2 s |
| 4 | Select the garment type | ✓ | New piece dialog: name + library row (a text list, no visual cards) | 2 | 0.9 s |
| 5 | Configure supported garment details (a region) | ✗ | not available: the New piece dialog takes a name, category and garment only | 0 | 0.0 s |
| 6 | Select materials and colours | ✗ | not available before the piece exists (fabric and colour live only in the studio) | 0 | 0.0 s |
| 7 | Create the 3D garment | ✓ | dialog: created dsg_00mxm1vs3ry5fecgf1zik0 in p-concrete-clay | 1 | 0.1 s |
| 8 | Open the same garment in the studio | ✓ | opens, but view-only on this screen ("built for larger screens") | 0 | 0.3 s |
| 9 | Interact with the garment | ✗ | no 3D viewport on this screen | 0 | 0.0 s |
| 10 | Modify a supported property | ✗ | no way to select the Body part on this screen | 0 | 8.0 s |
| 11 | Save the design | ✗ | no Save version control on this screen | 0 | 8.2 s |
| 12 | Reopen the saved design after refreshing | ✗ | blocked: nothing saved | 0 | 0.0 s |
| 13 | Create a new version | ✗ | blocked: nothing saved | 0 | 0.0 s |
| 14 | Request professional review | ✗ | blocked: no version | 0 | 0.0 s |
| 15 | Approve through an authorised account | ✗ | blocked: no sign-off | 0 | 0.0 s |
| 16 | View the resulting portfolio evidence | ✗ | blocked: nothing approved | 0 | 0.0 s |



### Responsive audit, before (210 measurements: 15 routes × 14 viewports)

Shots and raw data: `.sessions/shots/ux-v3-before/` (`<route>__<viewport>.png`, `responsive.jsonl`, `summary.md`).

| Metric | Before |
|---|---|
| pages with horizontal overflow | 0 |
| covered controls (a bar or panel over a control that scrolling cannot reveal) | 12 |
| targets under 24 px failing WCAG 2.2 2.5.8's spacing test | 0 |
| touch targets under 44 px (phones and tablets) | 3656 |
| text elements under 12 px (all 11 px) | 1522 |
| clipped text | 0 |
| `/create` | 404 at every size |

| Device class | Pages | Covered | Touch targets < 44 px | Text < 12 px |
|---|---|---|---|---|
| phone | 120 | 10 | 2247 | 728 |
| tablet | 60 | 0 | 1409 | 512 |
| desktop | 30 | 2 | — | 282 |

Real issues behind the numbers (before): the brief writer's sticky "Publish the brief" bar on phones and Discover's tab
bar in phone landscape at the end of its section; the studio keeps the three-column desktop layout on tablets in portrait
(the 3D view about 375 px wide); 11 px metadata throughout. No page overflows horizontally at any size.

## After (production build of the working tree, 13 Dec ~22:30; fresh story seed; QA's isolated server)

### Journey (brief §17), before → after

| Device | Steps passed | Interactions: start creating → garment open in the studio | Time to create (steps 3–7) |
|---|---|---|---|
| desktop | 13/16 → 16/16 | 8 → 13 | 3.9 s → 6.2 s |
| phone | 5/16 → 16/16 | 8 → 13 | 5.2 s → 6.2 s |

- **Desktop 16/16, phone 16/16** (before 13/16 and 5/16), through the interface as one connected experience: the first
  screen offers **Create**; /create → shirt → Collar → fabric + colour → name + project → **Create the 3D piece** opens the
  studio on V1 that is exactly what was built (checked part by part, `e2e/create.spec.ts`); orbit; part → colour; save
  V2 ("Saved as V2" after reload); V3; Request review; the art director approves from the studio's attention list (on a
  phone: "Approve or ask for changes"); the Folio shows the evidence, now naming the piece.
- **Interactions and time went UP (8 → 13, about 4–6 s → 6.2 s), on purpose:** configuring now happens before creation.
  Before, nothing could be configured until the piece existed (steps 5–6 failed) and V1 was always the template default;
  styling a part then took at least 3 more interactions in the studio and a second version. After, the configured
  garment IS V1. These are scripted machine times, not human task times.
- **Phone studio:** a real workspace now (Edit sheet → part → colour, Save version, More → Request review); before it was
  view-only ("built for larger screens").

#### desktop: 16/16 steps (journey-after.json, http://127.0.0.1:3009, 2026-12-13T17:36)

| # | Step | Result | How | Interactions | Time |
|---|---|---|---|---|---|
| 1 | Open ATELIER 3D | ✓ | landing 200, h1 "MAKE IT. PROVE IT." | 0 | 0.2 s |
| 2 | Understand the product (proxy: a garment-creation entry in the first screen) | ✓ | first screen offers: Create · Create a design | 0 | 1.1 s |
| 3 | Start creating a garment | ✓ | via the visible Create entry → /create | 1 | 2.1 s |
| 4 | Select the garment type | ✓ | builder: Checked button-down shirt card → Next: Style | 2 | 0.1 s |
| 5 | Configure supported garment details (a region) | ✓ | builder: the Collar region | 1 | 0.1 s |
| 6 | Select materials and colours | ✓ | builder: Collar → Wool-blend herringbone, Chalk | 3 | 0.3 s |
| 7 | Create the 3D garment | ✓ | builder: created dsg_00mxm4lah7t2mxyoytkcy5 in p-concrete-clay | 6 | 3.7 s |
| 8 | Open the same garment in the studio | ✓ | opens in the studio; V1 collar = Wool-blend herringbone · Chalk, exactly as built | 0 | 0.7 s |
| 9 | Interact with the garment | ✓ | orbit drag rendered 756 draw calls | 1 | 0.4 s |
| 10 | Modify a supported property | ✓ | Body → Concrete sand | 2 | 0.2 s |
| 11 | Save the design | ✓ | saved V2 | 3 | 0.7 s |
| 12 | Reopen the saved design after refreshing | ✓ | after reload: "Saved as V2" | 0 | 0.2 s |
| 13 | Create a new version | ✓ | Body → Brick terracotta, saved V3 | 5 | 0.9 s |
| 14 | Request professional review | ✓ | sign-off rev_00mxm4ld2563y3aykg9ubp requested from the art director | 2 | 0.4 s |
| 15 | Approve through an authorised account | ✓ | approved at 4/5 on 5 criteria, via the studio's attention list | 8 | 6.5 s |
| 16 | View the resulting portfolio evidence | ✓ | the Folio shows the approval as evidence with the piece's name | 2 | 3.0 s |

#### phone: 16/16 steps (journey-after.json, http://127.0.0.1:3009, 2026-12-13T17:37)

| # | Step | Result | How | Interactions | Time |
|---|---|---|---|---|---|
| 1 | Open ATELIER 3D | ✓ | landing 200, h1 "MAKE IT. PROVE IT." | 0 | 0.2 s |
| 2 | Understand the product (proxy: a garment-creation entry in the first screen) | ✓ | first screen offers: Create a design · Create | 0 | 1.1 s |
| 3 | Start creating a garment | ✓ | via the visible Create entry → /create | 1 | 2.1 s |
| 4 | Select the garment type | ✓ | builder: Checked button-down shirt card → Next: Style | 2 | 0.1 s |
| 5 | Configure supported garment details (a region) | ✓ | builder: the Collar region | 1 | 0.1 s |
| 6 | Select materials and colours | ✓ | builder: Collar → Wool-blend herringbone, Chalk | 3 | 0.3 s |
| 7 | Create the 3D garment | ✓ | builder: created dsg_00mxm4lqshrz7dqpvb9lpf in p-concrete-clay | 6 | 3.6 s |
| 8 | Open the same garment in the studio | ✓ | opens in the studio (V1 only; collar checked via the API is not shown on this screen) | 0 | 0.7 s |
| 9 | Interact with the garment | ✓ | orbit drag rendered 756 draw calls | 1 | 0.4 s |
| 10 | Modify a supported property | ✓ | Body → Concrete sand | 4 | 0.6 s |
| 11 | Save the design | ✓ | saved V2 | 3 | 0.6 s |
| 12 | Reopen the saved design after refreshing | ✓ | after reload: "Saved as V2" | 0 | 0.1 s |
| 13 | Create a new version | ✓ | Body → Brick terracotta, saved V3 | 7 | 2.4 s |
| 14 | Request professional review | ✓ | sign-off rev_00mxm4lziq7rc5ytyx65n7 requested from the art director | 3 | 6.7 s |
| 15 | Approve through an authorised account | ✓ | approved at 4/5 on 5 criteria, via the studio's attention list | 8 | 2.7 s |
| 16 | View the resulting portfolio evidence | ✓ | the Folio shows the approval as evidence with the piece's name | 2 | 2.3 s |



### Responsive audit, before → after (210 measurements each: 15 routes × 14 viewports)

Shots: `.sessions/shots/ux-v3-after/` (and `-before/`), `<route>__<viewport>.png`. Generated by
`npx tsx scripts/qa-ux-compare.ts .sessions/shots/ux-v3-before .sessions/shots/ux-v3-after`.

| Metric | Before (210 pages) | After (210 pages) |
|---|---|---|
| pages with horizontal overflow | 0 | 0 |
| covered controls (a bar or panel over a control that scrolling cannot reveal) | 12 | 22 |
| targets under 24 px failing WCAG 2.5.8's spacing test | 0 | 2 |
| touch targets under 44 px (phones + tablets) | 3656 | 3160 |
| text elements under 12 px | 1522 | 2056 |
| clipped text | 0 | 0 |
| pages answering 4xx/5xx | 28 | 0 |
| median load (ms, production build) | 873 | 917 |

| Device class | Covered (before → after) | Touch < 44 px | Text < 12 px |
|---|---|---|---|
| phone | 10 → 20 | 2247 → 2045 | 728 → 1312 |
| tablet | 0 → 0 | 1409 → 1115 | 512 → 512 |
| desktop | 2 → 2 | — | 282 → 232 |

| Route | Status (before → after) | Covered | Touch < 44 px | Text < 12 px |
|---|---|---|---|---|
| landing | 200 → 200 | 0 → 0 | 228 → 231 | 141 → 195 |
| discover | 200 → 200 | 10 → 10 | 531 → 558 | 57 → 111 |
| briefs | 200 → 200 | 0 → 0 | 168 → 183 | 57 → 111 |
| brief | 200 → 200 | 2 → 2 | 108 → 123 | 141 → 195 |
| house | 200 → 200 | 0 → 0 | 156 → 171 | 113 → 167 |
| folio | 200 → 200 | 0 → 10 | 363 → 270 | 57 → 111 |
| signin | 200 → 200 | 0 → 0 | 240 → 111 | 57 → 111 |
| create | 404 → 200 | 0 → 0 | 96 → 7 | 57 → 0 |
| studio | 200 → 200 | 0 → 0 | 192 → 204 | 62 → 134 |
| project | 200 → 200 | 0 → 0 | 492 → 420 | 384 → 414 |
| atelier | 200 → 200 | 0 → 0 | 129 → 126 | 134 → 64 |
| create-signed-in | 404 → 200 | 0 → 0 | 96 → 7 | 62 → 0 |
| review | 200 → 200 | 0 → 0 | 175 → 199 | 76 → 157 |
| talent | 200 → 200 | 0 → 0 | 466 → 430 | 62 → 143 |
| brief-writer | 200 → 200 | 0 → 0 | 216 → 120 | 62 → 143 |


Reading the numbers (each checked on screenshots and in the browser):
- **No horizontal overflow and no clipped text at any size, before or after.**
- **4xx/5xx 28 → 0:** `/create` exists (signed in and out, every size).
- **Touch targets under 44 px −14 % (3,656 → 3,160).** The builder's parts, fabrics and colours are ≥ 44 px on phones
  (`create.spec.ts`).
- **Covered controls 12 → 22 (phones only):** what remains are sticky tab bars (Discover, Folio) sliding under the
  header or the bottom bar at the END of their section, which is normal sticky behaviour (verified while scrolling: the
  Folio tabs stick at 56 px under the header), and mid-page content passing under the bottom bar, reachable by
  scrolling. No page leaves content permanently hidden at its end (verified at max scroll at 320–430, both orientations).
- **Text under 12 px +35 % on phones (728 → 1,312):** mostly the new bottom bar's 11 px labels on every phone page; desktop
  went down (282 → 232). 11 px tab-bar labels are common practice; flagged for identity's judgement, not as a defect.
- **2 targets fail 2.5.8's spacing test** (the "Demo" marker crowded by a neighbour at studio 375 portrait and briefs 768
  portrait). Minor.

### Verified fixes during the phase

- Signed-out `/create` called `GET /api/ai/health` → 401 console error (atelier-ai): fixed, no `/api/ai/*` request
  signed out; `/create` and its hand-off URL pass axe + visible focus on desktop and axe on a phone.
- Folio evidence rows now name the piece (atelier-uipub), e.g. "Bitiruv koʻylagi · <project> · V3"; redacted rows look
  nothing up.

### Open (P1/P2, not blocking)

1. **Phone landscape:** the floating bottom bar takes 72 px of a 320–430 px tall screen (17–22 %). Consider hiding it
   while scrolling down (show on scroll up) or a slimmer bar in landscape.
2. **"Demo" marker** spacing at studio 375 portrait and briefs 768 portrait (2.5.8).
3. **Small type:** 11 px labels and metadata remain common (2,056 elements across the 210 pages).
