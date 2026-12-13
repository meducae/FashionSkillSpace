# MVP release checklist

Owner: atelier-qa. The lead calls the MVP done only when every **gate** item is checked, with evidence (command
output, spec name or screenshot path) in the right column. Items map to brief §13 (quality and functional
requirements) and §16 (final quality standard). Status: ☐ open · ☑ verified · ✗ failing (see findings).

## A. Automated gates (all must pass on the release candidate commit)

| # | Gate | How it is verified | Status | Evidence |
|---|---|---|---|---|
| A1 | TypeScript compiles | `npx tsc --noEmit` exits 0 | ☐ | |
| A2 | Lint is clean on source files | `npm run lint` has 0 errors (QA-001 fixed first) | ☐ | |
| A3 | Unit tests pass | `npm test` all green, including the hash chain, authz matrix, 409 concurrency and evidence scoring | ☐ | |
| A4 | i18n complete | `npx tsx scripts/qa-i18n.ts` has 0 errors (uz/ru/en key parity, Uzbek ʻ/ʼ, ICU, code keys) | ☐ | |
| A5 | Rule scan clean | `npx tsx scripts/qa-scan.ts` has 0 errors (hard-coded text, raw colours, dead controls, emoji, icon/font sources) | ☐ | |
| A6 | Contrast | `npx tsx scripts/qa-contrast.ts` shows no text token under 4.5:1 that is used for small text | ☐ | |
| A7 | E2E green | `npx playwright test` on the QA server: 0 failures; no landed feature left skipped | ☐ | |
| A8 | Accessibility | `e2e/a11y.spec.ts`: no serious or critical axe violations on every page, desktop and phone | ☐ | |
| A9 | Production build | `NEXT_DIST_DIR=.next-qa-build npx next build` succeeds; the demo runs on `next start` | ☑ | 13 Dec: `QA_SERVER=prod npx playwright test` builds (`.next-qa-prod`) and runs the whole suite on `next start`: **132 passed, 0 failed, 0 flaky, 5 skipped** (internal dev boards 404 in production by design, asserted in `smoke.spec.ts`; the AI-missing case runs only with `QA_AI=missing`). Build warnings (S3): dynamic fs tracing at `credits/page.tsx` and `ai/codex/runner.ts`. |

## B. Brief §13 — quality and functional requirements

| # | Requirement | Verification | Status | Evidence |
|---|---|---|---|---|
| B1 | Every visible primary interaction works; no buttons that do nothing | rule scan (dead handlers, `href="#"`, always-disabled) + manual click-through of every control on the demo path | ☐ | |
| B2 | No fabricated AI responses, contributions or achievements | AI panels show only stored `ai_run` output; with Codex unavailable they show "AI unavailable" (kill the binary path and check); evidence rows exist only for approvals, selections and mentor verification | ☐ | |
| B3 | Seed data clearly labelled | every seeded record shown with "Demo data" (`common.demoData`): Folio, Discover, House, brief, project | ☐ | |
| B4 | Loading, empty and error states | each data view tested with slow network, an empty account and a failing API (Playwright route interception) | ◐ | `e2e/states.spec.ts` (13 Dec): a failing draft save shows "Draft not saved" + Retry, which recovers; an empty project shows "No pieces yet" + New piece. Not yet covered: slow network, failing lists on Studio/Discover. |
| B5 | Validation | zod on every API input; forms show translated field errors | ☐ | |
| B6 | Keyboard navigation | every control reachable by Tab, visible focus; workspace shortcuts (V N P C, ⌘S, F, 1–6, [ ], Esc, ?) | ☐ | |
| B7 | Responsive | public pages at 390×844 and 1440×900 with no overflow; the workspace shows its narrow-screen read-only mode | ☐ | |
| B8 | Authentication and authorisation | sign up, sign in, sign out; demo personas labelled; rate limit on login; every API route rejects anonymous mutations | ☑ | `auth.spec.ts`, `privacy.spec.ts` (anonymous mutations 401, CSRF 403), `review.spec.ts` (capability-checked sign-off) |
| B9 | Asset upload validation | wrong type, oversized and corrupt GLB rejected with a translated reason; valid GLB accepted and inspected | ☑ | `uploads.spec.ts` (API): non-glTF, corrupt, oversized (early 413), wrong kind → translated codes; valid GLB inspected |
| B10 | Project permissions | the capability matrix is enforced server-side (unit test) and reflected in the UI (hidden or disabled with a reason) | ☐ | |
| B11 | Version integrity | hash chain verified on read; tampering makes it `broken`; versions immutable (DB triggers); 409 on a stale parent; restore and adopt create new versions | ☑ | `versions.spec.ts` + `e2e/fixtures/history-immutability-probe.ts` (UPDATE/DELETE/REPLACE blocked on a seeded DB) |
| B12 | Data persistence | edits survive reload (draft autosave); versions, notes and reviews survive a server restart | ☐ | |
| B13 | Error recovery | WebGL context loss, asset load failure, AI failure, offline save: each shows a recoverable state | ◐ | Offline save ☑ ("Offline — your draft will sync…", syncs on reconnect); offline history browsing ☑; AI unavailable ☑ (`ai.spec.ts`, `QA_AI=missing`). WebGL context loss and asset load failure are blocked: the atelier runs the dev stub (QA-036) and the engine fails in automated browsers (QA-035). |
| B14 | Private collections stay private | outsider sees 404 on page, API, blob, SSE, search, discover and folio for a private project | ☑ | `privacy.spec.ts`: page, API, blob, SSE, lists, Discover; identical to a ghost id (no oracle) |
| B15 | Creative ownership and attribution | every version shows its author and per-role credits; AI is credited as a tool, never as an author; the Folio links each claim to its evidence | ☑ | `workspace.spec.ts`, `ai.spec.ts` (AI as tool, human author), `demo-flow.spec.ts` B4–B5b, `rehearsal.spec.ts` (per-role evidence) |
| B16 | i18n | the full demo flow in uz, ru and en with no raw keys, no English fallbacks in primary flows, correct oʻ/gʻ | ◐ | `npm run qa:i18n` 0 errors; `i18n.spec.ts`; `auth.spec.ts` field errors in en/ru/uz. Full demo flow in ru/uz not yet run |
| B17 | Reduced motion | with `prefers-reduced-motion: reduce`, no scroll-linked or decorative animation; essential transitions are instant | ☐ | |
| B18 | Security headers and secrets | nosniff, frame options, referrer and permissions policy; no secrets in client bundles (`rg` over `.next-*/static`) | ☐ | |

## C. Brief §16 — final quality standard (judged with screenshots at 1440×900 and 1920×1080, plus phone)

| # | Question | How QA judges it | Status | Notes |
|---|---|---|---|---|
| C1 | Does it look like a real international fashion-technology startup? | landing, discover, folio and house reviewed against §06 "What we do not want" (no shadcn look, bento grids, random gradients, glassmorphism, purple AI, emoji icons, template typography) | ☐ | |
| C2 | Does the workspace feel like professional creative software? | dense layout, viewport-first, resizable panels, inspector, version timeline, shortcuts, clear states; no marketing copy inside | ☐ | |
| C3 | Is the 3D experience genuinely interactive? | orbit/zoom, part selection ↔ inspector, material change renders, pinned notes, compare split/toggle, GLB export | ☐ | |
| C4 | Does AI solve a real fashion problem? | creative review grounded in the brief and the actual design state, proposals previewed in 3D, accept → attributed version; plan from a brief; talent match with evidence citations | ☐ | |
| C5 | Can a user demonstrate professional experience? | the Folio shows approved versions, reviewer, criteria scores and skill bands "based on N verified items from M projects" | ☐ | |
| C6 | Can a brand understand the value immediately? | brief → submissions → talent discovery with explained evidence, reachable in under 3 clicks from the brand's studio | ☐ | |
| C7 | Are fonts, icons and visual assets intentionally selected? | fonts from `src/styles/fonts.ts` with Latin, Cyrillic, ʻ and ʼ; one icon system from `src/icons`; `/credits` lists every licence | ☐ | |
| C8 | Have we avoided generic AI-generated design? | side-by-side review of every page against §06/§17 | ☐ | |
| C9 | Is the primary workflow functional end to end? | `e2e/demo-flow.spec.ts` green, plus one manual run in each locale | ☑ | `demo-flow.spec.ts` 8/8 (dev seed) and `rehearsal.spec.ts` (product story) on studio v2 |
| C10 | Would professional fashion designers want to use it? | the demo script walk-through (`docs/demo-script.md`) timed; no dead ends | ☐ | |
| C11 | Can we demonstrate our differentiation convincingly? | version chain + visual diff + reviewer-verified evidence + AI grounded in the brief, all shown in the demo | ☐ | |

## D. Performance and stability

| # | Check | Target | Status | Evidence |
|---|---|---|---|---|
| D1 | Workspace idle rendering | 0 WebGL draw calls during 3 s idle after load (`e2e/workspace-perf.spec.ts`) | ☑ | 13 Dec, production build, real engine on the Metal GPU ("ANGLE Metal Renderer: Apple M3 Pro"): `workspace.spec.ts` "does not keep rendering when nothing changes": 0 draw calls in 3 s idle, and an orbit drag renders (the probe is live). |
| D2 | Viewport responsive during AI runs | interaction still renders while an AI run is active | ☐ | |
| D3 | Asset weight | each library GLB optimised (manifest `bytes`), textures ≤ 2048 px | ☐ | |
| D4 | No console errors on the demo path | the e2e page-error guard is clean on every demo step | ☐ | |
