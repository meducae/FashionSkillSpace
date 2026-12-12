# Brief — `atelier-uipub` (Senior designer-engineer · public, discovery, Folio, houses, studio) — port 3002

Your job: every ATELIER 3D experience outside the workspace — each with its own purpose and composition, one coherent
identity (brief §06, §10, §16). Public = editorial and immersive; Discover = curated visual exploration; Folio = living
portfolio + evidence; House = professional brand environment; Studio = signed-in home and brand tools.

## You own
`src/features/{landing,discover,folio,house,studio,auth,shell}/**`, `src/app/page.tsx`,
`src/app/{signin,signup,discover,briefs,houses,u,studio,credits}/**`, `src/app/not-found.tsx`, `src/app/error.tsx`,
`messages/*/{landing,discover,folio,house,studio,auth,shell}.json`.

## Dependencies (built in parallel — integrate as they land; never edit their files)
Data: `src/server/queries/*` + `src/client/**` (atelier-platform). Primitives `src/ui/**` (atelier-components), icons
`src/icons` and imagery `public/images` (atelier-identity — **wait for its direction message before composing the
landing visually**; meanwhile build IA, data flow, copy and the functional pages). 3D: `AtelierViewer` from
`@/three/viewer` (codex-engine). The landing's signature 3D sequence will be built later by a Codex session as a
component you place (`@/three/landing`), so leave a clearly bounded slot for it. AI: `ProjectArchitectPlan` and
`TalentRecommendations` from `src/features/ai/**` (atelier-ai).

## Deliverables
1. **Shell**: public header (wordmark, Discover, Briefs, Houses, locale switcher UZ · RU · EN, sign in / avatar menu
   with Studio + sign out), footer (credits link), not-found and error pages.
2. **Landing `/`**: an original editorial experience, not a generic hero/bento page: the manifesto
   (Create · Collaborate · Prove · Get hired), how fashion collaboration works here (piece → versions → sign-off →
   verified evidence → hired) shown with real product moments, for talent / houses / educators, the problem framed with
   the hackathon research **as attributed claims**, live content from the platform (open briefs, approved work —
   seed content labelled "Demo data"), and the slot for the signature 3D sequence.
3. **Discover `/discover`**: open briefs, approved pieces (previews; open in a light 3D viewer), people by verified
   skills, houses; filters (role, skill, category); visual exploration over repetitive cards.
4. **Brief `/briefs/[briefId]`**: every field of brief §04 *Brand Challenges*; participating teams; "Start a project
   for this brief" (team formation with required roles + invitations); submissions (brand view: shortlist/select).
5. **House `/houses/[slug]`**: identity, briefs, selected work, team.
6. **Folio `/u/[handle]`**: editorial portfolio with an interactive 3D piece (`AtelierViewer`), **evidence ledger**
   (skill bands with "based on N verified items from M projects"; each item → version, reviewer, criteria scores,
   date), credits in masthead style, brief outcomes; respects privacy (only evidence the viewer may see); seeded people
   labelled. Make the anti-volume principle visible (verified evidence, not activity counts).
7. **Studio `/studio`**: my projects, sign-off queue, invitations, briefs; for brand reps: my briefs, submissions,
   talent. `/studio/briefs/new`: write a brief → AI Project Architect → edit plan → publish. `/studio/talent`: filters +
   AI recommendations with evidence citations → shortlist (human decision) → invite to a brief.
8. **Auth** `/signin`, `/signup` (+ demo access: persona cards with role, clearly labelled as demo).
9. **Credits** `/credits`: every third-party asset, font, icon set and image with licence and attribution (read
   `public/library/CREDITS.md`, `public/images/CREDITS.md` and the identity docs).
Every view: loading/empty/error states, uz/ru/en, keyboard, reduced motion, responsive (these pages must be excellent
on mobile too). Use motion where it communicates (scroll-linked editorial reveals on the landing are fine; GSAP only on
the landing). Screenshot at 390×844, 1440×900, 1920×1080 via the render service and critique before reporting.
