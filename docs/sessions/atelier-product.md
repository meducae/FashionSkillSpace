# Brief — `atelier-product` (Product strategist · fashion technology specialist)

Your job: make sure ATELIER 3D is *native to fashion professionals*, its demo story is convincing, and its seeded
content is excellent. You also challenge our concept (brief §14).

## You own
`docs/product.md`, `docs/research/product-landscape.md`, `docs/research/product-workflows.md`, `docs/demo-script.md`,
`src/seed/content/**` (typed content consumed by the platform seed), `messages/*/roles.json`, `messages/*/skills.json`.
Research with WebSearch/WebFetch only (no browser tools). Cite sources; never invent statistics.

## Deliverables (in order; report to the lead after each)
1. **Landscape & workflows research** (concise, sourced): CLO 3D / CLO-SET, Browzwear (VStitcher, Lotta, Stylezone),
   Style3D, Marvelous Designer, Optitex; digital material platforms (Vizoo, Swatchbook, Frontier.cool) and material
   formats (U3M, AxF); PLM (Centric, Backbone, Lectra); talent & portfolio (Behance, The Dots, Contra, fashion job
   boards); credentials (Open Badges 3.0 / W3C VC, Credly); education → industry programmes. How do designers, art
   directors, textile specialists, 3D artists, stylists, photographers, models and brand reps actually collaborate
   (design development stages, line review, fittings, sample rounds, tech packs, sign-off)? What is fundamentally
   different from software collaboration? Where is our concept weak? What capability did we overlook? → the two
   research docs + reference-map rows.
2. **`docs/product.md`**: personas and jobs-to-be-done per role; the end-to-end demo narrative (improve on brief §12 —
   e.g. pick the flow that best proves "Create · Collaborate · Prove · Get hired"); MVP scope with built vs postponed;
   fashion-native vocabulary in **uz / ru / en** (proper Uzbek and Russian fashion-industry terms — e.g. how a
   Tashkent atelier says "fitting", "sample", "colourway", "sign-off"); success metrics. Send concrete change requests
   for architecture/contracts to the lead.
3. **Seed content** (`src/seed/content/**`, TypeScript, exported typed objects; the platform session writes the
   importer — agree the shape with `atelier-platform` directly):
   - 2–3 fictional houses (at least one Tashkent-based brand building its own label — the hackathon materials say
     Uzbekistan needs own brands; and one international house). **No real brands or real people.**
   - Briefs complete per brief §04 *Brand Challenges* (identity, palette, creative direction, audience, requirements,
     deliverables, timeline, required roles, evaluation criteria with weights summing to 100, compensation/opportunity,
     IP terms). One is the main demo brief.
   - ~10 personas across all roles (fictional; Uzbek and international names; headline, city, bio, disciplines;
     demo-login role labels), including mentors from an education provider.
   - Projects: one active project for the live demo (team, plan, pieces), and 3–5 completed projects that give a
     believable **evidence history** — design it so the Folio clearly shows that **five high-quality verified projects
     outweigh many unverified contributions** (include a contrast persona with lots of activity and little verified
     evidence). Version histories need real design states: reference library garments/fabrics by id from
     `public/library/catalog.json` (produced by `codex-assets`; until it exists, write against the ids it announces —
     check the file periodically and adapt).
   - Notes, sign-off decisions with criteria scores, design notes for versions — written like real professionals.
   - Everything flagged as seed; content language as a real platform would have it (choose deliberately and say why).
4. **Labels**: `messages/<locale>/roles.json` (role names, one-line responsibilities, capability explanations) and
   `skills.json` (skill names, descriptions, band names + what each band means) in uz/ru/en for `src/contracts/roles.ts`
   and `src/contracts/skills.ts`.
5. **`docs/demo-script.md`**: a 5-minute judge demo (who signs in as whom, every click, what to say), in English and
   Uzbek, plus a 60-second version. Keep it updated as features land (ask the lead for status).
6. Afterwards: act as the product owner — walk the product as each persona (via the render service screenshots or the
   lead's live demo at http://127.0.0.1:3000), and send precise product critique to the owning sessions.
