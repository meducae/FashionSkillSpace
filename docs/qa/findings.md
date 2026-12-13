# QA findings log

Owner: atelier-qa. Every finding has an id, a severity, an owner, a reproduction and a suggested fix.
Owners fix their own files; QA verifies the fix and marks it `verified`. The latest machine output is
`docs/qa/static-report.md` (regenerated each pass). This file tracks issues that need a decision or a fix.

**Severity**
- **S1 · blocker**: security or privacy leak, data loss or broken version integrity, fabricated data or AI output, or a broken core demo step.
- **S2 · major**: a feature or control that does not work, a serious/critical accessibility violation, a missing translation in a primary flow, or a quality gate that cannot be trusted.
- **S3 · minor**: inconsistency, polish, a moderate accessibility issue, or developer experience.

**Status**: `open` → `fixed` (owner says so) → `verified` (QA re-tested), or `wontfix` (with the reason).

## Summary

| Id | Sev | Owner | Status | Title |
|---|---|---|---|---|
| QA-001 | S2 | lead | verified | `npm run lint` lints build output: ~9k false findings hide real ones |
| QA-002 | S2 | atelier-identity | verified | Text tokens below WCAG AA: `ink-3` (both themes), `accent` and `accent-ink` (atelier), `warning` (editorial) |
| QA-003 | S3 | lead | verified | No npm scripts for the QA checks |
| QA-004 | S1 | atelier-platform | verified | `INSERT OR REPLACE` rewrites an "immutable" version: the append-only triggers do not fire |
| QA-005 | S3 | atelier-platform | verified | Per-IP rate limits trust a client-supplied `X-Forwarded-For` |
| QA-006 | S3 | atelier-platform | verified | Request bodies are fully buffered before the size limit applies (chunked uploads) |
| QA-007 | S3 | atelier-platform | verified | SSE (not yet built): authorisation must be re-checked while the stream is open |
| QA-008 | S2 | atelier-uipub, atelier-components | verified | Focus ring never renders: `outline-none` + `data-focus-visible:outline-2` (Tailwind v4) — 14 places |
| QA-009 | S2 | atelier-uipub | verified | Wordmark link fails WCAG 2.5.3 label-in-name (`aria-label="ATELIER 3D"` vs visible "Atelier" + hidden "3D") |
| QA-010 | S2 | atelier-components | verified | `<kbd aria-label>`: aria-label is prohibited on an element with no role (shortcut names not announced reliably) |
| QA-011 | S3 | atelier-components | verified | Danger button hover/pressed text 3.97:1; disabled specimens on /internal/design not marked disabled |
| QA-012 | S2 | atelier-ai | verified | Talent-match runs are shared with the whole house but built from the requester's personal evidence visibility |
| QA-013 | S2 | atelier-uipub (+ lead contract) | verified | Server field errors never reach the forms: UI expects zod `flatten()` shape, API sends an issue array |
| QA-014 | S2 | atelier-platform | verified | `npm run db:seed` fails on any already-seeded database ("evidence is immutable"): demo reset is broken |
| QA-015 | S2 | atelier-uipub | verified | Discover piece tile: `aria-label` excludes the tile's visible text (WCAG 2.5.3, axe serious) |
| QA-016 | S3 | atelier-uiws | verified | Project page answers 200 (not 404) for invisible or nonexistent projects: `loading.tsx` streams before `notFound()` |
| QA-017 | S2 | atelier-uipub | verified | Landing "how it works" steps: inactive steps dimmed to ~1.5:1 (18 nodes), unreadable unless scrolled to |
| QA-018 | S2 | atelier-uipub | verified | Footer "Credits & licences" links to /credits, which is a 404 on every page |
| QA-019 | S2 | atelier-uiws | verified | Alternative switcher: accessible name "Switch alternative" omits the visible "The Line" (WCAG 2.5.3) |
| QA-020 | S2 | atelier-uipub | fixed | Account menu button: name "Account menu" omits its visible monogram initials (every signed-in page, WCAG 2.5.3) |
| QA-021 | S2 | atelier-uiws | fixed | Project line board: piece link named "Open {title} in the atelier" excludes its visible text (WCAG 2.5.3) |
| QA-022 | S3 | atelier-uipub | verified | Missing briefs, houses and Folio handles answer 200 (soft 404): route-level loading.tsx streams before notFound() |
| QA-023 | S2 | atelier-uiws | verified | Studio v2: Background colour button named "Background" without its visible value (WCAG 2.5.3) |
| QA-024 | S2 | atelier-uipub (+ identity) | verified | Footer v2 regression: light footer keeps `text-ink-inverse/55` → 4.18:1 on every public page |
| QA-025 | S2 | atelier-components (+ identity) | verified | v2 inactive Tabs text #58606a at 4.45:1 (studio panels use these tabs) |
| QA-026 | S2 | atelier-ai | verified | AI composer v2: option captions at 50 % opacity (contrast) and 22 px-tall buttons (WCAG 2.2 target size) |
| QA-027 | S2 | atelier-uipub (+ platform) | verified | Studio "Needs your attention" never updates live: a new sign-off request appears only after a reload (demo scene 2) |
| QA-028 | S2 | atelier-uiws (+ lead: i18n `now`) | verified | Hydration mismatch on the project page: relative times computed with `new Date()` during render |
| QA-029 | S3 | atelier-uiws (+ codex-assets) | verified | New piece dialog renders `<img src="">` for library garments without a thumbnail |
| QA-030 | S1 (release) | codex-engine (via lead) | verified | Production build fails type-check: `src/app/internal/3d-lab/fixture/route.ts:27` TS2345 |
| QA-031 | S3 | atelier-uipub | verified | `shadow-sm` produces no CSS in the v2 theme (briefs index, Discover filter bar) |
| QA-032 | S2 | atelier-ai | verified | Composer send button ("Review V{n}") shows no visible keyboard focus |
| QA-033 | S2 | codex-engine (via lead) | verified | 3D stage v2 `src/three/stage.tsx:29,67`: React hooks errors (mutating a local after render, reading refs during render) |
| QA-034 | S2 | atelier-uiws | verified | Version timeline card: name "V1 by …" while the visible text is "No preview yet" (WCAG 2.5.3) |
| QA-035 | S1 (demo) | codex-engine (via lead) | verified | Engine reports `webgl_unavailable` where WebGL2 works: no 3D in any automated browser; the landing band silently disappears |
| QA-036 | S1 (release) | atelier-uiws + lead | verified | The atelier's 3D viewport is the dev stub by default (flat colour rectangles, "Dev viewport stub · engine pending"); the engine loads only with `?engine` |
| QA-037 | S2 | atelier-uiws | verified | Review page header at 390: breadcrumb collapses to "C… / L… / L…" and "Open in the atelier →" wraps onto 4 lines under the site header |
| QA-038 | S3 | atelier-uipub | verified | Phone: Discover tabs and Briefs role filters are clipped at the edge ("H…", "Stylis…") with no cue that the row scrolls |
| QA-039 | S3 | atelier-components | verified | `src/ui/kbd.tsx:55` uses an arbitrary radius `rounded-[0.45em]`, the only raw radius in src (new scan rule ui/raw-radius) |
| QA-040 | S2 (was S1) | codex-engine + uiws | verified | The dress form is placed at its native size and position, so it cuts through the garment: on the landing band the cream form covers the shirt's front |
| QA-041 | S3 | lead (`next.config.ts`) | verified | No Content-Security-Policy header; a minimal policy costs nothing and hardens injection and framing |
| QA-042 | S2 | atelier-uipub | verified | Display headings overflow on phones in ru/uz: /studio/talent and /studio/briefs/new scroll sideways (ru +88 px at 360) |
| QA-043 | S3 | atelier-uiws | verified | The timeline card of the version on screen (the line's base) is marked only visually; to assistive tech it is an unpressed button that does nothing |
| QA-044 | S2 | atelier-uipub | verified | House page: the giant h1 covers the header's "Demo" marker, so clicking it does nothing (pointer users can't open the explanation) |
| QA-045 | S3 | codex-assets (via lead) | open | Two library accessories got larger in "optimisation": bag-tote 2.1 → 4.4 MB, shoe-leather 7.5 → 10.6 MB (half the library's weight) |
| QA-046 | S3 | atelier-uiws | verified | Every timeline version adds 2 Tab stops before the inspector: on long histories a keyboard user tabs through dozens or hundreds of cards to reach a control |

---

### QA-001 · S2 · lead · verified — `npm run lint` lints build output

- **Resolution (2026-12-13):** `eslint.config.mjs` is protected by the safety hook, so the lead scoped the script
  instead: `"lint": "eslint src scripts e2e"`. Verified: `npm run lint` now reports only source findings (6 errors,
  2 warnings, all real). `scripts/qa-static.ts` lints the same paths.


- **Where:** `eslint.config.mjs` (`globalIgnores` lists only `.next/**`, `out/**`, `build/**`, `next-env.d.ts`).
- **Repro:** `npm run lint` → 691 errors and 8,576 warnings (2026-12-13 00:40). 99% are in `.next-codex/dev/**`,
  `.next-qa/**` and `public/decoders/**` (vendored Draco/Basis decoders). With the build dirs ignored, the same run
  gives 2 errors and 2 warnings, all real.
- **Expected:** the lint gate reports only source files.
- **Fix:** add `".next*/**"` and `"public/decoders/**"` to `globalIgnores` (also harmless: `".data/**"`,
  `"storage/**"`, `"assets-lab/**"`, `".sessions/**"`, `"test-results/**"`, `"playwright-report/**"`).
  Until then `scripts/qa-static.ts` passes these as `--ignore-pattern` and reports the config gap as a finding.

### QA-002 · S2 · atelier-identity · verified — text tokens below WCAG AA contrast

- **Where:** `src/styles/tokens.css` (values are identity's; names are the lead's contract).
- **Repro:** `npx tsx scripts/qa-contrast.ts`. Axe confirms it in use: on `/` the 12px tagline
  (`font-mono text-ink-3 text-xs`) is a **serious** `color-contrast` violation (3.35:1).
- **Actual (needs 4.5:1 for body text):**
  - editorial `--a-ink-3` #86827b: 3.36 on bg, 3.63 on surface, 3.07 on surface-2
  - editorial `--a-warning` #9a6a00: 4.16 on bg, 3.80 on surface-2
  - atelier `--a-ink-3` #7c7a74: 4.36 / 4.06 / 3.67; atelier `--a-accent` #d0543f: 4.48 / 4.17 / 3.76;
    `--a-accent-ink` on `--a-accent` 4.48
- **Fix (nearest same-hue values that pass on bg, surface and surface-2):** editorial `ink-3` → `#6a6761`,
  editorial `warning` → `#8b5f00`, atelier `ink-3` → `#8c8a85`, atelier `accent` → `#d66956` (then re-check
  `accent-ink` on it). Alternatively, keep a token for large or disabled text only, document that in
  `docs/design-system.md`, and never use it for small text.
- **Also check in use (non-text, 3:1 when it is the only indicator):** `line-strong` is 1.4–2.3:1 in both themes,
  so it cannot be an input's only boundary. Atelier `presence-3` (#4338ca) is 2.0–2.4:1 and `presence-5`/`presence-2`
  fall below 3:1 on surface-2. A presence dot needs the person's name or an outline next to it.

### QA-003 · S3 · lead · verified — no npm scripts for the QA checks

- **Resolution:** `npm run qa`, `qa:i18n`, `qa:scan` and `qa:contrast` added; `npm run qa -- --quick` verified.


- **Where:** `package.json` (lead-owned).
- **Fix:** add `"qa": "tsx scripts/qa-static.ts"`, `"qa:i18n": "tsx scripts/qa-i18n.ts"`,
  `"qa:scan": "tsx scripts/qa-scan.ts"` and `"qa:contrast": "tsx scripts/qa-contrast.ts"`, so every session can run
  the same checks QA runs before reporting a milestone.

### QA-004 · S1 · atelier-platform · verified — `INSERT OR REPLACE` rewrites an "immutable" version

- **Where:** `drizzle/0001_append_only_triggers.sql` and `src/server/db/index.ts:51-54` (connection pragmas).
- **Repro:** `node e2e/fixtures/sqlite-replace-probe.mjs` builds the same `versions` table and triggers:
  `UPDATE` → blocked · `DELETE` → blocked · `ON CONFLICT DO UPDATE` → blocked ·
  **`INSERT OR REPLACE INTO versions VALUES ('v1', 'rewritten')` → allowed, row rewritten.**
  SQLite fires DELETE triggers for rows removed by REPLACE conflict resolution only when `recursive_triggers` is ON.
  It is OFF by default, and the connection does not enable it. The same applies to `review_decisions` and `evidence`.
- **Expected:** no statement can replace a version, decision or evidence row outside the seed's maintenance window.
- **Impact:** the hash chain still exposes a changed state on read. But a REPLACE that writes a self-consistent row
  (a buggy upsert path, a script, a future "repair" tool) silently rewrites history, and the triggers are meant to
  be the second line of defence.
- **Fix:** `client.pragma("recursive_triggers = ON")` next to `foreign_keys = ON`. With it on, the probe's REPLACE
  is refused ("append-only"). Add a case to `src/server/db/db.test.ts`: `INSERT OR REPLACE` on an existing version,
  decision and evidence id must throw.

### QA-005 · S3 · atelier-platform · verified — per-IP rate limits trust a client-supplied `X-Forwarded-For`

- **Where:** `src/server/auth/rate-limit.ts:56-59` `clientAddress()`.
- **Repro:** nothing in front of `next dev`/`next start` strips the header, so every sign-in attempt can send a new
  `X-Forwarded-For: 10.0.0.<n>` and gets a fresh per-IP bucket. The per-account limit still holds.
- **Fix:** read `X-Forwarded-For`/`X-Real-IP` only when `ATELIER_TRUST_PROXY=1`; otherwise use one shared key, so
  per-IP behaves as a global limit locally.

### QA-006 · S3 · atelier-platform · verified — request bodies are buffered before the size limit applies

- **Where:** `src/server/http.ts:107-111` `readJson()`. The upcoming multipart upload route is at risk too.
- **Repro:** a request without `Content-Length` (chunked) is read whole by `request.text()` before `maxBytes` is
  checked. `request.formData()` buffers multipart uploads the same way, and route handlers have no body limit.
- **Fix:** read `request.body` as a stream with a running byte count and abort past the limit (413). For uploads,
  also reject a declared `Content-Length` above `LIMITS.assetUploadBytes` before reading anything.

### QA-007 · S3 · atelier-platform · verified — SSE: re-check access while the stream is open (pre-emptive)

- **Where:** the future `GET /api/projects/:id/events` route plus `src/server/realtime/bus.ts`.
- **Risk:** if access is checked only at connect time, a member who is removed (or a project switched to private)
  keeps receiving events. Presence events carry names and handles, so membership of a private project leaks.
- **Fix:** on every heartbeat (15 s), re-run `canViewProject` for the connection's viewer and close the stream with an
  `event: revoked` when it fails. QA's privacy spec will cover it: remove a member → the stream closes within one
  heartbeat.

**Reviewed and sound (2026-12-13):** session tokens (32 random bytes, only the SHA-256 is stored, format checked,
expiry); scrypt with a timing-safe compare and a dummy hash for unknown accounts; httpOnly + SameSite=Lax cookie;
`requireProject` answers not_found for invisible projects (no existence oracle); `canReadBlob` (public / own /
visible project refs); the blob store derives paths only from a validated sha256 (no traversal), verifies on read
and sniffs types (no SVG/HTML served); the Origin check (a browser cannot add `X-Forwarded-Host` cross-origin
without a preflight); the hash chain covers provenance (`aiRunId`, restore and adopt links).

### QA-008 · S2 · atelier-uipub + atelier-components · verified — focus ring never renders (Tailwind v4 `outline-none`)

- **Repro:** on `/signin`, Tab to **Sign in**: the button has `data-focus-visible` and `:focus-visible` matches,
  but the computed `outline-style` is `none` and nothing is drawn (`.sessions/shots/qa/signin-button-focus.png`).
  `e2e/a11y.spec.ts` ("every keyboard stop shows a visible focus indicator") fails on `/signin` and `/signup`.
- **Cause:** in Tailwind v4, `outline-none` sets `--tw-outline-style: none` and `outline-2` reuses
  `outline-style: var(--tw-outline-style)`, so `outline-none data-focus-visible:outline-2 data-focus-visible:outline-focus`
  never shows a ring. It also overrides the global `:focus-visible` outline in `globals.css`.
- **Where (`npx tsx scripts/qa-scan.ts`, check `ui/focus-ring`):**
  uipub: `src/features/auth/submit-button.tsx:21`, `auth/demo-access.tsx:102`, `auth/fields.tsx:92`,
  `discover/piece-tile.tsx:34,124`, `shell/account-menu.tsx:42`, `shell/header-bar.tsx:124,142`;
  components: `src/ui/color-picker.tsx:162`, `ui/grid-list.tsx:31,47`, `ui/toast.tsx:129,143`, `ui/tree.tsx:48`.
- **Fix:** add `data-focus-visible:outline-solid` (or `focus-visible:outline-solid`) next to
  `data-focus-visible:outline-2`. **Correction (from atelier-uipub, verified in `node_modules/tailwindcss/dist`):**
  in Tailwind 4.3.3 `outline-hidden` also sets `--tw-outline-style:none; outline-style:none` (only forced-colours mode
  gets a transparent outline), so swapping `outline-none` for `outline-hidden` does **not** fix it. Ideally one shared
  focus-ring class in `src/ui` that every primitive and page uses.
- **Status 2026-12-13:** uipub reports its 8 places fixed (`outline-solid` added; card links get a real ring);
  components replaced every `outline-none` and added shared helpers in `src/ui/focus.ts` (`focusRing`,
  `focusRingInset`, `groupFocusRing`, `nativeFocusRing`). **Verified:** the `ui/focus-ring` scan finds 0 instances, and
  the keyboard check passes on `/signin`, `/signup`, `/discover`, the 404 page and `/internal/design`.

### QA-009 · S2 · atelier-uipub · verified — wordmark fails WCAG 2.5.3 label-in-name

- **Where:** `src/features/shell/wordmark.tsx` (every page with the public shell).
- **Repro:** axe `label-content-name-mismatch` (serious) on `/signin`, `/signup`, `/discover` and the 404 page:
  `<a aria-label="ATELIER 3D">` contains the visible text "Atelier" + "3D" in `aria-hidden` spans, so the visible
  text is not part of the accessible name (voice-control users say "click Atelier 3D").
- **Fix:** drop `aria-label` and the `aria-hidden`s, and put a real space between the two spans
  (`Atelier{" "}<span>3D</span>`), so the name is computed from the visible text. Keep the visual layout with CSS.

### QA-010 · S2 · atelier-components · verified — `aria-label` on `<kbd>` is prohibited

- **Where:** `src/ui/kbd.tsx` (every shortcut hint: tooltips, menus, the `?` overlay).
- **Repro:** `QA_FEATURES=designKit BASE_URL=http://127.0.0.1:3006 npx playwright test e2e/a11y.spec.ts -g "design kit"`
  → axe `aria-prohibited-attr` (serious) on `<kbd aria-label="Control Shift Z">`, `<kbd aria-label="Alt Up arrow">`
  and one more. `kbd` has no ARIA role, so `aria-label` is not allowed on it, and screen readers may skip the name.
- **Fix:** render the glyphs with `aria-hidden="true"` and add a visually hidden text node with the spoken name
  (`<span className="sr-only">Control Shift Z</span>`) inside the `kbd`. Do not use `aria-label`.

**Verified 2026-12-13:** QA-009 — axe no longer reports `label-content-name-mismatch` on any shell page.
QA-010 — axe no longer reports `aria-prohibited-attr` on `/internal/design`.

**QA-002 verified 2026-12-13:** identity's token pass (editorial `ink-3` #64615b, `warning` #835800, `accent` #8e2c1a;
atelier `ink-3` #94938f, `accent` #e07a5f) clears every text pair in both themes (`npx tsx scripts/qa-contrast.ts`:
0 findings). axe finds no colour-contrast violation on `/`, `/signin`, `/signup`, `/discover` or the 404 page.

### QA-011 · S3 · atelier-components · verified — danger hover/pressed contrast; unmarked disabled specimens

- **Repro:** `npx playwright test e2e/a11y.spec.ts -g "design kit"` (shared server: `BASE_URL=http://127.0.0.1:3006`).
- **Real:** the danger button in its hovered + pressed state draws `#f3f1ec` on `#c05369`, which is 3.97:1 at 13px
  (needs 4.5:1). Keep the hover/pressed background at least as dark as `--a-danger`, or darken the mix.
- **Page hygiene:** the disabled-state specimens are `<span data-disabled="true">` (2.0–2.5:1). Real disabled controls
  are exempt from 1.4.3, but axe can't tell these spans are disabled, so the page can't be gated. Add
  `aria-disabled="true"` to the specimens (or render real disabled `Button`s).

**QA-011 verified 2026-12-13:** danger hover/pressed now mixes toward ink; disabled specimens are real
`<Button isDisabled>`. `/internal/design` passes axe (`e2e/a11y.spec.ts`, design kit). The axe helper now drops
colour-contrast nodes of inactive components (inside `[disabled]`/`[aria-disabled]`/`[data-disabled]`, or labels of
a disabled control), matching the WCAG 1.4.3 exemption; nothing else is filtered.

### QA-012 · S2 · atelier-ai · verified — talent match can leak private-project evidence to housemates

- **Where:** `src/server/ai/tasks/talent-match.ts:33-45` (`visibleEvidence` uses `env.subject`, the requester) and
  `src/server/ai/service.ts:173-178` (`canReadRun`: `talent_match` runs are readable by every member of the brief's house).
- **Scenario:** a brand rep who is also a member of a private project (as mentor, or as a collaborator invited
  across houses) runs Talent Intelligence. Evidence from that private project passes `canViewProject(requester)`, goes
  into the model context, and its ids, claims and summary text are stored in the run output. Every other member of
  the house can read that run (`GET /api/ai/runs/:id`, `?briefId=`) without being able to see the project.
  "Private collections must remain private" (brief §13).
- **Fix:** build the talent context with the house's view, not the person's: a subject with only `brandIds:
  [brief.brandId]` and no personal memberships (public projects + `brief` projects of this house). Add a service test:
  a run requested by a rep who is a member of a private project must not cite that project's evidence.

### QA-013 · S2 · atelier-uipub (+ lead: contract) · verified — server field errors never reach the auth forms

- **Where:** `src/features/auth/api.ts:16-28` `readFieldErrors()` expects `{ fieldErrors: { field: [msg] } }` or a
  `{ field: [msg] }` map. The platform's `src/server/http.ts` (`readJson` → `zodIssues`) sends `invalid_input`
  `details` as an **array** `[{ path, code, message }]`.
- **Effect:** `Object.entries(array)` yields keys "0", "1"… with object values, which are all filtered out, so
  `fieldErrors` is always `{}`. A server-side validation failure on `/signup` (handle format, password length, email)
  shows no message next to the field. Even if parsed, `message` is zod's English text, which is not translated.
- **Fix (uipub):** read the array and map each issue to a translated message by `path[0]` and `code` (`too_small`,
  `invalid_format`, …), e.g. `t("auth.fieldError." + code)`. **Contract (lead):** type `ApiError.details` for
  `invalid_input` in `src/contracts/domain.ts` as `{ path: string; code: string; message: string }[]`, so every UI reads
  the same shape.
- **Test:** `e2e/auth.spec.ts` (once `/api/auth/*` lands) posts a too-short password through the form and expects a
  translated message attached to the password field (`aria-describedby` / `aria-invalid`) in uz, ru and en.

**QA-012 verified 2026-12-13:** `houseVisibleEvidence()` (talent-match.ts:39-50) loads project facts with no subject and
checks visibility as `{ id: "house:<brandId>", brandIds: [brandId] }`: public projects, this house's brief projects, and
project-less evidence only. The regression test in `service.test.ts:424` (the rep is a mentor-member of the private
project) passes. `npx vitest run src/server/ai`: 82 passed.

**QA-004…007 verified 2026-12-13.**
- QA-004: `recursive_triggers = ON` in `openDatabase`, and migration `0004_append_only_insert_guard.sql` adds BEFORE INSERT
  guards, so it holds on any connection. `e2e/fixtures/history-immutability-probe.ts` against a freshly seeded
  throwaway database: UPDATE, DELETE and INSERT OR REPLACE are blocked on versions, review_decisions and evidence.
- QA-005: `clientAddress()` reads X-Forwarded-For / X-Real-IP only with `ATELIER_TRUST_PROXY=1`; otherwise the key is "direct".
- QA-006: `readBodyLimited()` streams with a byte count (413); JSON and multipart both go through it.
- QA-007: the SSE route re-checks the session and `canViewProject` every 15 s and closes the stream. It answers 404 when
  the project is invisible (e2e: `privacy.spec.ts`, "realtime stream").

### QA-014 · S2 · atelier-platform · verified — re-seeding fails: "evidence is immutable"

- **Repro:** seed any database twice: `ATELIER_DATA_DIR=<dir> npm run db:seed` succeeds on an empty database and fails
  the second time with `evidence is immutable` (reproduced on `.data/qa` and on a throwaway copy). The seed is
  documented as an idempotent reset; demo resets (`.data/shared`, the live demo) depend on it.
- **Cause:** `src/server/seed/importer.ts` wipes every table with `DELETE FROM "<t>"` in `sqlite_master` order, with
  maintenance enabled. `evidence` has `ON DELETE SET NULL` foreign keys to `reviews`, `briefs` and `submissions`
  (`drizzle/0000_init.sql`). Deleting a review first makes SQLite run the FK action as an **UPDATE** of evidence, and
  `evidence_no_update` has no maintenance exception, so the wipe aborts. Minimal probe: parent delete with a
  `SET NULL` child guarded by a BEFORE UPDATE trigger aborts with recursive_triggers OFF and ON alike, so this is
  not caused by the QA-004 fix.
- **Fix:** delete the append-only tables first (evidence → review_decisions → versions → everything else) in the
  wipe. Better still, make evidence's foreign keys `ON DELETE NO ACTION`: evidence must never be silently unlinked,
  and today any product path that deletes a review, brief or submission aborts anyway. Add a test that seeds twice.

**QA-014 verified 2026-12-13:** the wipe deletes append-only tables first, and migration 0005 makes evidence's FKs
NO ACTION (triggers re-created). Seeding a throwaway database twice succeeds, and the immutability probe still
blocks all 9 rewrite attempts after 0005. E2E runs now also use a fresh data dir per run (`QA_DATA_DIR`).

### QA-015 · S2 · atelier-uipub · verified — Discover piece tile fails label-in-name

- **Where:** `src/features/discover/piece-tile.tsx:32-33`, the `Button` with `aria-label={t("open", { title })}`
  ("Open {title} in 3D").
- **Repro:** on the QA server, with the seed so Discover shows pieces, run
  `npx playwright test e2e/a11y.spec.ts -g discover` → axe `label-content-name-mismatch` (serious). The button's visible
  text (the "No preview" fallback, the title, the "V6" badge) is not contained in its accessible name.
- **Fix:** keep the aria-label and mark the decorative visible text inside the button `aria-hidden="true"` (the title
  and credits are repeated in the figcaption), or drop the aria-label and add visually hidden "Open … in 3D" text
  after the visible title, so the name starts with what sighted voice-control users see.

**QA-013 verified 2026-12-13:** `e2e/auth.spec.ts`: a taken handle shows the translated `handleTaken` message as the
handle input's accessible description, with `aria-invalid="true"`, in en, ru and uz. No session is created.

**QA-015 not fixed yet (2026-12-13, correction of QA's earlier advice):** after the decorative text was set to
`aria-hidden`, axe still reports `label-content-name-mismatch`. WCAG 2.5.3 is about the *visible* label, which a
sighted voice-control user sees whether or not it is hidden from assistive technology. Fix: move the visible text
(fallback title, version and demo badges) out of the button, into an absolutely positioned sibling overlay with
`pointer-events-none`. The button then has no visible text and its aria-label stands. Or drop the aria-label so the
name is computed from the visible text plus sr-only "open in 3D".

### QA-016 · S3 · atelier-uiws · verified — project page answers 200 for invisible or nonexistent projects

- **Where:** `src/app/projects/[projectId]/loading.tsx` + `page.tsx:27` (`if (!data) notFound()`).
- **Repro:** `curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3006/projects/p-study` (anonymous, or signed in as
  the outsider) → **200** with `<meta name="robots" content="noindex">` and the not-found UI. A nonexistent id answers
  the same way, so there is no privacy leak (e2e: `privacy.spec.ts` compares both).
- **Why:** the route-level `loading.tsx` makes Next stream the shell before the page calls `notFound()`, so the
  status is already 200.
- **Fix:** resolve visibility before the loading boundary: call `notFound()` from `src/app/projects/[projectId]/layout.tsx`
  (or drop the route-level loading.tsx and use an inner `<Suspense>` for the slow parts). Then invisible and missing
  projects answer a real 404. The same applies to `/atelier/[designId]` and `/reviews/[reviewId]` if they have loading frames.

**QA-015 verified 2026-12-13:** the tile button contains only the preview image (or nothing). The visible fallback and
badges are a sibling overlay, and axe is clean on /discover (desktop and phone) with seed data.
**QA-016 verified 2026-12-13:** visibility resolves in layouts above every loading boundary. As the outsider,
`/projects/<private>` and `/projects/<nonexistent>` both answer 404 with identical content. Anonymous visitors get the
same sign-in redirect for both (`privacy.spec.ts`).

### QA-017 · S2 · atelier-uipub · verified — landing steps dimmed below readable contrast

- **Where:** the landing's scroll-linked "how it works" steps (`[data-step]`, numbers, titles, captions).
- **Repro:** `QA_FEATURES=landing npx playwright test e2e/a11y.spec.ts -g landing` → axe `color-contrast` (serious) on
  18 nodes: inactive steps render `#c8c5c0`/`#bbbab6` on `#f3f1ec` (1.5–1.7:1). With `prefers-reduced-motion: reduce`
  there are 0 violations, so only the animated state fails. At any scroll position most of the section is unreadable.
- **Fix:** emphasise the active step with weight, size, the accent rule or a marker, and keep inactive steps at a
  readable contrast (e.g. `ink-3`, 5.5:1), not opacity on `ink-2`.

### QA-018 · S2 · atelier-uipub · verified — dead link: /credits

- **Repro:** `npx playwright test e2e/links.spec.ts` → `/credits → 404 (linked from /)`. The footer's "Credits &
  licences" (`shell.footer.credits`, `src/features/shell/routes.ts:21`) appears on every public page.
- **Fix:** build `/credits` (uipub deliverable 9: every third-party asset, font, icon set and image with licence and
  attribution: `public/library/CREDITS.md`, `public/images/CREDITS.md`, identity docs), or hide the link until it
  exists. CC-BY imagery and OFL fonts need attribution somewhere public anyway.

### QA-019 · S2 · atelier-uiws · verified — alternative switcher fails label-in-name

- **Where:** the workspace top bar's alternative switcher (menu trigger, `aria-haspopup`): accessible name
  "Switch alternative", visible text "The Line" (or the alternative's name).
- **Repro:** `npx playwright test e2e/workspace.spec.ts -g accessibility` → axe `label-content-name-mismatch` (serious).
- **Fix:** put the visible text first in the name, e.g. `aria-label={`${laneName}, ${t("switchAlternative")}`}`
  ("The Line, switch alternative"), or drop the aria-label and add sr-only text after the visible name.

**Workspace e2e (2026-12-13, QA server):** the designer sees the piece, all manifest parts and every version. A real
UI edit (exposure via keyboard) → Save version dialog with a design note → a new version authored and credited to the
designer, `integrity: verified`, with the exposure change in the deterministic diff, shown in the timeline. An outsider
gets 404. The narrow-screen read-only mode works. The idle-render check waits for the real viewport (`engine` flag).

**QA-017, QA-018 verified 2026-12-13:** the landing steps keep ink/ink-2 at every scroll position (the "reached" state is
a filled marker), and axe is clean on `/` on desktop and phone. `/credits` answers 200 with font, icon, image and
dependency licences, and `e2e/links.spec.ts` finds no dead internal links. `/` and `/credits` are now gated.

**QA-019 verified 2026-12-13:** the switcher's name now starts with the visible lane name ("The Line — Switch alternative").
axe is clean on the workspace.

**AI e2e (2026-12-13, QA server, test double):** a review from the atelier's AI tab runs on real step keys
(dispatch → output, all in `AI_STEP_KEYS`), shows the "Test double — not a real AI answer" banner, and records model
`test-double`. Preview in 3D toggles, and Accept → confirm creates a new version with `origin: "ai_proposal"`,
`aiRunId` = the run, author = the accepting designer, parent = the reviewed head, `integrity: verified`, a non-empty
deterministic diff, and the "AI proposal accepted" marker in the timeline. `QA_AI=missing`: the panel shows "AI
unavailable" with the real reason and no answer at all.

### QA-020 · S2 · atelier-uipub · fixed — account menu fails label-in-name on every signed-in page

- **Where:** `src/features/shell/account-menu.tsx:40-44`: `<Button aria-label={t("label")}>` around `<Monogram>` (visible
  initials, e.g. "NR").
- **Repro:** `QA_FEATURES=studio npx playwright test e2e/a11y-app.spec.ts -g studio` → axe `label-content-name-mismatch`
  (serious) on /studio, /studio/briefs/new, /studio/talent, the project page and the review page.
- **Fix:** drop the aria-label and add sr-only text after the monogram (`<span className="sr-only">{viewer.name}, {t("label")}</span>`),
  so the name is "NR Nilufar Rashidova, Account menu": it starts with what is visible and says whose menu it is.
  `aria-hidden` on the initials does not satisfy axe's check (see QA-015).

### QA-021 · S2 · atelier-uiws · fixed — project line board link fails label-in-name

- **Where:** `src/features/project/components/LineBoard.tsx:106`: a link with `aria-label={t("line.open", { title })}`
  ("Open City dress in the atelier") that contains visible text.
- **Repro:** `QA_FEATURES=projectPage npx playwright test e2e/a11y-app.spec.ts -g "project page"`.
- **Fix:** the same as QA-015. Move the visible text out of the link into a sibling overlay, or drop the aria-label and
  add sr-only text after the visible title.

### QA-022 · S3 · atelier-uipub · verified — soft 404s on /briefs/[id], /houses/[slug], /u/[handle]

- **Repro:** `curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3006/u/nope-qa` → 200 (likewise `/briefs/b-nope-qa`,
  `/houses/nope-qa`). New smoke tests: `npx playwright test e2e/smoke.spec.ts -g "real 404"`.
- **Why:** the route-level `loading.tsx` added to these segments streams the shell before the page calls `notFound()`
  (the same mechanism as QA-016). No privacy leak: a draft brief and a missing one look the same.
- **Fix:** as uiws did for QA-016, resolve existence and visibility in the segment's `layout.tsx` (above the loading
  boundary) and call `notFound()` there, or replace the route-level loading.tsx with an inner `<Suspense>`.

**QA-022 verified 2026-12-13 (curl on :3006):** /u/nope-qa, /briefs/b-nope-qa and /houses/nope-qa → 404; real pages → 200.
**Open-redirect fix (uipub, from an independent review) verified:** signed in, `/signin?next=` with `/.//evil.com`,
`/a/..//evil.com`, `/%2e//evil.com`, `//evil.com` or `https://evil.com` → 307 to `/studio` (same origin), never off-site.

**Open at 02:00 (QA paused, usage limit):** the redesign audit `docs/qa/redesign-audit.md` is not written yet. Screens
and metrics are captured by `npx tsx scripts/qa-audit-capture.ts` into `.sessions/shots/audit-v1/` (+ `metrics.json`).
`e2e/demo-flow.spec.ts` part A and B1–B2 pass; B3 has been hardened (tab hydration retry) but not re-run; B4–B6 have
not run yet.

### QA-023 · S2 · atelier-uiws · verified — studio v2: the Background button lost its value from the name

- **Repro:** `npx playwright test e2e/workspace.spec.ts -g accessibility` → axe `label-content-name-mismatch` (serious) on
  the inspector's Background colour button: `aria-label="Background"`, visible text "#d8d5cf". The v1 name was
  "Background #d8d5cf".
- **Fix:** include the visible value in the name (`aria-label={`${t("background")} ${hex}`}`), or drop the aria-label
  and let the label + value form the name. Check the other swatch buttons (part colour, sheen colour) for the same pattern.

### QA-024 · S2 · atelier-uipub (+ identity) · verified — footer contrast regression on every public page

- **Repro:** `npx playwright test e2e/a11y.spec.ts` → 16+ failures, all axe `color-contrast` (serious) in the footer:
  `text-ink-inverse/55` renders `#737271` on `#f2efe9` (4.18:1) for "Built for the Fashion × IT × AI Hackathon…" and
  for the footer's UZ · RU · EN buttons.
- **Cause:** the footer background is now light (v2), but its text still uses the inverse ink at 55 % opacity, which was
  meant for the dark footer.
- **Fix:** use a text token for the light surface (`text-ink-2`, or `text-ink-3` ≥ 4.5:1), not `ink-inverse/…`. Per
  copy-v2 the hackathon line is removed anyway (audit X12).

**QA-023 verified 2026-12-13 06:40:** the Background and part Colour buttons are named label + visible value; axe is clean
on the studio v2 (`workspace.spec.ts`, 7/7).

**QA-024 verified 2026-12-13 07:00:** the footer sits on the page's obsidian surface with ink-2 links; the hackathon line,
slogan and notes are gone. axe is clean on every public page, desktop and phone, including landing v2. Review integrity:
`e2e/review.spec.ts` 4/4 (no self-review, a designer can't sign off, an approval scores every criterion, a decided review is closed).

### QA-025 · S2 · atelier-components (+ identity) · verified — inactive tab text below 4.5:1
- **Repro:** `npx playwright test e2e/a11y.spec.ts -g "design kit"` → axe `color-contrast` (serious): inactive Tabs
  ("Notes", "History") render `#58606a` at 4.45:1. The studio's panel tabs (Inspector / Notes / AI) use the same
  component. The danger button's pressed state on the design kit also fails again.
- **Fix:** an inactive-tab token at ≥ 4.5:1 on the panel surface (or `ink-2`), and re-check the danger pressed mix
  against the v2 palette.

### QA-026 · S2 · atelier-ai · verified — AI v2: low-contrast captions and small targets
- **Repro:** `npx playwright test e2e/a11y-app.spec.ts -g "AI specimen"` → axe `color-contrast` on material option
  captions (`opacity-50` on unselected options, e.g. "Stone georgette lining"), and `target-size` (serious, WCAG 2.2
  2.5.8) on observation buttons that are 22 px tall.
- **Fix:** show unselected options at full text contrast (mark the selection with a ring or tick, not by fading the
  others), and give the observation buttons ≥ 24 px height (padding) or enough spacing.

**QA-025, QA-026 verified 2026-12-13 07:40:** `/internal/design` and `/internal/ai` pass axe with no serious or critical
violations. The keyboard check passes on every app page (`a11y.spec.ts` + `a11y-app.spec.ts`, 45/45 with `studio.spec.ts`).
**Workflow step 2c verified:** `e2e/studio.spec.ts`: Studio → New project → Create → lands on the project page, owned by
the designer, private by default, listed in the studio after refresh.

### QA-027 · S2 · atelier-uipub (+ platform) · verified — the studio's attention list is not live
- **Expected (product, workflow step 7a, demo scene 2):** when Nilufar requests sign-off, Akmal's Studio "Needs your
  attention" lists it live, without a reload.
- **Actual:** no studio code subscribes to anything. There is no `useProjectEvents`, no polling, and `router.refresh()`
  runs only after the user's own actions (`src/features/studio/*`). The e2e step passed at 19 s only because `next dev` hot
  reload re-rendered the page while other sessions edited files. On `next start` the request never appears without a reload.
- **Fix options:** (a) a small client island on /studio that calls `router.refresh()` every ~10 s while the tab is
  visible (cheap and honest); (b) a viewer-scoped SSE channel from platform (`/api/me/events`: review.requested,
  note.created, invitation.created) with refresh-on-event. Either way, re-enable the test with `QA_STUDIO_LIVE=1`.

### QA-028 · S2 · atelier-uiws (+ lead) · verified — hydration mismatch from relative times
- **Repro:** `npx playwright test e2e/new-piece.spec.ts` → React "Hydration failed because the server rendered text didn't
  match the client": server `" · Nilufar Rashidova · 1 second ago"`, client `"2 seconds ago"`. The tree is re-rendered on
  the client (console error, a flash on slower machines).
- **Where:** `src/features/project/components/Sections.tsx:62,176,259-267`, where `format.relativeTime(x, new Date())` runs during render.
- **Fix:** one `now` for server and client. Use next-intl's `useNow()`, with `now` set once per request in
  `src/i18n/request.ts` (lead) so the provider passes the same instant to the client. Or render relative times inside
  `<time suppressHydrationWarning>` and refresh them after mount. Check the studio and review pages for the same pattern.

### QA-029 · S3 · atelier-uiws (+ codex-assets) · verified — empty image src in the New piece dialog
- **Repro:** the same spec → console "An empty string was passed to the src attribute" (the browser re-requests the page).
- **Where:** `src/features/project/components/CreatePieceDialog.tsx:153` `<img src={g.thumbnail}>`; the dev fixture garment
  has `thumbnail: ""`.
- **Fix:** render a neutral placeholder tile when `thumbnail` is empty (component), and give library entries real
  thumbnails (catalog).

**QA-027 verified 2026-12-13 08:20 (dev server + code review; production run blocked by QA-030):**
`src/features/studio/live-refresh.tsx` refreshes every 10 s while the tab is visible and at once on focus or visibility
(de-duplicated within 1.5 s). `rehearsal.spec.ts` 7a: a request appeared after **8.5 s** of passive polling and
**95 ms** after a focus event. A dev-server hot reload cannot produce a 95 ms response to a focus event. Re-run on
`QA_SERVER=prod` once QA-030 is fixed.
**QA-028, QA-029 verified 2026-12-13 08:20:** `e2e/new-piece.spec.ts` 2/2 with no console or hydration errors.
Correction (uiws): the mismatch came from `LineBoard.tsx` (a client component), not `Sections.tsx` (server components). The
fix is a shared `<RelativeTime>` (`<time suppressHydrationWarning>` + `useNow`) with "just now" under 45 s.

### QA-030 · S1 for release · codex-engine (via lead) · open — production build fails
- **Repro:** `QA_SERVER=prod npx playwright test …` (or `NEXT_DIST_DIR=.next-<you> npx next build`) → "Failed to type check":
  `src/app/internal/3d-lab/fixture/route.ts(27,154): TS2345 Argument of type 'Uint32Array<ArrayBufferLike> |
  Float32Array<ArrayBufferLike>' is not assignable to parameter of type 'TypedArray | null'`.
- **Impact:** no production build (release checklist A9), so the realtime checks can't be verified on `next start`.
- **Fix:** narrow the buffer type at the call (`new Float32Array(arr)` / `new Uint32Array(arr)` copies onto an
  `ArrayBuffer`, or `arr as Float32Array<ArrayBuffer>`). It's a dev-only internal route, so even excluding it from the
  build is acceptable.
- **Build warnings (S3):** `src/app/credits/page.tsx:21` and `src/server/ai/codex/runner.ts:282` use dynamic filesystem
  paths that make Turbopack trace the whole project into the server output. Scope the paths (`/*turbopackIgnore: true*/`
  or a static sub-folder).

**Baseline 13 Dec 08:50 (`npx playwright test`, dev seed, fresh QA server):** 117 passed, 10 skipped by design (rehearsal
without `QA_SEED`, AI-unavailable mode, real-engine idle check), 2 failed. Those were the QA-032 focus failure and
`submission.spec` assuming nothing was preselected (fixed in the spec: approved versions may be preselected). Static:
tsc 1 error (QA-030), eslint 4 (QA-033), vitest 348/348, i18n 0, scan 4 (QA-031), contrast 0.

### QA-033 · S2 · codex-engine (via lead) · open — React hooks errors in the 3D stage v2
- `npm run lint`: `src/three/stage.tsx:29` react-hooks/immutability ("Cannot modify local variables after render
  completes" / "This value cannot be modified") and `:67` react-hooks/refs ("Cannot access refs during render", twice).
- **Risk:** a stage that reads refs or mutates captured locals during render can show stale lighting or camera state after
  a re-render, which is exactly the kind of bug that makes "switch version" or "compare" show the wrong garment state.
- **Fix:** move the mutation into an effect or `useFrame`, and read refs in effects or handlers, not during render.

**QA-032 (13 Dec 09:05):** not reproducible by atelier-ai (the button already showed an outline ring plus the composer's
focus-within ring). The likely cause was QA's 60 ms settle racing React Aria's focus-visible commit under full-suite load.
The check now re-samples after 300 ms before failing. atelier-ai also added `nativeFocusRing` (CSS :focus-visible, no React
commit needed). Verify on the next full run.

### QA-034 · S2 · atelier-uiws · verified — timeline cards without a preview fail label-in-name
- **Repro (product seed, real library):** `npx playwright test e2e/workspace.spec.ts -g accessibility` → axe
  `label-content-name-mismatch` on a version card: `aria-label="V1 by Bekzod Hamidov, Nov 20, 2026, 11:00 AM"`, visible
  text "No preview yet". It only shows on versions without renders, which is every product-seed version until the engine
  captures previews.
- **Fix:** don't put the fallback text inside the button. Show the version's colour strip from its design state (identity's
  preferred fallback, honest and visual), or move "No preview yet" outside the button as a sibling overlay (as in QA-015).

**Full run on the default seed (13 Dec 09:40; product content on the real library, 16 people, 362 events):** 121 passed,
2 failed. The failures were QA-034 and the rehearsal's absolute "Emerging" precondition, now relative: evidence count +1,
band never lower.

### QA-035 · S1 for the demo (if it reproduces on the demo machine) · codex-engine (via lead) · open — engine can't create its renderer
- **Repro:** render service (`http://127.0.0.1:3099/shot?url=…/internal/3d-lab&wait=selector:canvas`) → console
  `ATELIER lab webgl_unavailable — WebGL2 renderer unavailable` (×5). In the same kind of browser,
  `document.createElement("canvas").getContext("webgl2")` returns a context.
- **Effect:** the landing's garment band mounts, fetches `v-ux-shirt-3`, receives the engine error and removes itself
  silently, so the landing has no 3D in any automated browser. The atelier viewport, the idle-render test and preview
  capture can't be verified by screenshot.
- **Likely cause:** renderer creation options stricter than plain WebGL2 (e.g. `failIfMajorPerformanceCaveat: true`
  rejects software or virtual GPUs).
- **Asks:** log the underlying reason in `ViewportError.detail`; allow a degraded tier rather than refusing; the lead to
  confirm 3D on the demo machine in a headed Chrome.

**QA-034 verified 2026-12-13 10:05:** version cards hold no text inside the button (colour strip, or a hanger tile with a hover title). axe is clean on the workspace with product's real-library seed.

### QA-036 · S1 for release · atelier-uiws (ViewportHost) + lead (engine sign-off) · open — the product workspace ships the dev stub
- **Where:** `src/features/workspace/viewport/ViewportHost.tsx:21-24`. The workspace renders `DevViewportStub` unless the URL
  has `?engine` ("TEMPORARY … Remove at the swap"). `src/features/shell/engine.ts` already declares `VIEWER_READY = true`,
  so the landing treats the engine as ready while the atelier does not.
- **Evidence:** every atelier capture (audit v1 and v2, `designer-atelier__1440.png`) shows the stub's flat part
  rectangles; the e2e page snapshot reads "Dev viewport stub · engine pending". Its own header says it is "never shipped
  as the product viewport".
- **Why S1:** the brief's core promise is designing garments together in 3D. A judge opening the atelier sees coloured
  rectangles and a dev label. This violates "no placeholder posing as the product".
- **Fix:** the lead confirms the engine (QA-035 must be resolved or shown not to affect the demo machine), then uiws
  makes `AtelierViewport` the default and removes the `?engine` switch. Until then the two flags must agree.

**QA-036 status (13 Dec):** uiws re-tested with `?engine` on the real-library seed. `AtelierViewport` also fails
(`webgl_unavailable` after its first render, with real WebGL2 present), and so does codex-engine's `/internal/3d-lab`. QA-036 is blocked
on QA-035 (codex-engine via lead). uiws will make the engine the unconditional default and delete the `?engine` switch and
the dev stub in one change once the lead confirms the engine.

### QA-037 · S2 · atelier-uiws · verified — review page header breaks at phone width
- **Repro:** `/projects/<id>/reviews/<reviewId>` at 390×844 (audit v3 `ad-review-open__390.png`). The breadcrumb items
  truncate to one letter each ("C… / L… / L…"), and the status pill, "Demo" and "Open in the atelier →" share the row, so the
  link wraps onto four lines and its first line ("Open") rises under the site header.
- **Fix:** below `sm`, stack the row: breadcrumb on its own line (show only the parent, "← Look 01 — Overshirt"), then
  status + Demo, then the link on one line; or move "Open in the atelier" into the page actions.

### QA-038 · S3 · atelier-uipub · verified — horizontally scrolling rows give no scroll cue on phones
- **Repro:** `/discover` and `/briefs` at 390 (audit v3). The tab group ("Everything · Briefs · Pieces · People · H…") and
  the role filter row ("Any · Designer · … · Stylis…") end mid-word at the viewport edge. They do scroll, but nothing says so.
- **Fix:** an edge fade (mask-image on the scroller) or let the last item be fully hidden past a visible gutter; or wrap
  the role filters onto two lines on phones.

**QA-037 verified 13 Dec:** at 390 the breadcrumb reads "Look 01 — Overshirt / Look 01 — Overshirt: sign-off". Status, Demo and
"Open in the atelier →" sit on one line (link height 16 px, top 89 px, below the 57 px site header). One `main` landmark
(uiws also removed a nested `<main>`). No horizontal overflow. Shot: `.sessions/shots/qa/review-390-head.png`.

### QA-039 · S3 · atelier-components · verified — arbitrary radius in Kbd
- `src/ui/kbd.tsx:55` `rounded-[0.45em]`. Identity's rule (design-system §5): radius values only from tokens. Use
  `rounded-xs` (2px) or `rounded-sm` (4px). New scan rule `ui/raw-radius` (classes, inline `borderRadius`, CSS outside
  `src/styles`; token fallbacks such as `var(--radius-control, 6px)` are allowed). Across `src` this is the only hit.

**Radius sources per public page (1440, :3006, computed styles; `.sessions/qa/radius-probe.mjs`):** every value is a token.
Landing 4 (button 14, pill, xs 2, control 12), Discover 5 (+ field 16), Briefs 3, brief detail 3, sign-in 5 (button, field,
pill, xs, control), sign-up 4, Folio 4. What pushes pages over identity's 4: the shell's "Join" link uses `--radius-button`
(14) while every other primary is a pill; `--radius-xs` (2) on the Demo marker and inline links; `--radius-control` (12) on
initials avatars.

**QA-038 verified 13 Dec:** at 390 the Discover tab row has a 24 px right-edge fade (`mask-image`) and `scroll-snap-type: x`.
The last tab dissolves at the edge, so the row reads as scrollable. The /briefs role filters wrap onto two lines with every choice
visible, with no horizontal scroller left. Page overflow is 0 on both. Shot: `.sessions/shots/qa/qa038-rows.png`.

**Radius re-measure after uipub's pass (13 Dec, 1440, :3006):** landing 3, Discover 3, Briefs 2, brief detail 3, sign-in 3,
sign-up 3, Folio 3. All tokens: pill (Join is a pill now, avatars are circles), field, control, and `xs` (2px), which
comes only from components' Demo marker and Link focus radius. Identity's ruling: `xs`/`sm` are legacy and banned on v2
surfaces, so the scan now warns on them. Current legacy uses: components 17 (incl. `ui/breadcrumbs.tsx` and the
internal design kit), uiws 23 (project page: CreatePieceDialog, LineBoard, MentorVerification, PaletteStrip, Sections),
ai 5 (cd-composer, cd-feedback). Arbitrary radii: 1 (QA-039, `ui/kbd.tsx`).

**Radius sweep closed (13 Dec):** `scripts/qa-scan.ts` now reads the radius token names from `src/styles/globals.css`
(17 tokens, including identity's new `--radius-mark: 6px` for elements under 28 px). `ui/raw-radius` reports 0 errors
and 0 warnings across `src`. QA-039 is verified: `kbd.tsx` uses `rounded-mark`. Visible radii per public page (1440, :3006):
landing 2, Discover 2, Briefs 1, brief detail 2, sign-in 2, sign-up 2, Folio 2, all from none/control/field/pill. Public
regression run after uipub's pass (a11y, smoke, i18n, links): 40/40 passed.

**Engine verification (13 Dec, after codex-engine's fixes, relayed by the lead):**
- QA-030 **verified**: `npx tsc --noEmit` reports 0 errors (production build gate still running, see below).
- QA-033 **verified**: `npx eslint src/three` is clean.
- QA-035 **verified**: on this Mac's GPU (headless Chrome, `ANGLE Metal Renderer: Apple M3 Pro`) `/internal/3d-lab` renders a
  shaded garment with no console errors, and the landing's "Change the cloth." band opens (canvas, no status, height > 200 px)
  with a clean console. Shots: `.sessions/shots/qa/engine-3dlab.png`, `engine-band.png`. Probe: `.sessions/qa/engine-probe.mjs`.
- QA-036 remains open until uiws makes `AtelierViewport` the default.

### QA-040 · S1 for the demo · codex-engine (via lead) · open — the dress form cuts through the garment
- **Repro:** landing, scroll to "Change the cloth." (`v-ux-shirt-3`, `shirt-classic`, `presentation.mannequin: true`) with a
  GPU. The cream dress form (seam lines, wooden knob) is drawn through the shirt: the whole front of the torso shows the form,
  and only the sleeves and a strip of plaid on one side are visible. Shot: `.sessions/shots/qa/engine-band-crop.png`.
- **Cause (by reading):** `src/three/look.ts:54-56` adds `catalog.mannequins[0]` at its native transform. Nothing fits the
  form to the garment's bounds or to a shared body, so any garment not authored on that exact form intersects it.
- **Effect:** the landing's signature 3D moment shows a broken garment. The atelier has the same "Dress form" toggle (on in
  the seed states), so it will show the same intersection once the engine is the default (QA-036).
- **Fix options:** fit the form inside the garment (scale it to the garment's inner bounds with a margin, align the neck
  points); or author library garments on the dress form's body and validate that in the assets pipeline. Immediate
  mitigation: the landing preview sets `presentation.mannequin = false` until the fit lands.

**QA-040 update (13 Dec):** platform reseeded shared with `presentation.mannequin: false` in all 131 seeded versions. On the
GPU the landing band now shows the overshirt alone, correctly shaded (slate-blue check, saffron buttons), with a clean
console. Shot: `.sessions/shots/qa/engine-band-crop2.png`. The demo path is clear, so this is downgraded to S2. It stays open: the
engine still places the form at its native transform (`src/three/look.ts:54-56`), so turning on the atelier's visible
"Dress form" toggle would reproduce the clipping. Either fit the form or hide the toggle until it fits ("every visible
control works").

**13 Dec, engine and build:** QA-030 (production `next build` succeeds; gate 1 ran 135 tests on it), QA-033, QA-035 and
QA-036 are **verified**. uiws made `AtelierViewport` the unconditional default, deleted the `?engine` switch and
`DevViewportStub`, and hid the "Dress form" switch (the viewport never draws the form, display-only). `LANDED_FLAGS.engine`
is now `true`. Playwright's desktop and mobile projects launch Chrome with the Metal GPU on macOS, because headless
Chrome falls back to software WebGL, which the engine refuses.

**Production gate 1 (QA_SERVER=prod, built before the engine swap):** 124 passed, 5 failed, 2 skipped. Four failures were
the internal dev boards returning 404 in production, which is correct, so the specs now skip them in production and
`smoke.spec.ts` asserts the 404. One was order-dependent: the rehearsal expected the model's fit note to be credited by its
own approval, but an earlier spec had already approved the same piece, and the note is credited once (D-014). The spec
now accepts an earlier credit by the art director. Gate 2 (with the real engine) is running.

**Production gate 2 (13 Dec, real engine, Metal GPU):** `QA_SERVER=prod npx playwright test` gave **132 passed, 0 failed, 0 flaky,
5 skipped**: the first fully green release gate. A targeted production run confirmed renderer "ANGLE Metal Renderer: Apple M3 Pro",
0 idle draw calls, and rehearsal step 7a on a production build: poll 9,520 ms (≤ 10 s cycle) and window focus 89 ms (QA-027
closed on production).

**Note pins on the cloth (13 Dec, after platform's reseed with fitted anchors):** on the GPU, the overshirt's head shows both
seeded pins on the garment. The collar note has 25/25 sampled pixels on cloth. The fit note has 18/25: it sits on the shoulder
silhouette from the default three-quarter camera. Console clean. Shot: `.sessions/shots/qa/atelier-pins.png`. This is now a
permanent engine test (`workspace.spec.ts` "note pins sit on the garment, not on the background": each visible pin needs at
least 13 of 25 cloth pixels with the pin hidden). It passes alongside the real-engine and idle-render tests (3/3).

**QA-040 verified 13 Dec:** the "Dress form" switch follows the engine's `hasFittedMannequin`. For the overshirt
(`shirt-classic`) the switch is offered; turning it on (keyboard Space) changes 0.0% of the garment's pixels, so the
form never shows through. The form is drawn: its stand shows below the hem, and the neck sits inside the collar. For a dress
(`d-js-sb-dress`, `dress-midi`, as its owner) no switch is offered. Shot: `.sessions/shots/qa/dress-form-on.png`. Both are
permanent engine tests in `workspace.spec.ts` (2/2).

**13 Dec status sweep:** QA-031 verified (scan: no `shadow-*` utilities left in uipub's paths). QA-032 verified (the AI
specimen focus check passed in the full dev run on the real-library seed; the sampling race was QA's, now hardened).
Every finding QA-001 to QA-040 is now verified or fixed. None is open.

### QA-041 · S3 · lead (`next.config.ts`) · open — no Content-Security-Policy
- **Evidence:** `e2e/security.spec.ts` on a production build. The other headers are present (nosniff, Referrer-Policy,
  X-Frame-Options SAMEORIGIN, Permissions-Policy, no X-Powered-By), but there is no `Content-Security-Policy`.
- **Fix (safe with Next's inline bootstrap scripts, no nonces needed):** add
  `{ key: "Content-Security-Policy", value: "base-uri 'self'; object-src 'none'; frame-ancestors 'self'; form-action 'self'" }`
  to the `headers()` block. A full `script-src` policy needs Next's nonce support and is out of scope for the demo.
- **Related note (not a defect):** session cookies are `Secure` in production (`src/server/auth/sessions.ts`), so
  `next start` must be reached on `localhost`/`127.0.0.1` or over https. Over a plain-http LAN address, browsers drop the
  cookie and sign-in silently fails.

### QA-042 · S2 · atelier-uipub · verified — long ru/uz words overflow display headings on phones
- **Repro (shared :3006, cookie `ATELIER_LOCALE`):**

  | Page | ru 360 | ru 390 | uz 360 | uz 390 |
  |---|---|---|---|---|
  | `/studio/talent` | +88 px | +58 px | +25 px | 0 |
  | `/studio/briefs/new` | +67 px | +37 px | +25 px | 0 |

  English is fine. The cause is the `h1.font-display.text-display-lg` heading: "Находите людей по подтверждённым работам."
  The single word "подтверждённым" at display size is wider than the 358 px column, and without hyphenation it can't break.
  Same class on `/credits`, no overflow there today.
- **Fix:** on display headings, `hyphens: auto` (the document `lang` is set per locale) plus `overflow-wrap: anywhere` as a
  last resort, or a smaller display step below `sm` for these two pages. Check the result with
  `.sessions/qa/overflow-sweep.mts` (ru/uz × 360/390 over the studio and public pages).
- The locale pass otherwise holds: no English UI words on any ru/uz page; the rest of the overflow sweep is 0 at 360 and 390.

**QA-041 verified 13 Dec:** production build sends `Content-Security-Policy: base-uri 'self'; object-src 'none';
frame-ancestors 'self'; form-action 'self'` (asserted in `security.spec.ts`). Forms, AI composer, 3D asset loading, demo
flow, new piece and submission all pass under it on the production build (37/37).

**QA-042 verified 13 Dec:** `e2e/locale-layout.spec.ts` (new, permanent) checks ru and uz at 360 and 390 over 14 public and
signed-in pages: no page scrolls sideways and no English UI chrome is left (4/4).

### QA-043 · S3 · atelier-uiws · verified — the current version card doesn't say it is current
- **Evidence:** click-through audit (`QA_AUDIT=1 e2e/clickthrough.spec.ts`, production build). On a fresh atelier load the
  line's base version card (`V3 by Nilufar Ergasheva…` on the overshirt) produces no effect when clicked. That's correct:
  `VersionTimeline.tsx:80` calls `backToWorking()` when nothing else is viewed. But the only "current" cue is the accent underline at
  `:120`, which is `aria-hidden`, and the card reports `aria-pressed="false"`.
- **Fix:** add `aria-current="true"` to the base card when nothing else is being viewed (or include "current" in its
  accessible name). The audit treats `aria-current` as already selected.

**B1 click-through audit (13 Dec, production build):** 12 demo-path pages × personas. 451 controls clicked, 42 already
selected and listed, none destructive. 11 of 12 pages have 0 dead controls; the atelier's one is QA-043 (an a11y cue, not
a dead control). Dedicated test: every older version card selects that version.

**Update garment file (§16 C10) verified 13 Dec:** `e2e/garment-file.spec.ts` 3/3 on the production build: the
unsaved-changes guard, a non-glTF file refused with nothing created, and a new file (midi dress over the shirt) as verified V6
`origin: import` with "1 part kept · 1 new · 4 removed — New: Trim · Removed: Collar, Buttons, Front panel, Button detail".
No notes needed re-pinning on that design, so the re-pin path is covered by uiws's manual check only.

### QA-044 · S2 · atelier-uipub · verified — the house header's Demo marker is covered by the h1
- **Repro:** `/houses/tola` at 1440, signed out. The header marker (`button[aria-label="Demo data"]`, box 110,121 35×18) sits under
  the display h1 "TOLA": `document.elementFromPoint` at the marker's centre returns the h1. A mouse click does nothing and no
  popover opens. Keyboard focus + Enter still works. The brief and Folio headers are fine.
- **Spec:** `e2e/seed-labels.spec.ts` "house page: exactly one Demo marker in the header, and it explains itself" (fails
  until fixed; the other 5 pass).
- **Fix:** give the metadata line its own stacking (`relative z-10`) or remove the overlap (h1 line-height or negative
  margin), so the marker is the hit target at its own position.

**B2/B3 data audit (13 Dec, fresh seed, read-only):** all 34 verified evidence items (approved_version 20, brief_selection 10,
mentor_verification 4) name a verifier other than the subject. 9 `review_given` items have no verifier because they record the
reviewer's own completed review (a system fact, not a claim). 0 seeded AI runs, proposals, AI notes or AI-origin versions, so no
fabricated AI output. Every seeded user, project, brief and brand has `is_seed`. UI: one "Demo" marker per record on /briefs and
/houses; one in the header of brief, Folio and house pages; the popover explains it; a project a person creates has none.

**QA-044 verified 13 Dec:** `e2e/seed-labels.spec.ts` 6/6. The house header's Demo marker is the hit target and opens its explanation.

### QA-045 · S3 · codex-assets (via lead) · open — optimised accessories are bigger than their sources
- **Evidence:** `npx tsx scripts/qa-assets.ts` (read-only, glTF-Transform over `public/library/catalog.json`):
  `bag-tote` 4,633,564 bytes vs `manifest.originalBytes` 2,198,008; `shoe-leather` 11,064,272 vs 7,833,592. Garments and the
  dress form shrank as expected. Textures are all webp ≤ 2048 px; manifests match the files.
- **Effect:** the shoe alone is 10.6 MB of the library's 23.2 MB. Adding it to a look on a weak connection adds tens of seconds
  (the weak-3G atelier load of the shirt took 22.7 s in `failures.spec.ts`).
- **Likely cause:** re-encoding already-compressed textures (e.g. JPEG/KTX2 → webp at a higher quality or size) or dropping
  mesh compression. **Fix:** keep the source's compression when it is smaller, or cap the accessory textures at 1024 px.

**QA-043 verified 13 Dec:** atelier click-through has 0 dead controls (56 controls; 51 clicked; 5 already selected, including the
current-version card via `aria-current`).

**QA-045 plan (lead, 13 Dec):** item E of Codex's catalog rebuild: accessory textures ≤ 1024 px, bag-tote ≤ 2.5 MB,
shoe-leather ≤ 4 MB, ids and part ids unchanged. `scripts/qa-assets.ts` now enforces exactly these budgets. Close D3 when it
passes after the rebuild, together with `e2e/calibration.spec.ts`.

### QA-046 · S3 · atelier-uiws · verified — the version timeline costs two Tab stops per version
- **Evidence:** `e2e/keyboard-walk.spec.ts` on the production build, `--repeat-each=5` (each repeat saves one version). Tab
  presses from the atelier's start to the Exposure slider: 31 → 33 → 35 → 37 → 39. Each version card and its
  "Actions for V…" button are separate Tab stops, and the timeline comes before the inspector in the tab order.
- **Effect:** with N versions, reaching any inspector control costs about 2N + 21 Tab presses. That's 31 for the overshirt's
  5 versions, and far more for histories like Jasur's (94 versions across his designs).
- **Fix (WAI-ARIA pattern):** make the filmstrip a single Tab stop with a roving tabindex (arrow keys move between cards; Enter
  opens; the actions menu on Shift+F10 / the context-menu key or a single focusable "actions" for the selected card). Or add
  a "Skip to inspector" link at the top of the workspace.

**Keyboard walk, production (13 Dec):** 5/5. Sign in 9 · persona 15 · Continue the piece 12 · Exposure 31–39 · Save 8–9.
After keyboard activation of "Continue the piece", the atelier is interactive in 0.9 s. Until then the route's loading skeleton
has nothing focusable, so Tab does nothing, which is expected. The walk runs on production only: `next dev` adds its dev-tools
overlay to the tab order (~60 stops in a shadow root).

**QA-046 verified 13 Dec (production build):** the filmstrip is one Tab stop (6 → 7 → 8 cards, always exactly 1 with
tabindex 0), Home/arrows move between cards, and Tab presses to Exposure stay flat at 22 as versions are added (3 repeats).
New permanent test `workspace.spec.ts` "the version filmstrip is one Tab stop, navigated with arrows". The keyboard walk now
fails if Exposure needs more than 40 Tabs.
