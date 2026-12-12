# Decision log

Append-only. Format: `D-<session>-<n>` · decision · why · alternatives rejected. Lead decisions use `D-<n>`.

---

**D-001 · Multi-session build, one working tree, strict ownership** (lead)
The founder asked for parallel *sessions* (not sub-agents) and for all 3D work to be done by Codex (`gpt-6.2-astra`).
Claude background sessions (`claude --bg`) own design, product research, platform, AI and UI areas; Codex sessions own
everything under `src/three/**` and the 3D asset pipeline. Ownership map: architecture §10. Only the lead commits.
*Rejected:* git worktree per session (merge overhead, duplicated installs and dev servers for a tightly coupled MVP).

**D-002 · Stack: Next.js 16.5 + React 19.3 + TypeScript, three.js r187 + React Three Fiber 9 + drei 10**
One deployable with server components, route handlers and client islands keeps a small team fast and lets the
3D viewport live inside the same React tree as the panels. R3F + drei give glTF loading, KHR material extensions
(sheen, clearcoat, transmission, variants), environment lighting, `Html` overlays for pins and a large ecosystem.
*Rejected:* Babylon.js (excellent built-in inspector and gizmos, weaker React integration for a panel-heavy UI);
`<model-viewer>` (great for viewing, too closed for selection/annotation/material editing); Vite SPA + FastAPI
(two runtimes and an extra API layer for no MVP benefit); WebGPU-first (three's WebGPURenderer is not yet the safe
default for every judge's laptop — WebGL2 now, WebGPU later behind the same scene code).

**D-003 · Data: SQLite (better-sqlite3 + Drizzle) + content-addressed blob store on disk**
Zero-infrastructure, durable, transactional and fast; WAL allows concurrent readers. Blobs are immutable and keyed by
SHA-256, which is exactly what creative-asset versioning needs (dedup + integrity). Both sit behind small interfaces
so Postgres and S3-compatible storage can replace them without touching features.
*Rejected:* Supabase (needs credentials/network, not required for the MVP); Postgres in Docker (extra moving part).

**D-004 · `cacheComponents` / `partialPrefetching` OFF (create-next-app 16.5 enables them)**
Almost every ATELIER page is personalised (session, locale cookie, project permissions, live data). Under Cache
Components every such read needs a `<Suspense>` boundary or `use cache`, and hidden routes stay mounted through
React `<Activity>` — a risk for WebGL canvases (multiple live contexts). Revisit after the MVP (Next 17 makes it default).

**D-005 · i18n: next-intl without locale routing; uz · ru · en**
Founder chose three languages. Locale from cookie, else Accept-Language, else English. Clean URLs, no `[locale]`
segment to coordinate across sessions. Messages split per namespace file so sessions never edit the same JSON.

**D-006 · AI provider: local Codex CLI bridge (founder's choice)**
No API keys exist on the machine; the founder chose the local Codex bridge (`codex exec`, ChatGPT login, `gpt-6.2-astra`).
It gives structured output (`--output-schema`), image input (`-i`) and a real event stream (`--json`) that we map to
real run steps. Limits: local-only and ~10–40 s per run → runs are async jobs with live status, never blocking the
viewport. A provider interface keeps a hosted model (e.g. Claude) a drop-in replacement for deployment.

**D-007 · Versioning = blobs + canonical design state + hash-chained immutable versions**
Binary assets are content-addressed and never diffed. What people change is a small JSON design state; versions hash
it and chain to their parent (tamper-evident history), are immutable (DB triggers), carry per-role credits and
rendered previews. Diffs are deterministic (`diffStates`). Branch = Alternative, merge = Adopt (curation, not
line merging), restore = new version. AI proposals become versions only when a human accepts them.

**D-008 · Realtime via Server-Sent Events + in-memory bus; no CRDT co-editing**
Fashion review is turn-based around explicit versions; what teams need live is presence, notes, versions and AI run
status. SSE fits Next route handlers with no extra server. *Rejected:* Yjs/Liveblocks co-editing of the same state
(conflicts with explicit, attributable versions; extra infrastructure).

**D-009 · Styling: Tailwind v4 as a utility engine with its default theme removed; React Aria for behaviour**
The default palette, fonts, radii and shadows are deleted in `globals.css`, so the only way to style is through
ATELIER tokens — this structurally prevents the "default component library" look. React Aria Components provide
accessible behaviour (incl. ColorArea/ColorSlider/ColorField for material editing) with zero default styling.
*Rejected:* shadcn/ui (its visual defaults are exactly what the brief forbids); Radix Themes; MUI.

**D-010 · Auth: first-party sessions (scrypt + hashed session tokens) and labelled demo personas**
Small, auditable, no external provider. Demo personas (one click, clearly labelled, `ATELIER_DEMO_LOGIN=1`) let
reviewers experience every role of the end-to-end flow.

**D-011 · Proof of Skill = reviewer-verified, weighted evidence with diminishing returns per project**
Evidence only from verifiable events (sign-off approvals, brief selections, mentor verification). Weight =
verifier credibility × outcome × scope × recency; best 3 items per project count fully; self-verification = 0.
Activity counts never contribute. Every score links to its evidence.

**D-product-1 · Fashion-native vocabulary for uz/ru (atelier-product)**
Piece = изделие / buyum (Russian *модель* means both a garment design and a fashion model; the person stays
модель / model). Sign-off = утверждение / tasdiqlash (maps onto the CIS "art and technical council" approving a
reference sample, GOST 15.007-88). Adopt = принять в линию / liniyaga qabul qilish (line reviews "adopt/cancel" styles).
Fit note = замечание по посадке / kiyib koʻrish izohi. Mentor = наставник / ustoz (native *ustoz–shogird* pairing).
Evidence = подтверждение / dalil; credits = авторство / mualliflik; Folio = портфолио / portfolio in ru/uz.
Full table: `docs/research/product-workflows.md` §4. *Rejected:* literal GitHub terms (commit, branch, merge, PR) in any
locale; *модель* for a piece.

**D-product-2 · Label namespaces `roles` and `skills` (atelier-product)**
`roles.json`: `roles.<role>.{name, short ≤14, responsibility, contribution}` + `capabilities.<cap>` nested by the dots in
the capability id (next-intl treats dots as nesting). `skills.json`: `skills.<id>.{name, description, evidence}`,
`skills.bands.<band>.{name, meaning}`, `skills.method`. Coverage, locale parity and Uzbek ʻ/ʼ orthography are enforced
by `src/seed/content/labels.test.ts`. Shape agreed with atelier-uipub.

**D-012 · Scope-aware evidence and credible verifiers** (lead, accepting atelier-product CR-1…CR-3)
An approved version evidences, per credited contributor, only `ROLE_SKILLS[role] ∩ skillsFromChanges(changes they
authored in the reviewed span)` (`src/lib/evidence-skills.ts`, unit-tested); context skills (brief interpretation when
criteria were scored, collection coherence with ≥2 approved pieces, collaboration with ≥2 credited roles) only add to a
demonstrated skill, never stand alone. Verifier credibility tiers: a reviewer acting for the brief's house or a mentor of a
verified education partner weigh most; an art director on the same team weighs less; repeated approvals between the same
pair diminish; self-approval = 0. `review_given` ("critique") evidence is weighted very low unless an independent outcome
agrees (e.g. the house later selects the approved work). *Rejected:* granting all role skills per approval (rewards a
colour tweak with "silhouette design" — dishonest evidence).

**D-013 · Line board and parallel colourways** (lead, accepting CR-4/CR-5)
The project page gets a line board (all pieces' line heads side by side with a palette strip, adopt/cancel from there —
the line review). An approved colourway may stay a parallel lane; Adopt is only for replacing the line.

**D-qa-1 · E2E on the system Chrome against a QA server started per run; explicit feature gating** (atelier-qa)
Playwright (`channel: "chrome"`, real GPU for WebGL) starts `next dev` on :3009 with `.next-qa` and `.data/qa`, seeds it
through the platform's own `db:migrate`/`db:seed`, and stops it after the run, which keeps RAM free on a machine running
~10 sessions. Read-only specs can also run against the shared :3006 server. Specs that write data skip themselves
there, and the :3000 live demo is refused. Suites for unlanded features are skipped by an explicit flag list
(`e2e/support/features.ts`) that QA flips when a feature lands, so a later 404 fails instead of silently skipping.
Every page is watched for uncaught errors, hydration errors, `console.error` and same-origin 5xx.
*Rejected:* auto-skipping on 404 (masks regressions); Playwright's bundled Chromium (no system GPU path);
one long-lived QA server (RAM).

**D-qa-2 · Dev dependency `@axe-core/playwright` 4.14.1 (MPL-2.0, with `axe-core` MPL-2.0)** (atelier-qa)
Accessibility gate: no serious or critical WCAG 2.2 A/AA violations on any page, desktop and phone. Test-only, never
bundled or shipped, unmodified, so MPL-2.0's file-level copyleft has no effect on product code. Installed via
`scripts/dep-add.sh --dev`. *Rejected:* Lighthouse (slower, coarser, needs its own browser);
pa11y (one more runtime and browser).

**D-qa-3 · Deterministic static QA checks in `scripts/qa-*.ts`** (atelier-qa)
`qa-static.ts` runs tsc (own build-info file), ESLint, Vitest, `qa-i18n.ts` (uz/ru/en parity, ICU syntax, argument and
tag parity, Uzbek ʻ U+02BB / ʼ U+02BC, Russian plural forms, mixed-script homoglyphs, and every static `t("key")`
resolved against English), `qa-scan.ts` (TypeScript-AST rule scan: hard-coded UI text, raw colours, removed Tailwind
theme classes, emoji, icon and font sources, dead controls, native dialogs, security heuristics) and
`qa-contrast.ts` (WCAG ratios of every token on every surface in both themes, with nearest passing values). Findings
are routed to owners by the architecture §10 map (`scripts/qa-owners.ts`). The ICU parser is
`@formatjs/icu-messageformat-parser`, the parser inside `intl-messageformat`, which next-intl formats with (a transitive
dependency, imported directly by the QA script only).
*Rejected:* regex-only scans (false positives in comments and URLs; misses JSX structure).
