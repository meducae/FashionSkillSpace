# Brief — `atelier-platform` (Full-stack architect · backend) — port 3003

Your job: the data, auth, permissions, versioning, collaboration and API backbone of ATELIER 3D, exactly as specified
in `docs/architecture.md` §3–§7 and the DTOs in `src/contracts/domain.ts`. Correctness, integrity and privacy first.

## You own
`src/server/**` (except `src/server/ai/**`), `src/client/**` (typed fetch wrappers + `useProjectEvents` SSE hook for
UI sessions), `src/app/api/**` (except `src/app/api/ai/**`), `scripts/db-*.ts`, `drizzle/**`, `drizzle.config.ts`,
`messages/*/errors.json` (API error codes → uz/ru/en messages).

## Milestone 1 — unblock the UI sessions fast (report as soon as usable)
- Drizzle schema (SQLite, better-sqlite3, WAL, foreign keys) for: users, sessions, brands, brand_members, briefs,
  projects, project_members (multi-role), milestones, tasks, assets, designs, alternatives, versions (+ previews),
  design_drafts (per user/design/alternative working state — private autosave), notes, reviews, review_decisions,
  evidence, portfolio_items, submissions, activity. Migrations in `drizzle/`; `npm run db:migrate`.
  **Immutability triggers** on versions and review_decisions (`RAISE(ABORT)` on UPDATE/DELETE).
  The AI session will add `ai_runs`/`ai_proposals` in `src/server/ai/schema.ts` — include it in `drizzle.config.ts`.
- Storage `src/server/storage/blobs.ts`: content-addressed (sha256), atomic writes, verify on read, under
  `$ATELIER_DATA_DIR/blobs` (default `./storage`), plus `src/server/env.ts` for config.
- Auth: scrypt passwords, hashed session tokens in httpOnly SameSite=Lax cookies, `getViewer()` (server-only),
  sign-up/in/out, login rate limit, **demo personas** sign-in endpoint behind `ATELIER_DEMO_LOGIN` (default on in dev).
- `src/server/authz.ts`: `can(viewer, capability, resource)` from `src/contracts/roles.ts`; project visibility;
  brief-reviewer access; blob access rule (architecture §5). Unit-test the permission matrix.
- Read queries returning contract DTOs (`src/server/queries/*`, `import "server-only"`): viewer, projects (list/detail
  with `viewerCapabilities`), designs, alternatives, versions (summary/detail with `changes` via `diffStates` and
  `integrity` re-verification), notes, reviews, briefs, brands, folio, evidence, activity.
- A minimal dev seed so UI sessions see real rows immediately; then message atelier-uiws, atelier-uipub, atelier-ai
  and the lead with the query/API list.

## Milestone 2 — the workflows
- Versions: `createVersion` in one transaction — validate `designStateSchema`, check referenced blobs exist and are
  accessible, **optimistic concurrency** (client sends `parentVersionId`; 409 + current head if the line moved),
  `stateHash` + chained `hash` (architecture §3 canonical fields), previews stored as blobs, credits, origin
  (`manual | ai_proposal | restore | adopt | import`), activity + realtime event. Restore and Adopt create new versions.
  Alternatives create/switch/archive. Drafts autosave (debounced client → `PUT`).
- Notes (anchored, replies, resolve, fit notes), sign-off reviews (request → decisions with criteria scores →
  status), **evidence creation on approval** for each credited contributor with role-specific skills
  (`ROLE_SKILLS`), skill scoring per decision D-011 (unit-tested: the "5 verified projects > 100 activities" property),
  portfolio publishing with IP rule, brief submissions (submit/shortlist/select → evidence), talent search (skills,
  roles, evidence filters; returns DTOs + evidence ids for AI grounding).
- Assets: `POST /api/projects/:id/assets` multipart upload → `processAsset` from `src/three/server/process-asset.ts`
  (built by codex-assets; until it exists code against its documented signature) → blobs + asset row; size limits;
  error codes mapped to `errors.json`. `GET /api/blobs/:hash` with authz, `Cache-Control: private, immutable`, ETag.
- Realtime: in-memory bus (`globalThis` singleton) + `GET /api/projects/:id/events` SSE (heartbeat, presence with
  15 s pings, all `ProjectEvent`s) + `useProjectEvents(projectId)` in `src/client`.
- Every mutation: session required, Origin check, zod input, capability check, consistent `ApiError`.

## Milestone 3 — full seed
`npm run db:seed` (idempotent reset of demo data, `isSeed=true`): import library garments/accessories via
`processAsset`, then content from `src/seed/content/**` (atelier-product — agree the shape directly with them),
building real version chains through the same `createVersion` service (no shortcuts that bypass hashing).
Version previews: use `scripts/3d-render-previews.ts` (codex-engine; runs outside sandboxes) when available —
coordinate with the lead to run it; until then versions have no previews and the UI must cope.

## Quality
Vitest for services (hash chain, immutability, authz matrix, concurrency 409, evidence scoring, blob store).
No N+1 query disasters on list pages. Never leak private projects through any endpoint (including search, folio,
blobs, SSE). Log decisions (`D-platform-<n>`).
