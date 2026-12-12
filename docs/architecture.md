# ATELIER 3D — Architecture (v1, owned by the lead session)

Read `docs/brief/ATELIER-3D-brief.md` first. This document fixes the shared decisions that every session builds on.
Changes to anything here go through the lead session (`fashionskillspacehackathon-b0`). Rationale lives in `docs/decisions.md`.

---

## 1. Product model — what is different about fashion collaboration

Software collaboration is text-first, mergeable and machine-verifiable. Fashion collaboration is:

1. **Visual and spatial.** Feedback points at *a place on a garment* ("this lapel", "the hem break"), so notes are
   anchored on the 3D surface, and diffs are visual (before/after views + material/colour deltas), not line diffs.
2. **Curated, not merged.** Alternatives are not merged line-by-line. An art director *selects* one direction
   ("the edit"). So branches are **Alternatives** and merging is **Adopt**.
3. **Multi-role and layered.** A finished look combines silhouette (designer), fabric (textile specialist), digital build
   (3D artist), styling (stylist), light and camera (photographer), fit and presentation (model), and sign-off
   (art director / brand). Credits work like an editorial masthead, so attribution is **per role**.
4. **Judged on taste, not tests.** Quality is decided by credible people against a brief. Proof of Skill is
   therefore **reviewer-verified evidence weighted by who verified it and what was at stake**, never activity counts.
5. **IP-sensitive.** Unreleased collections are confidential. Private by default; publication to a portfolio is an
   explicit act, constrained by the brief's IP terms.
6. **Visual ≠ manufacturable.** AI critique is visual and brand-level. It must never pretend to validate pattern,
   grading, construction or fit.

### Vocabulary (UI uses the fashion terms; code uses the code terms)

| GitHub idea | ATELIER 3D UI term | Code entity |
|---|---|---|
| Repository | Project | `project` |
| — | Piece (one garment design) | `design` |
| Commit | Version + design note | `version` |
| Branch | Alternative (colourway · fabrication · silhouette · styling) | `alternative` (`main` = the Line) |
| Merge | Adopt (alternative becomes the line) | `version.origin = 'adopt'` |
| Pull request | Sign-off request | `review` |
| Review comment | Note (optionally pinned on the garment) | `note` |
| Contributors | Credits (per role) | `version.credits`, `project_member` |
| Profile | Folio (portfolio + evidence) | `user`, `portfolio_item`, `evidence` |
| Issues | Plan tasks & milestones | `task`, `milestone` |
| Organisation | House (brand) | `brand` |
| Hackathon / challenge | Brief | `brief` |

### Roles and what each one actually does (capabilities are enforced server-side)

| Role | Real responsibility in the product | Key capabilities |
|---|---|---|
| Fashion designer | Silhouette, colour, material direction; creates pieces & alternatives; requests sign-off | `design.edit`, `design.version`, `design.alternative`, `review.request`, `note.*` |
| Textile specialist | Curates the project fabric library, fabric properties & scale, fabrication alternatives | `material.manage`, `design.edit`, `design.version` |
| 3D artist | Imports/replaces garment assets, fixes geometry issues, cameras/environment | `asset.import`, `design.edit`, `design.version`, `scene.present` |
| Stylist | Composes looks: garment + accessories; styling alternatives | `look.compose`, `design.alternative`, `design.version` |
| Photographer | Light, camera bookmarks, presentation renders for the lookbook | `scene.present`, `design.version` |
| Model | Fit notes (a distinct note kind designers must resolve), presentation credit | `note.fit`, `note.create` |
| Art director | Creative direction, sign-off with criteria scores, adopts alternatives | `review.decide`, `alternative.adopt`, `note.*` |
| Brand representative | Publishes briefs, reviews submissions, selects, discovers talent | `brief.manage`, `submission.decide`, `talent.search` |
| Mentor (educator) | Verifies skills evidence; educational feedback | `evidence.verify`, `note.create` |

The single source of truth for role → capability is `src/contracts/roles.ts`.

---

## 2. System overview

```
Browser (Next.js App Router, React 19)
 ├─ Public / Discover / Folio / House pages  (RSC + client islands)
 ├─ Atelier workspace (client): R3F viewport (src/three) + panels (src/features/workspace)
 └─ SSE stream per project  ← realtime events (presence, versions, notes, AI runs)
Next.js server (Node runtime, single process)
 ├─ Route handlers  src/app/api/**        (JSON, zod-validated, Origin-checked)
 ├─ Server modules  src/server/**         (db, auth, authz, services, queries, storage, realtime)
 ├─ AI layer        src/server/ai/**      (context builder, runs queue, Codex bridge, validators)
 └─ 3D processing   src/three/server/**   (glTF validation, inspection, optimisation)
Storage ($ATELIER_DATA_DIR, default ./storage, gitignored)
 ├─ db/atelier.sqlite      (better-sqlite3 + Drizzle, WAL)
 └─ blobs/sha256/ab/cd/<hash>   (content-addressed, immutable)
Codex CLI (local)  ← AI provider: `codex exec` with --output-schema, -i images, --json events
```

Stack: Next 16.5 · React 19.3 · TypeScript · Tailwind v4 (custom tokens only, default palette removed) ·
React Aria Components (behaviour/a11y) · react-resizable-panels · Motion + GSAP (landing only) ·
three r187 + @react-three/fiber 9 + drei 10 · glTF-Transform 4 + gltf-validator · better-sqlite3 + Drizzle 0.45 ·
zod 4 · next-intl 4 (uz, ru, en) · Vitest · Playwright.

---

## 3. Versioning architecture (the core differentiator)

Binary 3D assets are **not** versioned like source code. We separate three layers:

1. **Asset blobs** (GLB, textures, images) — content-addressed by SHA-256, immutable, deduplicated, stored once.
   An imported garment keeps its *original* blob (provenance) and an *optimised* blob (delivery).
2. **Design state** — a small canonical JSON document (`DesignState`, `src/contracts/design-state.ts`) that references
   blobs by hash and records everything a designer changes: per-part fabric, colour, roughness, sheen, pattern scale,
   visibility, accessories, presentation (environment, exposure, camera). This is what versions capture.
3. **Version** — an immutable record: `stateHash = sha256(canonical(state))`, and a chained
   `hash = sha256(canonical({ stateHash, parentHash, designId, alternativeId, authorId, credits, note, origin, provenance: { aiRunId, restoredFromVersionId, adoptedFromVersionId }, createdAt }))` — provenance links are tamper-evident too (D-platform-2).
   Any tampering breaks the chain (verifiable in the UI). Previews (front/back/three-quarter renders captured from the
   viewport at save time) are stored as blobs and attached to the version.

Rules:
- `version` rows are never updated or deleted (SQLite triggers `RAISE(ABORT)` on UPDATE/DELETE).
- Diffs are **deterministic**: `diffStates(a, b)` in `src/lib/design-state.ts` lists every change (part, field, from, to).
  AI may *narrate* a diff; it never computes it.
- **Alternatives**: every design has a `main` alternative (the Line). Creating an alternative forks from a version.
- **Adopt**: an art director adopts an alternative → a new version on `main` whose state equals the alternative head,
  `origin = 'adopt'`, `adoptedFromVersionId` set, credits carried over.
- **Restore**: creates a *new* version with the old state (`origin = 'restore'`, `restoredFromVersionId`). History is never rewritten.
- **AI proposal accepted**: creates a version with `origin = 'ai_proposal'`, `aiRunId`, author = the human who accepted,
  credits include `{ kind: 'ai', runId }` — AI is credited as a tool, never as an author.
- **Sign-off** reviews a specific version. Approval creates evidence for the version's credited contributors.

---

## 4. Proof of Skill — evidence model

`evidence` rows are created **only by verifiable events**, never by AI and never by plain activity:

| Event | Evidence for | Verifier |
|---|---|---|
| Sign-off approval of a version | each credited contributor (role-specific skills) | the art director / brand rep who approved |
| Brief submission shortlisted/selected | the submitting team members | brand representative |
| Mentor verification | the learner | mentor |
| Approved plan contribution | contributor | project owner/AD |

Skill score (per skill, shown as a band + "based on N verified items from M projects"):
`weight = verifierCredibility × outcome × scope × recency`, with **diminishing returns per project** (only the best 3 items of
one project count fully) and **zero weight for self-verification**. Counts of versions/comments never contribute.
Every number on a Folio links back to the evidence (version, reviewer, criteria scores, date).
Seeded demo evidence is flagged `isSeed` and labelled "Demo data" in the UI.

Skills taxonomy: `src/contracts/skills.ts` (stable ids, mapped to roles and to brief criteria).

---

## 5. Permissions & privacy

- Project visibility: `private` (members only, default) · `brief` (members + the brief's brand reviewers) · `public`.
- Every read and write goes through `src/server/authz.ts` (`can(viewer, capability, resource)`).
- Blobs are served only through `GET /api/blobs/:hash`, which checks that the viewer can see at least one resource
  referencing the blob. Library assets (fabrics, base garments) are public under `/public/library/**`.
- Portfolio publication requires the contributor's opt-in **and** (for brief projects) the brief's IP terms allow it.
- Mutating route handlers: authenticated session + `Origin` check + zod validation + capability check.
- Sessions: random 32-byte token in an httpOnly, SameSite=Lax cookie; only the SHA-256 of the token is stored.
  Passwords hashed with Node `crypto.scrypt` (N=2^15). Login rate-limited.
- Demo access: seeded personas can be entered in one click from the sign-in page, clearly labelled, enabled by
  `ATELIER_DEMO_LOGIN=1` (on by default in development).

---

## 6. AI layer (provider: local Codex CLI bridge)

The founder chose the **local Codex bridge**: the server runs the installed Codex CLI (ChatGPT login, model
`gpt-6.2-astra`). Binary: `$CODEX_BIN` (default
`/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex`).

- Each AI task is an **AI run** (`ai_run` row) executed by an in-process queue (concurrency 1–2):
  `codex exec -m gpt-6.2-astra -s read-only --skip-git-repo-check --ephemeral --output-schema <schema.json>
  -o <out.json> --json [-i view.png …] "<prompt>"`, in a per-run temp dir, with an isolated `CODEX_HOME`
  (minimal config: no MCP servers, no hooks, no plugins; auth file linked from `~/.codex/auth.json`).
- The JSONL event stream (`--json`) is mapped to real run steps (context built → views attached → model reasoning →
  output received → schema validated → references validated) and pushed over SSE. No fake progress.
- Outputs are validated twice: JSON Schema (Codex) + zod, then **reference validation** (part ids exist in the asset
  manifest, material ids exist in the library, evidence ids belong to the candidate). Invalid items are dropped and
  the drop is recorded and shown.
- Capabilities:
  - **Creative Director** — input: brief + brand identity + design state + diff vs parent + manifest parts + open notes +
    rendered views. Output: criteria scores, observations pinned to parts (become notes on accept), and **proposals**
    (`DesignStatePatch`) that the viewport previews before the human accepts → new attributed version.
    Always labelled "Visual review — not a manufacturing or fit validation."
  - **Project Architect** — brief text → roles, milestones, tasks with dependencies, deliverables, evaluation criteria,
    risks and questions back to the brand. Human edits and approves before anything is created.
  - **Talent Intelligence** — brief + candidates' evidence → ranked recommendations where **every claim cites
    evidence ids**; uncited claims are dropped. Humans shortlist/contact; AI never decides.
  - **Change narration** — narrate a deterministic diff into a design-note draft the author can edit.
- If Codex is unavailable, AI features show an explicit "AI unavailable" state with the reason. Never a fake answer.

---

## 7. Realtime collaboration (P1)

`GET /api/projects/:id/events` — Server-Sent Events from an in-memory bus (`globalThis` singleton; single Node process).
Event union in `src/contracts/realtime.ts`: presence (heartbeat every 15 s), version.created, note.created/resolved,
review.updated, ai.run.updated, design.updated. Clients reconcile by refetching the affected resource.
Yjs/CRDT co-editing of the same design state is deliberately **not** used: designs change through explicit versions;
presence + live notes + live version feed is the collaboration model that fits fashion review.

---

## 8. Internationalisation

- next-intl **without** locale routing. Locale from cookie `ATELIER_LOCALE`, else negotiated from `Accept-Language`
  among `uz`, `ru`, `en`; fallback `en`. Visible switcher (UZ · RU · EN).
- Messages: `messages/<locale>/<namespace>.json`, one namespace per owning session; `src/i18n/request.ts` loads every
  namespace file. **No hard-coded user-facing strings.** Every namespace must exist in all three locales.
- Uzbek Latin uses ʻ (U+02BB) in oʻ/gʻ and ʼ (U+02BC) for tutuq belgisi — fonts must contain both.
- User content (briefs, notes) stays in the author's language. AI answers in the viewer's locale.

---

## 9. Routes (App Router, `src/app`)

| Route | Experience | Owner |
|---|---|---|
| `/` | Public editorial landing + signature 3D sequence | ui-public (+ codex-landing for 3D) |
| `/discover` | Curated discovery: briefs, pieces, people, houses | ui-public |
| `/briefs/[briefId]` | Brief detail, join/team up, submissions | ui-public |
| `/houses/[slug]` | Brand (house) page | ui-public |
| `/u/[handle]` | Folio: portfolio + evidence + credits | ui-public |
| `/studio` | Signed-in home: my projects, sign-off queue, invitations | ui-public |
| `/studio/briefs/new` | Brand: write brief → AI Project Architect → publish | ui-public (+ ai components) |
| `/studio/talent` | Brand: talent discovery with AI recommendations | ui-public (+ ai components) |
| `/projects/[projectId]` | Project: brief, plan, pieces, credits, activity | ui-workspace |
| `/projects/[projectId]/atelier/[designId]` | **The workspace** (full-screen) | ui-workspace (+ codex-engine viewport) |
| `/projects/[projectId]/reviews/[reviewId]` | Sign-off review: compare, criteria, decide | ui-workspace |
| `/signin`, `/signup` | Auth + demo access | ui-public (actions by platform) |
| `/internal/render` | Headless render page for preview generation (dev/scripts only) | codex-engine |
| `/api/**` | JSON API (except `/api/ai/**`) | platform |
| `/api/ai/**` | AI runs | ai |

---

## 10. Repository layout and ownership (multi-session)

| Path | Owner session |
|---|---|
| `AGENTS.md`, `package.json`, lockfile, `next.config.ts`, `tsconfig.json`, `src/app/layout.tsx`, `src/app/providers.tsx`, `src/i18n/**`, `src/contracts/**`, `src/lib/**`, `docs/architecture.md`, `docs/brief/**`, `docs/sessions/**`, `scripts/lead-*.mjs` | **lead** (`fashionskillspacehackathon-b0`) |
| `src/styles/**` (token *names* in `tokens.css` are a lead contract; values are identity's), `src/icons/**`, `public/fonts/**`, `public/images/**`, `public/brand/**`, `src/app/icon*`/`favicon.ico`, `messages/*/common.json`, `docs/research/design-*.md`, `docs/research/typography-icons.md`, `docs/design-system.md` | **atelier-identity** |
| `src/ui/**`, `src/app/internal/design/**`, `messages/*/ui.json` | **atelier-components** |
| `docs/research/product-*.md`, `docs/product.md`, `src/seed/content/**`, `messages/*/{roles,skills}.json`, `docs/demo-script.md` | **atelier-product** |
| `src/server/**` (except `src/server/ai/**`), `src/client/**` (typed fetch + SSE hooks for UI), `src/contracts/api.ts` (client-importable zod input schemas shared by forms and route handlers), `src/app/api/**` (except `api/ai`), `scripts/db-*.ts`, `drizzle/**`, `drizzle.config.ts`, `messages/*/errors.json` | **atelier-platform** |
| `src/server/ai/**`, `src/app/api/ai/**`, `src/features/ai/**`, `src/app/internal/ai/**` (dev-only specimen), `messages/*/ai.json`, `docs/research/ai-*.md` | **atelier-ai** |
| `src/three/server/**`, `public/library/**`, `src/app/internal/library/**`, `scripts/3d-build-catalog.ts`, `assets-lab/**` (gitignored), `docs/research/3d-assets.md` | **codex-assets** |
| `src/three/**` (except `server/`), `public/decoders/**`, `src/app/internal/{render,3d-lab}/**`, `scripts/3d-render-previews.ts`, `docs/research/3d-engine.md` | **codex-engine** |
| `src/features/workspace/**`, `src/features/review/**`, `src/features/project/**`, `src/app/projects/**`, `messages/*/{workspace,project,review}.json` | **atelier-uiws** |
| `src/features/{landing,discover,folio,house,studio,auth,shell}/**`, `src/app/page.tsx`, `src/app/{signin,signup,discover,briefs,houses,u,studio}/**`, `src/app/not-found.tsx`, `src/app/error.tsx`, `messages/*/{landing,discover,folio,house,studio,auth,shell}.json` | **atelier-uipub** |
| `e2e/**`, `playwright.config.ts`, `docs/qa/**` | **atelier-qa** |
| `docs/decisions.md` (append-only), `docs/reference-map.md` (append rows) | shared |

Never edit another session's files. Ask the owner (SendMessage) or the lead.
