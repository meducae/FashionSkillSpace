# QA test plan — ATELIER 3D MVP

Owner: atelier-qa. What is tested, where, how to run it, and what each check proves. Release gate:
`docs/qa/release-checklist.md`. Tracked issues: `docs/qa/findings.md`.

## Environments

| Target | URL | Data | Used for |
|---|---|---|---|
| QA server | `http://127.0.0.1:3009` (`NEXT_DIST_DIR=.next-qa`, `ATELIER_DATA_DIR=.data/qa`) | migrated + seeded by `e2e/support/global-setup.ts` before each run | full e2e, including specs that write data. Playwright starts it and stops it afterwards. |
| Shared dev server | `http://127.0.0.1:3006` (`.data/shared`) | shared with all sessions | quick read-only runs: `BASE_URL=http://127.0.0.1:3006 npx playwright test`. Specs that write data skip themselves. |
| Live demo | `http://127.0.0.1:3000` | lead's checkpoint | never touched by QA (`e2e/support/env.ts` refuses it) |

Browser: system Chrome (`channel: "chrome"`), real GPU for WebGL. Projects: `desktop` 1440×900 and `mobile`
390×844 (tests tagged `@mobile`).

## How to run

```bash
npx tsx scripts/qa-static.ts          # tsc · eslint · vitest · i18n · code scan · token contrast → docs/qa/static-report.md
npx tsx scripts/qa-i18n.ts            # i18n only (also checks t("key") calls in code)
npx tsx scripts/qa-scan.ts            # rule scan only
npx tsx scripts/qa-contrast.ts        # token contrast table + fix suggestions
npx playwright test                   # e2e on the QA server (starts/stops it)
npx playwright test e2e/a11y.spec.ts  # one suite
QA_FEATURES=all npx playwright test   # also run suites for features not yet marked as landed
```

**Parallel runs:** another session running the suite at the same time must use its own server and output dir:
`QA_PORT=3019 QA_OUTPUT_DIR=test-results-<session> npx playwright test` (otherwise runs share :3009 and wipe each other's `test-results`).

**Live behaviour needs a production build.** Under `next dev`, hot reload (any session editing any file) re-renders
server components, so a "live update" test can pass without the product doing anything (QA-027). Tests of realtime
behaviour count only on `next build` + `next start` (release checklist A9):
`QA_SERVER=prod [QA_SEED=product-fixture] npx playwright test …` builds into `.next-qa-prod` and serves it with
`next start` (the AI test double is allowed there only via `ATELIER_E2E=1`).

**Feature gating** (`e2e/support/features.ts`): a suite for a feature that has not landed is skipped, and the skip
names the feature. QA flips the flag when the feature lands. From then on, a missing route **fails**, so a
regression can't hide as a skip.

**AI in e2e.** The QA server runs AI tasks through atelier-ai's test double (`CODEX_BIN=…/fake-codex.mjs`,
`ATELIER_AI_TEST_DOUBLE=1`). It reads the real context from the prompt and returns schema-valid answers that cite real
ids, is recorded with model `test-double`, and the panel shows a "Test double — not a real AI answer" banner.
`QA_AI=real` uses the real Codex bridge; `QA_AI=missing` checks the explicit "AI unavailable" state;
`FAKE_CODEX_SCENARIO=usage_limit|auth|hang|not_json|crash` checks each failure state.

Every e2e page is watched for uncaught exceptions, hydration errors, `console.error` and same-origin 5xx responses
(`e2e/support/test.ts`). Each one fails the test unless the test allows it explicitly.

## Static checks (every 30–45 min and on request)

| Check | Proves | Script |
|---|---|---|
| TypeScript strict | the tree compiles (own build-info file, no race on `tsconfig.tsbuildinfo`) | `qa-static.ts` |
| ESLint (`next/core-web-vitals` + TS) | hooks rules, a11y lint, unused code. Build output is excluded until QA-001 is fixed | `qa-static.ts` |
| Vitest | unit tests of every session (hash chain, authz matrix, AI validators…) | `qa-static.ts` |
| i18n completeness | uz/ru/en namespaces and key sets are identical; no empty strings; ICU syntax is valid; arguments and tags match English; Uzbek oʻ/gʻ use ʻ U+02BB and tutuq belgisi uses ʼ U+02BC; Russian plurals have few/many; no mixed-script words; every static `t("key")` in code exists | `qa-i18n.ts` |
| Rule scan | no hard-coded UI text, raw colours, removed Tailwind palette/radius/shadow classes, emoji, glassmorphism, purple AI styling, foreign icon libraries or fonts, dead handlers, `href="#"`, permanently disabled controls, native dialogs, placeholder copy, `console.log`; security heuristics (`dangerouslySetInnerHTML`, eval, client code importing server modules or private env vars, mutation handlers without a visible Origin/zod/authz, SQL interpolation) | `qa-scan.ts` |
| Token contrast | every text token reaches 4.5:1 on bg/surface/surface-2 in both themes; non-text tokens reach 3:1 where they are the only indicator | `qa-contrast.ts` |

## End-to-end suites

| Suite | File | Status | What it proves |
|---|---|---|---|
| Foundation smoke | `e2e/smoke.spec.ts` | active | 200 + `lang` + title; security headers, no `X-Powered-By`; translated 404 with a real 404 status; no horizontal overflow on a phone |
| Locale | `e2e/i18n.spec.ts` | active (switcher gated on `shell`) | Accept-Language negotiation over HTTP (exact headers) and through the browser language; cookie beats header; an invalid cookie is ignored; the switcher changes the page in place, sets the cookie, persists, works from the keyboard |
| Accessibility | `e2e/a11y.spec.ts` | active for `/`, others gated | axe WCAG 2.2 A/AA with no serious or critical violations on every page, desktop and phone; Tab reaches controls and every stop shows a visible focus indicator; the skip link works |
| Privacy & permissions | `e2e/privacy.spec.ts` | active (13) | an outsider cannot read a private project through the page, the API, a blob, SSE, search, discover or folio, and gets the same 404 as for a missing id (no existence oracle); mutations without a session or with a foreign Origin are rejected |
| Version integrity | `e2e/versions.spec.ts` | active (6) | a saved version re-verifies (`integrity: "verified"`); saving from a stale parent gives 409 with the current head; restore and adopt create new versions and never rewrite history |
| Uploads | `e2e/uploads.spec.ts` | active (6) | a non-glTF file, an oversized file or a corrupt GLB is rejected with a translated error (uz/ru/en); a valid GLB is accepted |
| Workspace (incl. idle render) | `e2e/workspace.spec.ts` | active (7); idle-render test gated on `engine` | after load the viewport issues **zero WebGL draw calls** during 3 s of idle (no continuous rendering); interaction renders; the panels stay responsive during an AI run |
| Auth | `e2e/auth.spec.ts` | active (6) | wrong password; labelled demo personas → session → sign-out; taken handle on the field in en/ru/uz; client validation |
| AI | `e2e/ai.spec.ts` | active (test double); `QA_AI=missing` run for the unavailable state | real step keys, test-double banner, preview, accept → `ai_proposal` version with run provenance and the human as author |
| New project (step 2c) | `e2e/studio.spec.ts` | active (1) | Studio → New project → project page; owner; private by default; listed after refresh |
| New piece (step 4) | `e2e/new-piece.spec.ts` | active (2) | library garment → piece with V1 (import); invalid file → specific help, nothing created; no console/hydration errors |
| Brief submission (step 9b) | `e2e/submission.spec.ts` | active (3) | versions + statement → persisted; advisory brief check runs and never blocks; the house sees it with Shortlist/Select; outsiders don't |
| Links | `e2e/links.spec.ts` | active | every internal link on the public pages answers < 400 |
| Review integrity | `e2e/review.spec.ts` | active (4) | no self-review; a designer cannot sign off; an approval scores every criterion; a decided review is closed |
| Rehearsal story | `e2e/rehearsal.spec.ts` | active when product's story is seeded (default catalog profile or `QA_SEED=product-fixture`) (8) | product's demo-critical checks on the rehearsal seed: studio → main piece with the open collar note; colour change → sign-off → approval → evidence for the designer (colour direction…) and the model (fit assessment); Folio band Emerging → Proficient after refresh; redacted for another house's talent lead; self-review refused |
| Core demo flow | `e2e/demo-flow.spec.ts` | active (8) |  brand publishes a brief → AI plan → designer edits a garment in the atelier → saves a version → AI review → art director approves → evidence on the Folio → brand finds the designer |
| States and recovery | `e2e/states.spec.ts` | active (4) | failing draft save → "Draft not saved" → Retry recovers; offline edit → offline notice → syncs on reconnect; recent history browses offline; empty project shows its first action |
| Reduced motion | `e2e/motion.spec.ts` | active (5) | with `prefers-reduced-motion`: no running animations, no change once loaded or after a scroll on landing/Discover/Folio/Studio; the landing's 3D garment stays still (B17) |
| Security headers and secrets | `e2e/security.spec.ts` | active (5; bundle scan needs `QA_SERVER=prod`) | security headers + CSP directives on pages and API, no X-Powered-By; session cookie HttpOnly/SameSite/Secure; personal API never publicly cached; no stack traces in errors; production JS free of secrets, server modules, env names and local paths; no source maps (B18) |
| Russian and Uzbek on phones | `e2e/locale-layout.spec.ts` | active (4) | ru/uz × 360/390 over 14 public and signed-in pages: no sideways scroll, no English UI chrome left (B16, QA-042) |
| 3D colour calibration | `e2e/calibration.spec.ts` | dev only (4) | reference swatch ΔE00 per lighting preset within design-system §11 budgets |
| Update garment file | `e2e/garment-file.spec.ts` | active (3, serial) | unsaved-changes guard; non-glTF refused with nothing created; a new file becomes a verified chained version with the part-match summary; flagged notes re-pin on the garment (§16 C10) |
| Click-through audit | `e2e/clickthrough.spec.ts` | on demand: `QA_AUDIT=1` (12) | every visible control on 12 demo-path pages × personas produces an effect (navigation, request, dialog, focus move, DOM/ARIA change or WebGL draw); already-selected and destructive controls are listed, not clicked (B1) |
| Seed labels | `e2e/seed-labels.spec.ts` | active (6) | one "Demo" marker per seeded record on /briefs and /houses; exactly one in the header of brief, house and Folio pages, named "Demo data", opening its explanation; none on a project a person creates (B3) |
| Validation | `e2e/validation.spec.ts` | active (2) | 10 mutating endpoints × empty / unknown fields / wrong types / oversized / malformed JSON → 400 `invalid_input`, never 5xx; translated form errors (B5) |
| Keyboard-only walk | `e2e/keyboard-walk.spec.ts` | production build only, `QA_SERVER=prod` (1) | landing → sign-in → persona → studio → atelier → edit → save shortcut → saved version, with Tab/Enter/Space/arrows only; fails naming any control not reachable within a bounded number of Tabs (B6) |
| Failure, slow and empty states | `e2e/failures.spec.ts` | active (5) | create project / shortlist / submission fail (500) → message in words, input kept, retry works; weak-3G atelier shows progress then the garment; a new account's empty Studio points somewhere (B4) |

## Review of changes (each pass)

Read-only `git diff` / `git log` since the last lead commit, looking for:
- **correctness:** contract drift from `src/contracts/**`, broken invariants (versions immutable, deterministic diffs, credits).
- **security:** authz gaps; private data leaking through search, folio, blobs or SSE; missing Origin or zod checks; path traversal in blob/upload handling; unsafe HTML; secrets in client code or logs.
- **integrity:** anything that mutates versions, decisions or evidence; evidence from anything other than verifiable events.
- **honesty:** fabricated data, AI output or progress; seed data without the "Demo data" label.
- **brief quality:** default-library look, purple AI gradients, emoji icons, marketing copy inside the workspace.

Findings go to the owner by SendMessage (file:line, repro, expected vs actual, fix, severity) and into
`docs/qa/findings.md`. A summary goes to the lead after each pass.

### 3D engine checks (13 Dec)
The desktop and mobile Playwright projects launch Chrome with `--enable-gpu --ignore-gpu-blocklist --use-angle=metal` on
macOS. Headless Chrome otherwise falls back to software WebGL, which the engine refuses (QA-035). Engine tests in
`workspace.spec.ts` (gated on `LANDED_FLAGS.engine`, now on): the garment renders with the real engine (no stub, no viewport
error, renderer recorded), note pins sit on the cloth, and there are 0 WebGL draw calls in 3 s idle while interaction still renders.

### 3D colour calibration (13 Dec)
`e2e/calibration.spec.ts` (dev server; the 3D lab is dev-only and 404s in production) renders the reference swatch
#7A2E2A front-on in each lighting preset via `/internal/3d-lab?fixture=swatch&action=swatch&view=front&env=<preset>`. It
reads the lab's `ATELIER calibration` console line and enforces identity's §11 budgets: atelier and studio ΔE00 ≤ 5,
daylight and evening ≤ 10. Baseline 13 Dec on the Metal GPU: atelier 1.583, studio 3.933, daylight 3.45, evening 9.397.

### Demo story guard (13 Dec)
`npx tsx scripts/qa-story-check.ts [--target <dataDir>]` (default `.data/shared`; also a step of `scripts/qa-static.ts`,
`QA_STORY_TARGET` to repoint). It fingerprints the target against a reference freshly seeded from the current code and opens both
databases read-only. Exit 1 on drift, listing every non-seed row added since seeding with who and when, and every seeded
row missing. Run it before the preview render and before any live-demo update.

### Performance and assets (13 Dec)
- D2: `FAKE_CODEX_DELAY_MS=8000 npx playwright test e2e/workspace.spec.ts -g D2`. While an AI run is active, an orbit drag
  must render and keep frame p95 < 50 ms (the slow test double keeps the run open; skipped in normal runs).
- D3: `npx tsx scripts/qa-assets.ts` (read-only) checks every catalog model: file bytes = `manifest.bytes`, textures
  ≤ 2048 px, and the optimised file not larger than its source (`originalBytes`).

### UX v3 and FDS (13 Dec)
| Suite | File | Runs | What it proves |
|---|---|---|---|
| MVP journey | `e2e/journey.spec.ts` | QA server, desktop + @mobile | the 16 steps of the UX brief §17 through the interface; per step pass/fail, time, interactions, how (`scripts/qa-journey-report.ts` before/after). After: 16/16 desktop and phone |
| Garment builder | `e2e/create.spec.ts` | QA server | V1 = exactly the builder's state; nothing lost across sign-in; the hand-off URL; the AI colour story Preview/Keep/Undo; phone targets ≥ 44 px and the stage action on screen |
| Responsive audit | `e2e/responsive.spec.ts` | on demand `QA_AUDIT=1` | 15 routes × 14 viewports (320–1920, portrait + landscape): overflow, covered controls (where scrolling cannot help), 2.5.8 spacing, touch < 44 px, text < 12 px, clipped text, load; screenshots. Compare: `scripts/qa-ux-compare.ts` |
| Fashion Design System | `e2e/fds.spec.ts` | QA server, gated by `fdsApi` / `fdsCreate` / `fdsEdit` / `fdsMenu` / `fdsPerf` / `fdsAiProposal` | create from a spec (V1 = spec + base + look per region), incompatible specs refused with their issues, edit spec → new base (reused for the same spec) → V2 → restore V1, review + approval + folio on a created garment, the Create menu, AI proposal + reference image, performance |
| Fresh-account mode | `QA_FRESH=1` on `e2e/journey.spec.ts` and `e2e/fds.spec.ts` (`e2e/support/fresh.ts`) | any server; the live demo only with the founder's explicit approval (`QA_ALLOW_LIVE_DEMO=1`) | a new designer + art director sign up, their own private project, invite + accept; nothing read or written as a demo persona, no story data. Note: an approval creates evidence, and Discover lists everyone with evidence; there is no account deletion |

Shared helper `e2e/support/studio.ts`: the studio's basic edit (part → Colour) on desktop and in the phone's Edit sheet,
labels read from the messages. Type checks: `node scripts/tsc-status.mjs e2e scripts/qa-` (never a full `tsc`; machine
load rule, 13 Dec).
