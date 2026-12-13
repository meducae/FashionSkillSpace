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
| covered controls (bottom bar, panel or other element over a control's centre) | 20 |
| targets under 24 px failing WCAG 2.2 2.5.8's spacing test | 0 |
| touch targets under 44 px (phones and tablets) | 3656 |
| text elements under 12 px (all 11 px) | 1522 |
| clipped text | 0 |
| `/create` | 404 at every size |

| Device class | Pages | Covered | Touch targets < 44 px | Text < 12 px |
|---|---|---|---|---|
| phone | 120 | 15 | 2247 | 728 |
| tablet | 60 | 2 | 1409 | 512 |
| desktop | 30 | 3 | — | 282 |

Real issues behind the numbers (before):
- **Brief writer on phones (320–430):** the sticky "Publish the brief" bar covers the last fields even when the page is
  scrolled to the bottom (no bottom padding for the bar).
- **Discover in phone landscape:** the tab bar slides under the sticky header at the end of its container (minor).
- **Tablet portrait (768/1024):** the studio keeps the three-column desktop layout; the 3D view is about 375 px wide.
- **Small type:** 11 px metadata and labels throughout (1,522 elements); no 2.5.8 failures once spacing is counted, but
  thousands of touch targets under 44 px on phones (locale switch, Demo marker, inline links, swatches).
