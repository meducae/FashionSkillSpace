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

**D-components-1 · Component system = React Aria Components + ATELIER tokens, density by surface**
`src/ui/**` wraps RAC 1.23 (behaviour, ARIA, i18n-aware number/colour handling) and styles it only with ATELIER
tokens plus a thin component layer, `src/ui/ui.css`. That layer adds no new colours: density variables, surface-dependent
component colours re-declared at every `[data-surface]` boundary, and overlay keyframes. One code path serves two
densities: editorial (default) and compact workspace (`[data-surface="atelier"]`, or an explicit `data-density`).
`<Surface>` provides a React context, so overlays portaled to `<body>` (menus, selects, dialogs, tooltips) render on
the surface they were opened from. *Rejected:* per-component `density` props (noisy and easy to forget);
a PortalProvider into the workspace subtree (react-aria's `UNSAFE_` API, and it breaks z-order over the canvas);
tailwind-merge (extra dependency; `className` is documented as layout-only).

**D-components-2 · NumberField label scrubbing with pure, tested maths**
Dragging a field label changes the value (1 step/2 px, Shift ×10, Alt ×0.1, Esc restores, 3 px threshold so a click
still focuses the input). Values snap to the step grid anchored at `minValue` and are rounded to the step's precision,
so they always match what RAC NumberField displays and commits (`scrub.ts`, unit-tested). `onScrubStart/End` let the
workspace fold a live drag into one undo step. *Rejected:* Pointer Lock (Chrome shows a "Press Esc" banner and
cursor-hiding surprises); sub-step "fine" values (RAC re-snaps controlled values, so the display and state would disagree).

**D-components-3 · Side sheet = ModalOverlay + Modal, not RAC 1.23 `Sheet`**
RAC's new `Sheet` is built for swipeable bottom sheets (scroll-snap, scroll-driven animation, snap points). A
desktop-first side panel needs a predictable slide-in with focus containment and return, which Modal provides.
*Rejected:* RAC `Sheet` (complex CSS contract, mobile-first semantics).

**D-components-4 · One shortcut notation for display, ARIA and handling**
`"mod+shift+z"` is rendered per platform (⇧⌘Z, or Ctrl+Shift+Z elsewhere), exported as `aria-keyshortcuts`, and matched
by `matchShortcut()`, which matches letters by physical key so Cyrillic layouts (ru, uz-Cyrl) and macOS Option
characters still match. The key the UI shows is always the key that works. *Rejected:* free-text shortcut labels.

**D-components-5 · Toasts on the dark surface, persistent errors, a single queue**
One RAC `ToastQueue`, used through `toast()`; `<Toaster>` is mounted once in providers (the first mounted instance wins,
so a page-local Toaster cannot double-render). Toasts always use atelier tokens so they separate from both paper and
workspace. Errors persist until dismissed; toasts with actions last 8 s (WCAG 2.2.1). Toasts confirm real events only.

**D-ai-1 · Isolated CODEX_HOME with a symlinked login** (atelier-ai)
AI runs use `CODEX_HOME=$ATELIER_DATA_DIR/codex-home` with a generated minimal `config.toml` (model, read-only sandbox,
approval never, web search disabled, `project_doc_max_bytes = 0`, `[agents] enabled = false`, 18 features off incl.
shell_tool, unified_exec, view_image, plugins, hooks, apps, memories) and `auth.json` **symlinked** to `~/.codex/auth.json`.
*Why:* the founder's ~/.codex carries MCP servers, plugins, hooks and a global AGENTS.md that must never shape product AI
calls, and we may not modify it. A link (not a copy) because ChatGPT logins rotate refresh tokens: a copy that refreshed
on its own would leave the original with a spent token and sign the founder's Codex out. *Rejected:* `--ignore-user-config`
with the real home (still writes logs/state into ~/.codex, still loads hooks/AGENTS.md); `-c` overrides only (cannot remove
configured MCP servers/plugins).

**D-ai-2 · Prompt on stdin, filtered environment, per-run 0700 temp dir** (atelier-ai)
`codex exec … --json --output-schema -o` is spawned without a shell, the prompt goes over stdin (no argv limits, not in
`ps`), the child gets only PATH/HOME/TMPDIR/USER/proxy vars + CODEX_HOME (server secrets never reach the model process),
and the process group is killed on timeout/cancel. Tools are off in the config, so brief text cannot make the model read
files (live injection probe recorded in docs/research/ai-evaluation.md once the usage limit resets).

**D-ai-3 · Strict structured output from the zod contracts, mapped back losslessly** (atelier-ai)
`toStrictJsonSchema()` converts the contract schemas for OpenAI strict mode (all properties required, optional → nullable,
`additionalProperties: false`, oneOf → anyOf, const → enum, tuples → fixed-length arrays, length limits moved into
descriptions); `coerceToSource()` undoes the nulls and trims over-limit strings/arrays (reported). Malformed array items are
dropped individually ("salvage") instead of failing the whole run. *Rejected:* hand-written JSON Schemas (drift from the
contracts); failing a whole review because one proposal is malformed.

**D-ai-4 · Reference validation drops, never repairs** (atelier-ai)
Observations on unknown parts are dropped whole (an unknown part usually means the model described something not on the
garment); proposals must use known parts/fabrics/accessories, apply cleanly, pass `designStateSchema` and change something;
camera moves are refused (viewer choice, not design). Plans: unknown/self/duplicate deps removed, cycles broken at the
forward edge (the listed order wins), weights normalised to 100 by largest remainder. Talent: only given candidates, only
claims citing that candidate's own shown evidence. Every drop is stored with a machine reason (`code:detail`) and shown.

**D-ai-5 · AiRunStep.detail carries JSON params** (atelier-ai; contract comment updated by lead)
Step details are language-neutral facts (`{"count":3}`, `{"seconds":12.4}`) rendered through ICU messages in
`messages/<locale>/ai.json`, so the timeline is fully translated and never shows English fragments.

**D-ai-6 · Durable run records + in-process queue + heartbeat recovery, not a workflow engine** (atelier-ai)
Runs are rows written at every real step; an in-process queue (concurrency 1 on the shared login) executes them; owners
heart-beat queued/running rows every 10 s and stale rows (45 s) become `interrupted` — correct across HMR and several
processes on one DB. Idempotent start (a second click returns the running run) and a 30 runs/hour/person budget protect
the shared Codex quota. *Rejected:* Workflow SDK / `after()` (extra dependency or request-bound; our single self-hosted
Node process plus explicit "interrupted" honesty is enough for the MVP).

**D-ai-7 · Usage limits fail fast with the reset time** (atelier-ai)
`usage_limited` is parsed from Codex's message ("try again at 4:44 AM" → ISO), remembered (memory + newest failed run),
and further starts are refused with 503 + `retryAt` without creating runs; the UI shows "AI unavailable until 04:44".
Login state comes from `codex login status` (0.1 s, no quota) instead of a probe call.

**D-ai-8 · Talent Intelligence is evidence-only and house-scoped** (atelier-ai)
The model never sees names, photos, headlines or locations — only role, disciplines and verified evidence — and is told
never to use protected attributes or appearance. Evidence visibility is evaluated as the house (not the requesting
person) because talent runs are readable by every house member (QA-012).

**D-ai-9 · Accepting an AI proposal = a human-authored version** (atelier-ai)
Accept calls the platform's `createVersion` with `origin: "ai_proposal"`, `aiRunId` and the accepter as author and credit
(contribution = the proposal title); the AI is visible as the tool through origin + run link, never as an author. A proposal
for a version the line has moved past is refused (`proposal_stale`) rather than silently rebased.

**D-ai-10 · Deterministic e2e test double, impossible in production** (atelier-ai)
`CODEX_BIN=…/fake-codex.mjs` + `ATELIER_AI_TEST_DOUBLE=1` answers from the real context with "[Test double]" text and model
`test-double`; refused when `NODE_ENV=production` unless `ATELIER_E2E=1`. Lets QA exercise accept → version without
spending the shared quota, while never passing as real AI output.

**D-product-3 · Seed content: event-sourced, multilingual by author, fictional (atelier-product)**
`src/seed/content/**` describes what people did (versions with full design states, notes, sign-off requests and
scored decisions, submissions and brand decisions, mentor verifications, shortlists, invitations) with timestamps; the
platform importer replays it through the real services, so hashes, D-012 evidence and scores come from live code paths.
No AI output in seed (no `ai_proposal` versions, no AI notes, plans human-approved with `aiPlanRunId` null).
Content stays in its author's language, as on a real platform: TOLA and Halde Mørk write in English (international
reach — and the whole demo path is English), Chinor Knit's 2025 brief in Russian and its own-label brief in Uzbek, the
photographer's notes in Russian, the model's fit notes and the mentor's verifications in Uzbek. The UI language (uz/ru/en)
is independent, and AI answers in the viewer's locale — the seed shows that separation. Houses and people are fictional
(names checked against web results), e-mails use the reserved `demo.atelier3d.test` domain, no links, no photos.
Library ids are provisional in one file (`library-ids.ts`). `content.test.ts` enforces unique keys, references,
chronology, per-action capabilities (`capabilitiesFor`), schema-valid states with real diffs, briefs summing to 100,
and the demo's starting position (the designer's first house-verified evidence is the live approval).
*Rejected:* writing evidence/score rows directly (bypasses the scoring code); all-English content (hides the
multilingual reality of a Tashkent team); seeding AI runs (fabricated AI output).

**D-014 · Models earn fit-assessment evidence from resolved fit notes** (lead, accepting atelier-product CR-6)
A fit note written by a contributor and resolved inside the reviewed span counts as demonstrated `fit_assessment`
(`evidenceSkills({ …, resolvedFitNotes })`, tested). Contributors for evidence = credited users ∪ authors of fit notes
resolved in the span. Without this the model role could never earn approval-backed evidence, only mentor verification.

**D-components-6 · Measured selection indicators instead of RAC `SelectionIndicator`**
RAC's `SelectionIndicator` animates with a SharedElement FLIP: it snapshots on unmount and replays on mount. Under
React StrictMode (dev) or a remount after a layout shift, the reset frame can be cancelled, leaving the indicator stuck
at an offset. We saw a tab underline drawn through its label. Tabs and single-select ToggleButtonGroups now position one
indicator from the selected item's layout box (ResizeObserver, so label-width changes after a locale switch are
followed) and enable the transition only after the first placement. *Rejected:* keeping SharedElement and hoping
production never remounts.

**D-identity-1 · Typography: Noto Serif Display + Onest + Atelier Mono (IBM Plex Mono subset)** (atelier-identity)
Hard requirement: Latin + Uzbek ʻ (U+02BB) / ʼ (U+02BC) + Russian + Uzbek Cyrillic (Ўў Ққ Ғғ Ҳҳ), OFL, real files.
- Fontshare (ITF) families have no Cyrillic. Local fonts are novelty faces, and Figma is not connected.
- From the 296 Google families with Cyrillic, 40+ were checked with fontTools. Most fail ʻ or Ққ Ғғ Ҳҳ.
  IBM Plex Sans passes cmap but sets ʻ with a monospaced 600-unit advance ("O ʻ zbek").
- Three pairings and three directions were rendered. Noto Serif Display, condensed and light, gives the editorial
  masthead voice. Onest is crisp at 12 px on dark and has tnum. Plex Mono adds warmth to data.
- Self-hosted WOFF2 subsets (Latin, Latin Ext-A, Cyrillic), variable where possible, wired with next/font/local.
  Only the text face and roman display face are preloaded.
- The Plex subset is renamed "Atelier Mono" because "Plex" is an OFL Reserved Font Name.

*Rejected:*
- Cormorant: couture, but small x-height and old-style figures only.
- Source Serif 4: academic.
- Commissioner: no tnum.
- Ysabeau Office: weak in the studio.
- Inter, Geist, Playfair, Montserrat: excluded by the brief.
- Instrument Serif, Fraunces, Bodoni Moda, Gloock: no Russian.

**D-identity-2 · Icons: Phosphor 2.1.1 (MIT) as local path data + 5 custom glyphs, semantic names** (atelier-identity)
Evaluated against 104 semantic names:
- Phosphor 104/104, Tabler 104/104, Fluent 103, Iconoir 101, Carbon 99. Radix is too small a set.
- Phosphor won on visual coherence at 16 px next to Onest and on its fashion vocabulary (hanger, dress, needle,
  yarn, swatches).
- Optical weight: regular below 24 px, light at 24 px and up.
- The generated `src/icons/glyphs.ts` is 28 KB gz, with no runtime dependency.
- Custom glyphs on the same grid: dress-form, fabric, pattern, orbit, and an "AI" letter mark instead of a sparkle.

*Rejected:*
- Remix Icon: the bundled licence is now the custom "Remix Icon License v1.0", which bans logo use and competing
  libraries, despite npm saying Apache-2.0.
- Tabler: denser, dashboard look.
- Lucide, Heroicons, Material: brief §08.

**D-identity-3 · Direction "Paper, Ink & Studio"; colour roles** (atelier-identity)
- Public surfaces are paper and ink, like an editorial masthead.
- The workspace is a neutral studio: true greys with no tint, for colour-accurate fabric judgement.
- Cutting-table marks (notch, grain line, chalk line, mono measurements) are used only as functional graphics.
- One scarce accent, **madder** (the ikat dye red, hue distinct from the crimson danger), marks the Line or the
  current item.
- Interaction is **chalk blue** (focus = selection).
- AI is **verdigris** and always carries an "AI" label.
- All text tokens are ≥4.5:1 and all non-text tokens ≥3:1 on every plane: `scripts/qa-contrast.ts` reports 0
  findings.

*Rejected:*
- "Cutting table" as a whole: kraft paper dulls garments; the wide grotesk reads tech or streetwear; yellow
  selection clashes with fabrics.
- "Darkroom" for public pages: the "black screen with white text" the brief warns against.
- A sage AI colour: too close to success green.

**D-components-7 · Components aligned to design-system v1 ("Paper, Ink & Studio")**
- Radii: `rounded-sm` (4 px) for buttons, inputs and menus; `rounded-pill` for segmented toggles.
- Control boundaries are `line-strong` (≥3:1). Workspace fields keep the filled look but carry a line-strong bottom
  rule, so the boundary never depends on a low-contrast fill.
- No hover-only affordances: Tree row actions are always visible.
- Workspace motion follows the rules: Disclosure opens instantly there (no animated height, so no layout animation),
  Skeleton does not loop, and ProgressBar fills with `scaleX`.
- Dialog titles use `display-xs` on paper and UI type in the workspace. Kbd is set in mono.
- Icons rest at `ink-3`; an active icon toggle takes `selection`.
- Statuses carry an icon and a word, and AI tones always use the `ai` glyph.
*Rejected:* outlined boxes for workspace fields (busier inspector for the same contrast gain).
