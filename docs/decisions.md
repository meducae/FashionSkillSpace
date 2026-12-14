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

**D-platform-1 · Data conventions** (atelier-platform)
ISO-8601 text timestamps (sortable, identical to DTOs); JSON columns typed with Drizzle `$type` and validated with zod
before insert; library assets use their catalog id as asset id (so `DesignState.base.assetId` is human-meaningful and
stable), uploads `ast_…`; seed content keys are database ids (stable URLs and deterministic hashes across reseeds).
Blob read access is decided by `blob_refs` rows (public / project / user scope) — one indexed lookup, no per-type logic.
*Rejected:* integer timestamps (conversion everywhere), a separate library id → asset id mapping.

**D-platform-2 · Version hash includes provenance** (atelier-platform, approved by lead — architecture §3 updated)
`hash = sha256(canonical({stateHash, parentHash, designId, alternativeId, authorId, credits, note, origin, createdAt,
provenance:{aiRunId, restoredFromVersionId, adoptedFromVersionId}}))`, so origin links are tamper-evident too. Integrity is
re-verified on every detail read, back to V1 (a broken ancestor breaks every descendant).

**D-platform-3 · Append-only history, enforced three ways** (atelier-platform; QA-004, QA-014)
`versions`, `review_decisions`, `evidence`: BEFORE UPDATE/DELETE triggers + BEFORE INSERT id guards (refuse INSERT OR
REPLACE / UPSERT even on connections without `recursive_triggers`), plus the pragma on our connections. Deletes are
possible only inside the seed's reset transaction (single-row maintenance flag raised and lowered in one transaction, never
visible to other connections). Evidence foreign keys are NO ACTION: evidence is never silently unlinked. Tested with and
without the pragma. *Rejected:* relying on application code alone; soft-delete flags.

**D-platform-4 · Privacy: 404 not 403, redacted evidence** (atelier-platform with atelier-product, lead)
Anything the viewer cannot see answers exactly like a nonexistent id (no existence oracle), including blobs and SSE.
Evidence from projects the viewer cannot open is returned `redacted`: project, version and contribution statement hidden;
verifier, verifierOrg, criteria scores, skills, weight, date and the (public) brief kept — so skill numbers still link to real
proof while unreleased collections stay hidden. Owners see their own evidence in full; publishing a version to one's Folio
(IP rule permitting) makes that evidence public. Scores always use all evidence.

**D-platform-5 · Roles constrain what a version may change** (atelier-platform)
Saving needs `design.version`, and each kind of change needs a capability: parts `design.edit`; accessories
`look.compose|design.edit`; presentation `scene.present|design.edit`; base garment `asset.import`. A photographer can re-light
but not re-colour; an art director curates (adopt, sign-off) but does not author. Manual saves need a design note and a
non-empty diff. Optimistic concurrency: the parent must be the lane head (`head ?? forkedFrom`), else 409 with the head.

**D-platform-6 · Scoring constants (implements D-011/D-012/D-014)** (atelier-platform)
Credibility: house reviewer / verified education partner 1.0, other mentor 0.7, team art director 0.6, other 0.4; outcome
0.5–1.0 from mean criteria score (0.8 unscored), selection 1.0 / shortlist 0.6, mentor 0.7; scope brief 1.0, team 0.7,
mentored 0.6; recency half-life 2 y, floor 0.35; repeated verifier→contributor pairs ×0.6 per earlier event; `review_given`
×0.1 until a house outcome agrees and carries only `critique`; per skill the strongest item per source, best 3 per project in
full, the rest ×¼ⁿ; score = 100·(1−e^(−raw/3)); bands 30/55/80. Self-approval is refused outright (403), not merely
weighted zero. Property test: five verified projects beat 100 activities and 100 approvals inside one project.

**D-platform-7 · Seed = event replay through the real services** (atelier-platform with atelier-product)
`npm run db:seed` wipes (logical reset, safe under a running server), imports the library, then replays SeedContent in time
order with an injected clock — versions, sign-offs, evidence and scores come from live code paths and are deterministic.
Library GLBs are stored as-is (already pipeline output; no second lossy texture encode). Until `catalog.json` exists the
seed uses a small dev content set on a pipeline-processed fixture garment. Dev servers auto-apply new migrations.

**D-platform-8 · Submitting shares with the brief's house; house members may sign off** (atelier-platform)
A submission moves a private project to `brief` visibility (the act of submitting is the explicit sharing decision; the UI
says so). A member of the brief's house who is listed as reviewer may decide a sign-off on a non-private project without
being a team member — the "acting for the house" verifier tier.

**D-platform-9 · Rate limits without a trusted proxy** (atelier-platform; QA-005)
Forwarding headers are client-controlled, so they are read only with `ATELIER_TRUST_PROXY=1`. Otherwise all clients share
one generous "direct" bucket and per-account limits carry brute-force protection; sign-in always spends one scrypt.

**D-components-8 · Identity critique round 1 applied**
- `danger` is quiet at rest (danger text, hover tint). The new `danger-strong` (filled crimson) is used only for the
  AlertDialog confirm, because destruction stays quiet until it is confirmed. Icon-only danger buttons rest at ink-3.
- `ToggleButton appearance="plain"` for repeated per-row toggles (visibility, lock): no tinted tiles in lists.
- Status labels stay ink-2; only the icon carries the tone colour.
- `swatchRing` (server-safe) on every colour chip.
- FieldError shows an error mark plus the message.
- PanelHeader meta is set in mono for version ids ("V12").
- Specimen copy follows product vocabulary: "Save version", "V12"; no git verbs.

**D-015 · No GSAP: all motion with Motion (MIT), including the landing's scroll sequence** (lead, from atelier-identity's licence review)
GSAP's "Standard No Charge" licence (read from the package's LICENSE by identity) only covers products whose end users are
not charged; ATELIER 3D plans paid house plans, which would require a commercial GSAP licence. Motion (`useScroll`,
`useInView`, `useTransform`) + CSS `position: sticky` covers every landing need. The two landing reveals are migrated;
`gsap`, `@gsap/react` and `lenis` are removed from dependencies once unused. Paper Shaders (Apache-2.0) is used only on
the landing for the "abr" dither beat; React Bits / Animate UI (MIT + Commons Clause) are not used.

**D-uiws-1 · Atelier working copy: external store + snapshot undo + private draft autosave** (atelier-uiws)
The working copy is a `DesignState` held in a tiny `useSyncExternalStore` store (no new dependency) so 60 Hz slider
drags re-render only the inspector and viewport. Undo/redo keeps immutable snapshots (exact for every edit kind)
and coalesces continuous gestures by key within 1.2 s (one drag = one step). A `DraftSaver` state machine debounces
private draft PUTs, never runs two at once, goes honestly offline/error, and discards the draft when the copy returns
to its version. Versions stay explicit (Save version). *Rejected:* inverse-op undo (fragile per field), context
state (whole-tree re-renders), CRDT co-editing (D-008).

**D-uiws-2 · 409 on Save version → field-level "bring my changes onto V8" or save as alternative** (atelier-uiws)
`rebaseOnto(base, mine, theirs)` compares the two deterministic diffs per target (part×field, presentation field,
accessory); non-overlapping changes apply onto their head and the person reviews before saving; overlaps keep theirs
and are listed. "Save mine as an alternative" forks from my base so the art director sees both directions.
*Rejected:* last-write-wins, auto-merge without review.

**D-uiws-3 · Version timeline = lanes on a shared column grid; approved colourways stay parallel** (atelier-uiws)
One lane per alternative (the Line first), versions placed by number so forks/adoptions line up in time; fork and
adopt connectors; origin marks (import, restore, adopt, AI proposal accepted) and approval marks. An approved
alternative stays a first-class parallel lane (D-013); "Adopt" means replacing the line. Clicking a version opens it
read-only; restoring or forking are explicit actions (history is never rewritten).

**D-uiws-4 · Client edit gating mirrors the server's per-scope rule; a role chip explains permissions** (atelier-uiws)
part → design.edit; accessory → look.compose|design.edit; presentation → scene.present|design.edit (same as
platform `requiredForChanges`). Actions a role cannot take are hidden; the top-bar role chip lists what the
viewer's roles can and cannot do, instead of disabled buttons whose tooltips never show.

**D-uiws-5 · Keyboard shortcuts match physical keys** (atelier-uiws)
`KeyboardEvent.code` (V N P C F 1–6 [ ] ?), so tools work on Russian/Uzbek Cyrillic layouts; ⌘ on macOS, Ctrl
elsewhere; single-key tools never fire while typing.

**D-uiws-6 · Applying a library fabric keeps a tintable colour and resets the finish** (atelier-uiws)
"This burgundy, now in silk": the colour override survives when the fabric is dyeable; roughness/sheen/metalness
overrides reset so the new fabric's character shows; non-tintable fabrics (prints, lamé) drop the colour.

**D-uiws-7 · Server lists refresh with `router.refresh()` on realtime events; recent version states ship with the page** (atelier-uiws)
Versions/notes/reviews are server truth (RSC props); SSE events trigger a debounced refresh. The 24 most recent
`VersionDetail`s are sent with the page so browse/compare need no round trip; older ones load on demand (immutable
→ cached forever). Presence moves with `POST /presence` instead of reconnecting the stream.

**D-uiws-8 · Visibility gates live in layouts above loading boundaries** (atelier-uiws, QA-016)
`/projects/[projectId]/layout.tsx` (+ design/review layouts) resolve visibility before any `loading.tsx` streams,
so private and nonexistent resources answer a real 404 (signed in) or the same sign-in redirect (anonymous). The
overview page lives in an `(overview)` route group so its loading boundary does not wrap nested routes.

**D-uiws-9 · Uzbek dates in client components are formatted from messages** (atelier-uiws)
Chrome's reduced ICU data renders uz `dateStyle: "medium"` as "2026 M11 26" and relative time as "-2 w"; client
components use `useDates()` (uz month names + relative phrases from messages, in the configured time zone) so they
match the server-rendered Folio ("28-noy, 2026", "2 hafta oldin").

**D-uiws-10 · Review page = paper with an atelier compare island; evidence shown per contributor** (atelier-uiws)
Per the design system, the sign-off reads as an editorial page while the 3D compare sits on neutral grey. "Who
changed it, and why" covers the whole reviewed span (base exclusive → proposed inclusive), and after approval the
page lists exactly which evidence was recorded for whom, with the scope-aware skills (D-012/D-014) and the house or
school the verifier acted for.

**D-platform-10 · Proof-of-Skill hardening after the independent security review** (atelier-platform)
- *Verifier standing (sybil resistance):* a verifier without verified standing — not a member of a verified house or
  education partner and never verified by one — counts 0.15 whatever their role; throwaway "friend" accounts cannot mint
  credible evidence. `brand_rep` and `mentor` project roles require membership of a house / education partner.
- *Selection evidence only for real contributors:* authored/credited changes in the submitted history, sign-offs given
  (art direction) or fit notes acted on; late joiners and passengers get nothing. A house member may liaise with a team,
  but never decides on a submission that contains their own work (`conflict_of_interest`).
- *Fit notes count only when resolved by someone else who may resolve notes* (D-014 cannot be self-served).
- *One evidence source per approved version and contributor* — re-approving never double counts; a more credible
  re-approval replaces the weaker one. One open sign-off per version.
- *Previews are append-only* (service + triggers), AI provenance ids must reference a finished AI run for that brief,
  making a project private withdraws its Folio pieces, role changes are the owner's, SSE streams are capped,
  links must be http(s), the seed wipe refuses production.
*Rejected:* hiding Discover's "people by verified skills" behind `talent.search` (it shows only public Folio data).

**D-016 · Sybil resistance: verifier standing** (lead, acknowledging atelier-platform's security review, refines D-012)
A verifier counts at full tier weight only with verified standing: a member of a verified house or education partner, or
someone previously verified by one. Without standing, any verification weighs 0.15 regardless of project role; the
`brand_rep` and `mentor` project roles require membership of a house or education partner. Tiers otherwise unchanged
(house = 1.0, verified-school mentor = 1.0, established on-team AD = 0.6, …). Closes the "throwaway second account
approves me" attack. Verifying houses/schools themselves is an operator process (KYB) outside the MVP; seed data flags
the demo institutions. Demo impact measured by platform: Nilufar colour direction 13 → 35 (Proficient) after the live
approval — the beat holds.

**D-017 · Fifth AI capability: `brief_check` (pre-submission brief compliance)** (lead, approving atelier-ai's proposal)
Before submitting to a brief, AI compares every requirement, deliverable and criterion with the team's package
(signed-off versions, previews, credits) → met / partly / not evidenced, citing version ids (validated). Advisory only:
it never blocks a submission and never creates evidence. Why: teaches emerging talent what "done" means for a house
(the education → employment gap from the hackathon materials) and gives houses complete submissions; reuses the
review context builder. *Rejected:* a generic "is my submission good?" chat — unverifiable and not grounded.

**D-uipub-1 · Public pages read through one data seam with per-section results** (atelier-uipub)
Every public page reads `src/server/queries` through `src/features/shell/data.ts`, which wraps each call in a
`Result` and rethrows Next control flow (`unstable_rethrow`). One failing query shows that section's own error state
with a retry instead of blanking the page; a null means "not found or not visible" → `notFound()`.
*Rejected:* calling queries directly from pages (a single failure takes the whole page down).

**D-uipub-2 · Landing as an editorial issue, with live product moments instead of illustrations** (atelier-uipub)
Masthead (identity's wordmark, column-fitted) → issue line whose four verbs are the table of contents → chapters
I–IV, each showing real platform data: the credits and hash chain of a signed-off piece, its version trail, a real
verified evidence item, open briefs. Research numbers are shown as attributed claims with the deck's sources and a
"not independently verified" line. Motion (D-015, no GSAP) never hides content by default: a band animates only if it
is still below the viewport when observed, so SSR, print and full-page captures always show final states.
*Rejected:* hero + bento + testimonials (the brief's "generic AI page"); scroll-hijacking smooth scroll.

**D-uipub-3 · Folio = evidence first, activity shown as "recorded, not counted"** (atelier-uipub)
The masthead states verified items · projects · people · houses · schools (computed conservatively from visible
evidence: redacted items add at most one project), beside the activity counts labelled as not counted. Each ledger
row shows who verified, criteria scores, the skills it counts toward and the weight factors (why it weighs what it
does). Skill bands are ordinal marks, never percentages of "mastery".

**D-uipub-4 · No placeholder stages, no default compensation** (atelier-uipub)
Until `@/three/viewer` ships (`VIEWER_READY` in `src/features/shell/engine.ts`), pieces show their rendered preview
or no stage at all, and copy never promises 3D. The brief writer has no default "Opportunity" (an unpaid default
nudges houses toward unpaid work); publishing without the AI architect composes a hand-written plan from the house's
own roles, criteria and deliverables (lead-approved), validated against `projectPlanSchema`.

**D-uipub-5 · Credits page generated from the repository** (atelier-uipub)
`/credits` reads font licence files, the Phosphor licence, `public/images/images.json`, the library catalogue's
`AssetLicense` entries and each dependency's declared licence at request time, so attribution cannot drift from
what ships. *Rejected:* a hand-written list.

**D-018 · Redesign v2 — founder's redesign brief supersedes the v1 visual direction** (lead, 13 Dec ~01:55)
The founder judged the v1 visuals ("Paper, Ink & Studio", serif-led editorial on paper) below expectations and issued
`docs/brief/ATELIER-3D-redesign-brief.md` with three references (FRISKEY, FRZN/Arctic, UNBORDERED). New direction:
High Fashion Editorial × Soft Premium UI × Immersive 3D Studio — cinematic photography-led campaign pages, heavy sans
display type used compositionally, cold controlled palette, soft rounded interactive controls, viewport-first studio.
Plan and ownership: `docs/sessions/redesign-v2.md`. Kept from v1: architecture, contracts, platform, AI backend,
evidence model, i18n (uz/ru/en), accessibility rules, no-GSAP licence decision (D-015), honesty rules (sample data
marked, no fake AI). Superseded: v1 tokens' values, serif display system, hairline/sharp control styling, landing
composition and copy, uppercase mono microcopy as decoration.

**D-ai-11 · AI runs: a tool event is fatal; the child runs with an isolated HOME** (atelier-ai, 13 Dec)
Security review: in codex-cli 0.171.0-alpha.13.2 `unified_exec` stays enabled whatever `config.toml`, `--disable` or
`-c features.unified_exec=false` say (verified with `codex features list`), so a prompt-injected model could still run
a read-only command. Decision: config stays the first line of defence (now also `code_mode_host`, `unified_exec_tty`
off), and the runner treats the FIRST tool item (`command_execution`, `mcp_tool_call`, `web_search`, file change…) as
fatal: SIGKILL of the process group, the run fails `tool_blocked`, nothing is parsed or persisted. The child gets
`HOME` = its private 0700 run dir and no `SHELL`/`USER`, so `~` resolves to an empty folder. Also: prompts state "you
have no tools"; ≤2 active runs per person and ≤8 waiting overall (`too_many_runs`/`queue_full`); change-note working
states may only name library or same-project assets; reads authorise before the interrupted-run recovery write; a
cancel that lands after the answer still wins over persisting; 40 context previews/min/person.
*Rejected:* warning-only tool items (an answer could carry what the tool read); a second sandbox layer such as
`sandbox-exec` (deprecated on macOS, would need lead approval and adds a dependency on undocumented profiles).

**D-ai-12 · Brief check (D-017): server-owned checklist, citations limited to the package** (atelier-ai, 13 Dec)
`brief_check` runs at low effort (150 s timeout) on the team's submission package: the given versions or the line head
of every piece (≤12), with previews, sign-offs, credits and the statement as typed. The server builds the checklist
(requirements `r1…`, deliverables `d1…`, the brief's criterion ids), so the model can only grade items that exist; the
validator drops unknown ids, duplicates, versions outside the package and "met"/"partly" without a cited version, and
corrects the item kind to the brief's own. The UI lists EVERY brief item — those without a valid answer show "Not
checked" — so a dropped answer can never read as a pass. Advisory only: it never gates Submit and creates no evidence.
*Rejected:* free-form "readiness score" (unverifiable number), letting the model enumerate the brief's items (it could
silently skip the hard ones).

**D-019 · Quiet sample-data marker + v2 headline** (lead, accepting atelier-product's copy-v2 proposals)
Sample data stays honestly marked but quiet: "Demo" once per record in its metadata line (once per detail page),
accessible name "Demo data", popover explanation — replaces dashed "Demo data" badges everywhere (AGENTS.md updated).
Landing headline v2: "MAKE IT. PROVE IT." (ru «Создай. Докажи.», uz «Yarat. Isbotla.») — carries both halves of the
product (create + prove), two beats like the references, stays two words in every language for oversized type. The
founder's suggestion "CREATE WHAT'S NEXT." is the documented fallback; the founder can veto.

**D-components-9 · Soft UI component layer (redesign v2, Phase 3)**
- **Radii.** `src/ui` consumes identity's `--radius-*` tokens through density-aware component variables (`--ui-r-*`).
  Compact studio controls scale them down (a 30 px field gets 10 px, not a pill). Primary buttons and search fields
  are pills; icon buttons are circles; menu rows are concentric with their menu.
- **Tonal separation instead of outlines.** Fills are ink mixed into transparency (`--ui-tone-1..4`), so one class
  reads on every plane. Overlays use a whisper ring plus a soft float shadow (`--shadow-float`). Dialog headers and
  footers, panels and disclosures lose their hairlines.
- **Buttons have distinct roles.** primary (ink pill) · secondary (tonal) · tertiary/quiet · danger (quiet) ·
  danger-strong (confirm only) · contextual (toolbars). A 3 % press-in on press, using transform only.
- **Fields are soft and filled.** A tonal fill and a soft inner ring. On focus the fill lifts and a 2 px chalk ring
  with a halo fades in over 180 ms; invalid fields get a danger ring plus an icon. Precedence: focus > invalid > hover.
  WCAG 1.4.11 trade-off: the rest ring is subtle, so a field is identified by its label, its filled shape and the
  strong focus state. Small binary controls (checkbox, radio, switch) keep a line-strong boundary.
- **New primitives.** FloatingToolbar (selective `.ui-glass`, solid under reduced transparency), ContextualToolbar
  (Motion presence, crossfade per context), MaterialTile (thumbnail + name inside a GridListItem with
  `indicator="content"`). Tabs default to the segmented variant; the underline variant is kept.
*Rejected:* a new component library (RAC behaviour and a11y are kept); glass everywhere (the brief allows it only
for floating studio controls); per-page CSS patches (the brief's Phase 3 rule).

**D-components-10 · Re-skin onto identity's v2 tokens**
- **Mode-dependent values use `light-dark()`.** v2 surfaces are obsidian `:root` (dark), the carbon studio (dark) and
  editorial mist (light). Overlay planes, tooltips, segmented thumbs, knobs and raise shadows therefore follow
  `light-dark()`, keyed on each surface's `color-scheme`; tonal fills stay ink-in-transparency.
- **Controls.** The primary is the inverse pill: warm off-white on dark planes, ink on mist; ember is never a button.
  Secondary is a surface-2 fill. Fields are surface-2 with no border at rest and the glacier focus ring.
  Press/release uses `--a-ease-spring` on scale only, at 0.98.
- **Glass and shadow.** `.ui-glass` uses `--a-glass` and `--a-glass-line`, only for controls that float over the
  viewport or photography. Dialogs use `shadow-overlay`; floating UI uses `shadow-float`.
- **Type.** Dialog titles and page-level empty-state headlines use the display face at 600.
- **Sample data (D-019).** `DemoDataBadge` is now the inline "Demo" button: metadata-line size, ink-3, underlined on
  hover/focus, and a popover with `common.demoExplain`. Its accessible name is `common.demoData`.
  `<StatusTag status="seed">` renders it.

**D-product-4 · Seed follows the real library; fixture profile for rehearsal (atelier-product)**
When codex-assets published the real catalog (06:17), the seed adopted its ids instead of asking for renames: fabric slots
are now named after what renders (coating wool, wool herringbone, crêpe satin, crêpe georgette, stretch polyester, floral
jacquard), and every note, brief line, credit and portfolio statement that named a fabric was rewritten to match
(gabardine → coating wool, lamé → floral jacquard, silk satin → crêpe satin). Trousers expose a button, not a waistband;
the fit-note pin moved to the body. A text that names a cloth the viewer cannot see would be a small fabrication.
`ATELIER_SEED=product-fixture` (opt-in, never the default) runs the full story on the platform's fixture garment for
rehearsal and as a backup; platform's guard keeps the default seed on dev content until every referenced id exists.
*Rejected:* keeping provisional ids and asking codex to rename assets (names would misdescribe the scans).

**D-ai-13 · Creative Director v2: real-context composer, visual suggestions, Undo as a restore** (atelier-ai, 13 Dec)
Per the redesign brief §12 (approved plan): (1) The composer's attachments ARE the run's context: the version's renders
(sent as images), the selected part (focus) and the brief. Removing a chip changes the request (`withViews` and
`withBrief` default true), so what is shown is what is sent; the summary keeps `availableViews`/`briefAvailable` so a
removed chip can be added back. (2) Suggestions render from data, not prose. The summary carries each part's look
(override plus the colour authored in the garment file) and the library fabrics (thumbnail, default colour, tintable).
The client resolves before → after with the 3D engine's own colour rule (src/three/asset.ts), so swatches match the
viewport. (3) Alternatives are DERIVED, not trusted: proposals that change only the colour/fabric of the same single part
form one pickable strip. The model is asked for 2–3 alternatives on that basis, and the lead raised `proposals` max to
6. (4) Apply is one click (no dialog) because it is reversible: Undo = `POST /api/ai/proposals/:id/undo` →
platform `restoreVersion(base onto the same line, parent = applied)`, a NEW "restore" version. The suggestion keeps
status "accepted" (history stays honest) and shows "undone in V{n}". Undo is offered only while the applied version is
the head; otherwise one line says the line has moved on. (5) The prompt asks for short output (summary ≤240 chars,
observation title ≤60, detail one sentence ≤160, proposal title ≤50).
*Rejected:* letting the model label alternative groups (it could group unrelated changes); a destructive undo that
deletes the applied version (breaks the hash chain and attribution); offscreen "after" thumbnails (needs a new
viewport capture API; the live 3D Before/After is the real render).

**D-identity-4 · Visual identity v2 "Cold Atelier" (redesign D-018)** (atelier-identity, 13 Dec ~06:40)
Two directions were rendered (`docs/research/design-specimens/v2-direction-{A,B}.jpg`). **A "Obsidian Campaign"**
was chosen, borrowing type/subject layering, mist bands and steel atmosphere from B.
- **Type:** display is **Pliant** (OFL 2026, variable wght/wdth + italic; heavy extended for the campaign); text
  stays Onest; Atelier Mono is technical only. Rejected for coverage: Satoshi, General Sans, Switzer and Clash (no
  Cyrillic or ʻʼ); TikTok Sans and Manrope (no ʻʼ). Science Gothic reads sci-fi.
- **Colour:** obsidian default, carbon studio, mist island. Ember #FF6B35 is the single warm signal; glacier
  #8AB4FF is focus and selection; the primary action is the warm off-white pill.
- **Controls:** radius system per rule 9; float shadow; glass only on controls floating over the stage or
  photography.
- **Photography:** one "Cold Atelier" grade over 13 StockSnap CC0 photographs, with grain as a CSS overlay.
- **Wordmark:** rebuilt in heavy Pliant with the mono "3D" edition mark.

*Rejected:* direction B as the system (its rounded light gallery reads as e-commerce cards); baked grain (files
5–10× larger); runway photos of real luxury houses (they would imply an association); Unsplash's internal
endpoint (not a public API) and scripted access to StockSnap's bot-protected pages. The legitimate path is the
Openverse public API (960 px renditions), documented as a known limitation.

**D-uipub-6 · Public experience v2: campaign landing, quiet metadata, soft controls** (atelier-uipub, 13 Dec, following D-018/D-019)
- Landing = six movements on obsidian (hero → [3D garment when `@/three` ships] → in the studio now → one piece, many
  hands → evidence, not activity (mist band) → "Enter Studio" set large). One primary action (the inverse pill); the
  header's Join is secondary. Supersedes D-uipub-2.
- Hero headline is fitted per locale from its own words (`hero.tsx`): phones size by the longest word (beats may break
  between words), lg+ by the longest beat, with measured per-script advances (Latin caps ≈0.82 em/letter, Cyrillic
  ≈0.86). Verified: no overflow in en/ru/uz at 360–1920. The beats drift apart on scroll (Motion; at rest by default,
  static under reduced motion). Content-height until the campaign photograph exists, so no empty frame.
- Metadata is one sentence-case line (`MetaLine`, "TOLA · Tashkent · Demo"); the D-019 marker lives inside it, once per
  record, never per row on detail pages. Mono only for functional ids (hex, @handle). Display titles bold Pliant.
- Missing detail pages answer a real 404 (existence in segment layouts above the loading boundary, QA-022).
*Rejected:* a fixed-size hero (clips «ДОКАЖИ.»/"ISBOTLA." on phones), placeholder gradients or the Met textiles as a
stand-in hero image (identity: textiles are detail only).

**D-uipub-7 · Campaign photography as atmosphere; live Studio; the 3D viewer on public pages** (atelier-uipub, 13 Dec)
- Photography (identity's graded CC0 set) is atmosphere only: the layered hero cut-out (`campaign.cutouts.oliveJacket`
  over a steel light pool, identity's recipe), `twoDancers` behind the collaboration band, `figureFog` behind the
  close, `coatArcade` behind Discover's header. Never a thumbnail for a piece, project or person (identity's honesty
  rule); credits on /credits. With the subject, the headline keeps every word clear of it except a beat's last glyph
  and full stop (EN/UZ subject offset; per-locale word cap), measured at 360–1920 px in en/ru/uz.
- Studio home refreshes its server data every 10 s while visible and at once on focus (QA-027, demo scene 2), instead
  of a push channel; a viewer-scoped SSE stream can replace it without UI changes.
- `VIEWER_READY = true` with codex-engine's `@/three/viewer`: without WebGL the stage says "3D preview unavailable"
  (no error codes) and falls back to the piece's rendered preview when one exists; the interaction hint shows only
  while a scene renders. *Open:* rendering not verifiable in headless captures; one-line revert in engine.ts.

**D-product-5 · Demo story re-cast onto the garments the real library has (atelier-product, 07:00)**
codex-assets published a shirt, trousers and a dress (no outerwear by the announced 07:00 decision point). The story now
runs on them: Look 01 is an **overshirt** (TOLA's shirt block in brushed coating wool), and Akmal's open note "the sand collar
cuts the line at the neck" sits on the shirt's real collar; the buttons take the lining's role (ochre → mosaic teal).
Look 02 is trousers (chalk herringbone, one terracotta button), Second Life's coat became evening trousers with a concealed
fastening, Atlas and the Ustaxona capstone became a shirt and a collarless overshirt; the TOLA brief is an "AW27 capsule"
on shirt, trousers and dress. Verified: `npm run db:seed` with the default profile now imports the product content on the
real library (7 assets, 14 fabrics, 362 events) and every demo invariant holds. QA specs use `DEMO` role ids, so they are
unaffected. *Rejected:* waiting longer for outerwear (it blocked the real story and every rehearsal on the real garments).

**D-uipub-8 · Readable layering, colour-strip tiles, four radii** (atelier-uipub, 13 Dec; with identity + product)
- Hero: the headline sits in front of the cut-out where they cross (faint shadow), so a two-beat statement is never
  partly hidden (product); identity adopted it as design-system §3's layering rule. Supersedes the subject-over-type
  and per-script offset in D-uipub-7.
- Pieces without a rendered preview show the colours their designer set (explicit part overrides from the design
  state, merged with uiws's colourDistance) as a 3:4 strip; no colours → design note + credits. Campaign photographs
  never stand in for a piece. Previews replace the strip automatically.
- Radii in uipub paths are exactly four tokens: none (editorial imagery, 3D stage, gallery tiles), control (chips,
  swatches, cards, link focus), field (selects, filters), pill (CTAs, segmented tabs, dots).

**D-product-6 · Seeded looks render as one cloth in the real engine (atelier-product, 13 Dec 07:40)**
Checked the real engine on the real library: (1) the shirt's right front panel (`p3-front-panel`) and covered hem
button (`p4-button-detail`) kept the authored flannel check, so the overshirt showed two fabrics. They are now *linked
parts* (`LINKED_PARTS` in library-ids.ts) that the seed writes together with the body. (2) In `dress-midi` the dress
itself is `p1-trim` and the binding is `p0-body`; the seed maps roles by geometry (the manifest names are crossed;
codex-assets to swap the labels, ids unchanged). (3) The library dress form does not fit the garments (its bust sits at
z = +22.4 cm, garment fronts at ≤ +15.7 cm) and shows through the cloth, so seeded looks are presented without it until
the engine fits the form. *Rejected:* hiding the hem button (a hidden part in the parts list reads as a defect); leaving
the form on (it hides the work).

**D-uipub-9 · Public 3D on; display-only fixes; the garment band previews the cloth itself** (atelier-uipub, 13 Dec)
- `VIEWER_READY = true` after codex-engine's fix (verified in GPU Chrome: Folio, Discover modal, landing band).
- Every public viewer passes a display-only state with `presentation.mannequin = false` (QA-040: the dress form is not
  yet fitted and covered garments) — set once in `ViewerStage`, never written back.
- "Change the cloth.": a pick dresses the garment's main-fabric group — the largest set of visible parts sharing one
  fabric and colour (body, front panel, placket); trims and hidden parts keep their look (`fabric-group.ts`, tested).
  A picked fabric replaces the group's colour/finish overrides so it reads as itself; a picked colour tints on top.
  Local only, never saved.
  The band logs one console.warn with the engine's error code if it withdraws.
- Hero headline gets explicit `word-spacing: 0.2em`: tight display tracking had collapsed "MAKE IT." to "MAKEIT.".

**D-identity-5 · Campaign photography v2b from Unsplash (founder-approved browser downloads)** (atelier-identity, 13 Dec ~12:30)
The v2a StockSnap set was capped at 960 px renditions, so it read soft once upscaled. The founder approved
Unsplash and Pexels downloads through the websites (relayed by the lead). Twelve Unsplash photos were picked and
downloaded with the site's own **Download free** button in a normal browser session. Each photo page was checked
for "Free to use under the Unsplash License"; Unsplash+ was excluded.
- **Licence class:** the [Unsplash License](https://unsplash.com/license) is not CC0, but it is a documented
  permissive licence in the spirit of AGENTS.md's "or equivalent". It allows commercial use and modification, with
  no attribution required and no NC, ND or SA terms. Its two restrictions are no selling unaltered copies and no
  compiling the photos into a competing image service, and neither applies to atmosphere photography on a product
  site. We credit every photographer anyway (`public/images/CREDITS.md`, `images.json`).
- **What changed:**
  - New 2400–2560 px graded masters, using the same one grade.
  - The hero subject is now a dark-backdrop portrait, so its cut-out has no wall fringe. This fixes the halo the
    lead and product reported.
  - New keys:
    - `sculptedPinstripe`: hero, with a cut-out
    - `handsMachine`: band
    - `ruffledSleeves`: close
    - `coatShore`: Discover header
    - eight more for making and editorial use, including `blackSilhouette`, a cut-out for Mist only
  - The v2a StockSnap files stay until uipub switches keys, then retire.
- **Honesty rule unchanged:** campaign photos are atmosphere, never stand-ins for projects, pieces or people.

*Rejected:*
- Pexels for this round: the 12 Unsplash photos covered every role.
- Scripted or API downloads: the founder approved browser downloads only.
- Unsplash+ (a different licence).
- Photos with visible brand marks, or that imply an association.
- Generic smiling "team" stock series (off-brief for high-fashion editorial).

**D-product-7 · Seeded pins sit on the real cloth; seeded cameras frame the garment; no dress form (atelier-product, 13 Dec 12:30)**
Seeded note pins were placed on a face of the part's bounding box, so they floated 0.6–13.8 cm off the cloth (the
model's shoulder fit note floated beside the overshirt). Hints now carry an `inset` into the box, fitted against the
GLB vertices by `src/seed/content/tools/fit-anchors.ts` at the same intended spot (shoulder and sleeve head, collar
front, back waistband, back neckline, hem, binding); a catalog-profile test fails if any pin is more than 1 cm from
its part's cloth. The importer now uses this one tested `anchorFromHint`. Seeded camera poses are framed from each
garment's catalog bounds (`garment(slot).camera(view)`) instead of fixed poses at dress-form height, which cut the
trousers at the knee. The dress form stays off in every seeded look: codex-engine fitted it to the shirt only, and one
look on a form beside two without would make a line board inconsistent. *Rejected:* centring pins on the bounding
box (still floats wherever the cloth is not at full depth); dropping the pins (they carry the story).

**D-ai-14 · The dress form is proposed only on the engine's word** (atelier-ai, 13 Dec; QA-040 follow-up)
An accepted "dress form on" proposal saves `presentation.mannequin: true` into a version. The atelier hides an unfitted
form (forDisplay), but other surfaces showed it. Decision: the Creative Director request carries `mannequinFits`, the
workspace's copy of `ViewportApi.hasFittedMannequin`. The prompt allows `mannequin: true` only when it is true, and the
validator drops any proposal that sets it otherwise (`dress_form_unfitted`, listed under "removed by validation").
Unknown counts as "does not fit". *Rejected:* re-implementing the engine's fit test on the server (it needs the meshes:
torso bounds and neck alignment, in src/three/mannequin.ts); a category whitelist (a "dress" passes the category gate yet
the form is fitted to shirt-classic only).

**D-020 · Final feature: update a garment file as the next version of the same piece** (lead, from §16 C10)
Designers iterate the pattern in CLO/Marvelous and re-export; importing always created a NEW piece, losing notes,
history and the sign-off chain. Now "Update garment file" creates the next version of the same piece with the new base
asset; overrides carry over for part ids present in both manifests; dropped/new parts are reported; notes on vanished
parts are flagged "needs re-pin" (no silent anchor moves). Minimal scope; engine-side pin re-fit is a later Codex task.

**D-ai-15 · Transparent previews are flattened onto 18 % grey for the model; talent evidence strongest-first per skill** (atelier-ai, 13 Dec)
(1) v2 previews are transparent (identity §11; uiws's single capture helper passes `background: "transparent"`). How a
model pipeline fills alpha is undefined, and black would swallow a charcoal garment. So `imageForModel` flattens renders
that have any transparency onto #777777 (photographic mid-grey), only in the copy sent to Codex. Stored previews are
never changed; opaque images and JPEGs pass untouched; undecodable bytes pass through as before rather than fail a
review. The prompt says the ground is presentation, not design. (2) Talent (§16 C4): each candidate's evidence is
ordered by the platform's `weight` (credibility × outcome × scope × recency × repeat × critique), then newest, then
id; at most 3 per skill and 12 per candidate (`selectEvidence`, unit-tested). The prompt cites the highest-weight
supporting item first, with house and education-partner verification before team-internal work.
*Rejected:* a white ground (pale linen and ecru disappear); the paper tone (bakes the v1 look back into the AI's view); a
flat top-10 (one well-evidenced skill crowded out the others).

**D-platform-11 · Garment file update keeps the work, never moves pins** (atelier-platform, implements D-020)
A new GLB for an existing piece is a new version on the current lane (origin `import`, optimistic concurrency as any
save). Overrides carry over by part id — `makePartId` = material index + name, so the same id is the same material slot;
overrides on parts that no longer exist are dropped and reported (carried / dropped / added / removed). Pinned notes on
that lane whose part disappeared are flagged `needsRepin`; anchors are never moved automatically (the engine re-fit comes
later); `PATCH /api/notes/:id/anchor` re-pins and clears the flag. *Rejected:* guessing part matches by name similarity
(silent mis-mapping of fabrics is worse than an explicit dropped list).

**D-uiws-11 · Studio side of D-020 (update garment file)** (atelier-uiws)
Decision: one entry point ("Update garment file…" in the parts panel's Garment file section, gated on design.version +
asset.import); it runs only from a clean working copy (unsaved changes → "Save or discard first"), so the server never
merges a draft into a new garment. The result is shown once as a dismissible line at the top of the parts panel
("Garment file updated in V8 · 1 part kept · 1 new · 4 removed", names on a second line, re-pin count) plus a toast.
Notes on vanished parts show a quiet "Needs re-pin" marker; "Re-pin" (author or note.resolve) reuses the existing
anchor-request flow and PATCHes the anchor. The studio's parts list follows the LANE head's garment (looked up in
DesignDetail.assets), not the Line's, so alternatives can carry their own garment file.
Why: the founder's §16 C10 flow with no extra chrome; no silent anchor moves; refused files explained exactly as in New
piece (shared UploadProblem module). Rejected: auto-merging a draft (surprising), moving pins automatically (dishonest
until the engine can re-fit them), a separate "garment history" view (the version lane already is one).

**D-identity-6 · Pliant modified for ATELIER (three typographic fixes)** (atelier-identity, 13 Dec ~15:40)
Three defects in upstream Pliant, each found on real screens, are fixed in our build (roman and italic,
`src/styles/fonts/pliant/*.woff2`):
1. A cap+i kerning class added +90 units after capitals, giving "N i"-style gaps (found by uipub). The 15 records
   are zeroed.
2. The Uzbek ʻ (U+02BB) was drawn undersized and read as a backtick in headings (found by product). It is mapped to
   the font's turned-comma glyph.
3. The word space was 0.150 em on every master, so words ran together at 24–40 px ("verifieditems"; found by the
   lead). It is widened to 0.250 em, constant across the axes.

**Licence:** OFL-1.1 permits modification; Pliant declares no Reserved Font Name, so the name stays.
`OFL_MODIFICATIONS.txt` ships next to `OFL.txt`, and /credits shows its notice line beside the original copyright.

*Rejected:*
- Per-page CSS word-spacing: it treats symptoms, needs every consumer to remember it, and stacks badly (the hero
  had 0.2 em of compensation).
- Switching display faces this late: Pliant is otherwise the best fit for the brief and the Latin, Cyrillic and ʻʼ
  coverage (D-identity-4).

**D-product-8 · Jasur's Folio shows one piece; Akmal's shows none (atelier-product, 13 Dec 15:00)**
The demo opens `/u/jasur`, and verifier names link to Folios, so an empty *Selected work* is seen. Jasur now publishes
`v-ke-polo-4` ("Chinor polo: matte jersey finish"). His matte finish is V3 of that line. It is the only house-verified
work among his 94 versions, and the statement credits Bekzod, Sevara and Laylo for their parts. This sharpens the
story: 94 versions saved, one piece shown, three verified items. Evidence and skills are unchanged. Akmal gets no
piece: as TOLA's art director he has no authored or credited versions, and the service would refuse it (`not_credited`).
*Rejected:*
- Crediting Akmal on a version to fill his Work section: that fabricates a contribution.
- Keeping Jasur empty and steering the demo around it: the script and the evidence links lead there anyway.
- A role-specific empty text: new copy in three locales, where hiding an empty section from visitors needs none
  (proposed to the lead for uipub).

**D-uiws-12 · Version filmstrip is one Tab stop (roving tabindex, QA-046)** (atelier-uiws, 13 Dec ~16:00)
Decision: the timeline's version cards (plus the unsaved working-copy card) form ONE Tab stop. Arrow keys move
between cards (Left/Right along a lane, Up/Down to the nearest card in the next lane), Home/End go to the ends of the
lane, Enter/Space opens a card as before, and Shift+F10 or the context-menu key opens that card's actions menu with
the first item focused (Escape returns focus to the card). The per-card "Actions for V…" button leaves the Tab order
but stays clickable. The stop is the card last focused, else the card the stage shows (aria-current, QA-043, also on
the working-copy card while it is the one shown), else the newest. Keys are described once on the group
(`timeline.keysHelp`, en/ru/uz). Pure movement logic in `timeline/roving.ts` with tests. Result on a production build
with QA's e2e/keyboard-walk.spec.ts: Tab presses to Exposure stay at 22 across repeated saves (was 31→39, 2N+21).
Why: Tab cost no longer grows with history length (Jasur's long histories); the WAI-ARIA roving pattern QA asked for.
Rejected: React Aria GridList (the cards are absolutely positioned on a lane × column grid with SVG fork links and
lane labels between rows: re-rendering them as GridList rows would rebuild the layout for no user-visible gain); a
"Skip to inspector" link alone (it hides the cost instead of removing it).

**D-021 · The final presentation is a route in the real app** (lead, from the presentation brief)
`/presentation` (7 slides, public) and `/demo` (guided steps through the real product, demo mode only) live inside the
Next app: same identity (Pliant + Onest, tokens), the real 3D engine for garments, Motion + CSS for transitions, and a
presenter view synced over BroadcastChannel. The demo runs in ONE window: `/demo/step/[n]` signs in the step's persona
and lands on the exact screen, so browser fullscreen persists and nothing is mocked. Slide 5 reads the evidence the
live demo just created (labelled as the seeded example if that step didn't run). QR from `PRESENTATION_URL` via `uqr`
(MIT, unjs). PDF fallback from 1920×1080 slide captures (Playwright, no new dependency); a real run recording is the
second fallback, labelled "Recording". Rejected: Reveal.js (a second visual system and an extra dependency for what a
small deck shell does), GSAP (licence, D-015), a separate deck tool (breaks the product ↔ presentation continuity the
brief asks for), three persona windows (window juggling on stage, fullscreen breaks).

**D-022 · UX v3: Create is first-class, a real garment builder, a real mobile studio** (lead, from the UX brief)
Audit: the "configure → create a 3D garment" flow never existed as one flow (no deleted builder in git history). Its
parts were disconnected: New piece (project page only, no configuration), the landing's fabric preview (saves nothing),
and per-part fabric and colour only inside the atelier. Phones could only view the atelier. Decisions:
- A global **Create** action leads to `/create`, the garment builder. It goes from type to anatomy (per-region fabric
  and colour, accessories) with a live 3D preview, then creates the piece with its configured state as V1 (no default
  V1 followed by a fixed-up V2), then opens the same piece in the studio.
- The builder is honest about what it does: it applies fabrics and colours to library patterns; it does not generate
  geometry.
- Navigation: Discover · Projects · Profile + Create (houses: Briefs · Talent); a mobile bottom bar.
- The studio shows basic tools first and advanced ones in context.
- Phones get a real mobile studio with bottom sheets.
- The UI speaks in fashion terms (glossary).
Rejected: a new page per feature (more navigation, same confusion); exposing silhouette, fit or sleeve controls the
fixed meshes cannot honour; a v2 that only shrinks the desktop studio onto phones.

**D-platform-12 · A configured V1 for the garment builder** (atelier-platform, implements D-022)
`POST /api/projects/:id/designs` takes an optional `state`, and V1 is exactly that state.
- It keeps the existing origin `import`, so the contract and hash chain don't change. The creator is credited as `designer`,
  else their own role, with `create.credit` resolved from the request locale. Credits are free text, so the text is stored
  in the creator's language.
- It goes through the same validation as every version (contract, 256 KB, garment parts, library fabrics, accessories,
  blobs). `base` must be the chosen garment with its current file.
- Changes over the template default need the same role capabilities as an edit (`capability_field`), so the builder
  can't be used to bypass roles.
- The route parses `state` loosely, so a malformed garment answers 422 `state_invalid` with issue paths rather than a
  generic 400. Reference errors carry `details.field` (`base` · `parts` · `fabrics` · `accessories`) so the UI can say
  what failed.
- `GET /api/projects?can=` lists only projects where the viewer holds every listed capability, which is the builder's
  "add to project" list.
Rejected: a new `builder` origin (a contract change with no reader that needs it); a default V1 followed by a fixed-up V2
(D-022); silently swapping a stale garment file for the current one (the user saw the old one); one endpoint that creates
the project and the piece together (two existing calls, and the builder reuses the project on retry).

**D-product-9 · UI glossary for UX v3: fashion words, one per concept (atelier-product, 13 Dec ~20:45)**
`docs/product/glossary.md` (signed off by the lead) fixes the visible words in en/ru/uz:
- Studio is the 3D workspace, not "atelier". Projects is the home. Profile goes in the nav, and en text says
  "portfolio" instead of "Folio".
- Main design and alternative replace "the Line" and "line head" (ru основной вариант / вариант, uz asosiy variant /
  variant). "Use as main design" replaces "Adopt".
- Review, Request review, Approve and Ask for changes replace en "sign-off". ru/uz keep утверждение / tasdiqlash.
- "Base garment" names the library template, and "your own 3D garment" names an upload.
- Matte (value = roughness), Metallic and Light replace roughness, metalness and exposure. "Pattern pieces" replaces
  UVs, and "Original" replaces "as authored". The scene presets are Workroom and Photo studio.
Code, routes and API names keep their engineering terms. `docs/product/ux-v3-copy.md` lists every key per owner.
*Rejected:*
- "Line" for the main sequence: fashion users read it as a product line.
- "Pattern" for the library template, or "Bring your own pattern" for a GLB: both promise a sewing pattern we don't
  have.
- An inverted "Matte–Glossy" roughness slider: "Matte" with the raw value needs no inversion and reads right in change
  lists.
- Keeping "sign-off" in en: it is fashion-native, but "review" is clearer to a student, and ru/uz already use
  approval words.

**D-product-10 · Glossary applied to ai.json and common.json on behalf of absent owners (atelier-product, 13 Dec ~21:00)**
atelier-ai and atelier-identity are not running in UX v3. At the lead's request, product applied their rows from
`docs/product/ux-v3-copy.md`:
- `messages/*/ai.json`: 15 en, 18 ru and 16 uz strings. This covers review instead of sign-off; "a newer version was
  saved" instead of "the line moved"; Matte, Metallic, Light and Sheen (ru Сияние, uz Tovlanish); the Workroom and
  Photo studio scene names; "the original look"; and portfolio instead of Folio/Фолио.
- `messages/*/common.json`: `meta.description`, "3D studio" instead of "3D atelier".
Keys, ICU arguments and plurals are unchanged; key parity across en/ru/uz was checked, and the uz ʻ/ʼ scan is clean.
*Rejected:* waiting for the owners, which would leave the AI panel saying "line" and "roughness" next to a studio
that says "main design" and "Matte".

**D-uipub-10 · UX v3 global navigation and the one Create** (uipub, 13 Dec 2026)
- **Header (≥ 1024 px):** Discover · Projects · Profile + Create. Houses get Discover · Briefs · Talent · Profile. Signed
  out: Discover, then Sign in and Create. The locale and the account stay on the right.
- **Phones and tablets (< 1024 px):** components' BottomNav.
  - Makers: Discover · Projects · Create · Profile. Houses: Discover · Briefs · Create · Talent · Profile. Signed out:
    Discover · Create · Sign in.
  - Hidden on /presentation and /demo.
  - Pages keep their end clear with --ui-bottom-nav-h; sticky-bottom UI uses --ui-action-bar-offset.
- **Create:** Garment → /create (everyone), Project → the New project dialog (makers), Brief → /studio/briefs/new (houses).
  - It runs on components' CreateMenu. With one option (signed out) it is a direct link.
  - The New project dialog shows only your primary role; the others sit behind "Add more roles".
- **Studio home (/studio):** it reads as the place the nav names (Projects; houses: Briefs).
  - The person's name moves to one quiet line under the title.
  - The Studio sub-nav is gone: Talent and Write a brief are in the nav and in Create.
  - The account menu keeps only who you are and Sign out.
- **Entry points to the builder:**
  - the landing hero and closing band;
  - the landing's 3D cloth preview hands over garment, fabric and colour;
  - a brief you have a project on: /create?brief=&project=;
  - Discover's pieces section;
  - the Projects page's first action and empty state.
- **Why:** one entry point per job, places that are always visible on phones, and Briefs/Houses only once (as Discover
  tabs).
- **Rejected:**
  - the full-screen Menu sheet (it hid every place behind a tap);
  - one nav item per feature (Briefs, Houses, Studio, Folio);
  - an icon-only Create (first-time users need the word).

**D-components-11 · UX v3 phone primitives and touch sizing** (atelier-components, for D-022)
- **Decision:**
  - `BottomSheet` is our own component on RAC `Dialog`, not RAC `Modal`. One sheet can be non-modal at a low snap (the
    3D canvas above stays usable) and modal from a higher snap (scrim, Tab containment, aria-modal), switching without
    remounting. It renders inside a positioned container (`portal={false}`) as the mobile studio needs.
  - Snap, fling, rubber-band and keyboard/safe-area geometry are pure functions with unit tests (`sheet-math.ts`).
  - Drag only on the handle and header; the body scrolls with `overscroll-behavior: contain`.
  - `BottomNav` (equal slots, next/link, slides away while the keyboard is open), `CreateMenu` (header popover or
    bottom-nav action sheet; actions run after close with focus back on Create), `SwatchRail` (RAC ListBox,
    horizontal, selection follows the arrows), `Stepper`, `ActionBar`.
  - On `pointer: coarse`, md controls and list rows are 44 px on both densities, choice rows are 44 px, and text
    inputs are at least 16 px (no iOS focus zoom). Constant `--ui-bottom-nav-h` and `--ui-action-bar-offset` keep
    pages, sticky bars and toasts clear of the nav without measuring.
- **Why:**
  - The brief (§13–§14) asks for an intentional phone experience: sheets, a bottom bar with Create, 44 px targets,
    no keyboard obstruction and no gesture fights.
  - RAC Modal is always modal and always portalled.
- **Alternatives rejected:**
  - vaul or another sheet library (a new dependency and still modal-only);
  - dragging from the scrolling body (it fights scrolling);
  - an invisible hit-slop around small controls (adjacent slops overlap and steal taps);
  - measuring the nav in JS (layout shift on first paint).

**D-ai-16 · Colour story: AI inside the garment builder, references by id, nothing saved until Create** (atelier-ai, 13 Dec; D-022 · UX brief §11)
A new small capability, `colour_story` (contract kind + `colourStorySchema`, agreed with the lead), runs at LOW effort
(90 s timeout). It needs no project or version: the request carries the library garment and its current, unsaved look
(+ the brief when the builder was started from one). The model gets the parts, the 14 library fabrics and the allowed
colours (the builder's `BUILDER_COLOURS` + the brief palette as `brief-1…`) and answers with 2–3 options of
{partId, fabricId|null, colourId|null}, each with a name and ONE line of reasoning. Ids, not hex values, so a model
can't invent a colour. The validator drops unknown parts, fabrics and colours, duplicates, empty entries and options
that change nothing or repeat another. It removes a colour from a printed fabric (the engine ignores it). Everything
removed is listed. The run is private to the requester (an unsaved look in someone's builder), and a second click
returns the running story. UI (`ColourStorySuggestions`, mounted by the lead above the Fabric rail): swatch cards →
Preview (the builder renders the look on the live garment and re-applies it on top of further edits) / Keep (applies
it with the builder's own edit functions; Undo puts the previous look back). Signed out: one line, "Sign in to get AI
suggestions", keeping the query. Swatches show a tintable fabric as greyscale texture × colour, like the engine
(library thumbnails are coloured demo renders).
*Rejected:* a chat box ("ask the AI anything": long generic text, the opposite of §11); hex colours from the model
(off-palette near-misses); saving a version per suggestion (the piece does not exist yet).

**D-product-11 · Seeded titles follow the glossary (atelier-product, 13 Dec ~21:45)**
- The six seeded review requests are titled by the look only ("Look 01 — Overshirt", "Evening dress"), not
  "…: sign-off". Lists then read "Changes requested: Look 01 — Overshirt", next to UI labels that say "review".
- Brief milestones say "Approval" instead of "Sign-off".
- The V1 notes drop "as authored" and "on the dress form". Seeded presentations have had no dress form since
  D-product-7.
These changes apply to fresh seeds only (QA runs and the lead's final re-sync); `.data/shared` is not touched.
*Rejected:* keeping "sign-off" in persona-written titles as natural speech: in lists those titles sit beside UI
labels and read as the old word.

**D-ai-17 · Studio AI panel, compact: one actionable card first, the decision within a phone's peek** (atelier-ai, 13 Dec; UX brief §11, with uiws)
`CreativeDirectorPanel layout="compact"`, which uiws uses for the phone bottom sheet and the narrow desktop tab. After a
review, the panel leads with ONE card: the top suggestion (else the top observation). The card is dense: options strip,
title, then Compare in 3D and Apply / Reject (or "Applied as V{n} · Undo"), then the one-line reason and the before/after
swatches. Apply sits 237 px below the panel top at 390 px, inside uiws's ~280 px peek. Next come the verdict, the
model/effort line, the scope line, and "More from this review (N)" for the other suggestions, feedback, scores,
needs-a-sample and transparency. `onRequestViewport?()` is called before any 3D compare or camera move, so the phone
sheet drops to peek and the garment is visible. It is not called on decisions. The full layout stays the default.
*Rejected:* a separate mobile AI component (two UIs to keep honest); hiding the verdict entirely (it is the
one-sentence why); putting the decision under the reasoning (off-screen at peek).
*D-ai-17 addendum (13 Dec, identity × uiws):* `embedded` (phones only): inside the sheet that already carries the
"Creative Director" title, the panel drops its own heading row and sets `--ui-panel-px` to 0, so the content is flush
on the sheet's padding. The scope line ("A creative review of the look — not a manufacturing or fit check.") stays
visible, so the limit of what the AI judges is never hidden.

**D-uiws-13 · The mobile studio (UX v3, D-022 §4)** (atelier-uiws, 13 Dec ~21:00)
Decision: below 1024 px the studio is a real editor, not a viewer. The garment fills the screen. The top bar has back,
the piece, its always-visible save state, ⋯ (Request review / In review · open, Discard changes, Copy link) and Save
version. A floating bottom bar opens one sheet at a time: Edit, Notes, Versions, AI. The sheets are components'
BottomSheet: peek (42%) is non-modal and the 3D view shrinks to the space above it, so the garment stays whole and
tappable; full (90%) is modal. Tapping a part selects it and opens Edit (part chips, fabric and colour rails; Matte and
Sheen under More, with the desktop-only tools named). Placing a pin moves the sheet aside, and a banner with Cancel
replaces Esc. Versions is a visual list (preview, V#, review state, note, author) with a segmented main design /
alternatives control. Landscape phones (height ≤ 540) get a tool rail on the left and a side panel on the right, so the
garment keeps the full height. The layout is chosen in the browser before anything mounts (null on the server), so a
phone never mounts the desktop studio and its engine first.
Why: brief §13 "Mobile 3D Studio" (view, change fabric and colour, save, request review, notes on a phone).
Rejected: shrinking the desktop studio (brief: "do not squeeze"); a separate mobile route (two products to keep in
step); modal sheets at every height (the garment is the context for every edit).

**D-uiws-14 · Desktop studio: basics first (UX v3, D-022 §4)** (atelier-uiws, 13 Dec ~21:30)
Decision: with nothing selected, the inspector says "Colour and fabric" and shows the parts as chips, with the scene
(light, background, dress form) folded away. A part shows fabric tiles, then colour as an always-visible rail (brief
palette, then this piece's colours, then any colour); finish, sheen, metallic, print and visibility sit under More. The
toolbar goes from 11 to 7 tools (compare, pattern pieces and focus move under More, shortcuts kept). The top bar keeps
Request review and Save version; rare things go into one ⋯ menu. The Library tab is gone: fabrics live in the
inspector, accessories under Accessories → Add, new pieces in /create. The versions dock shows the current lane
(alternatives on request). The design note is optional and prefilled from the deterministic diff. A version on stage
without pictures is captured once when an editor opens it, except in demo (seed) projects.
Why: brief §9 (a new user immediately understands rotate, select, colour, fabric, save, request review).
Rejected: hiding advanced controls entirely (they are real work for professionals); an onboarding overlay (it explains
complexity instead of removing it).

**D-023 · Fashion Design System: parametric garment creation from a GarmentSpec** (lead, from the FDS brief, 13 Dec 22:10)
Audit: "New" already offers the library builder (/create, D-022) and Import 3D (project upload). Nothing builds a
garment without a 3D model. The library GLBs are split by MATERIAL, not by construction: the shirt's sleeves belong to its
body mesh, the trousers are body + button, and the dress is body + trim. So they cannot be re-assembled from components
(no attachment points, no shared topology), and morphing them would distort unrelated structure.
Decision: a parametric generator, `src/garment` (pure TS, the same code in the browser and on the server), turns a
`GarmentSpec` (`src/contracts/garment.ts`: type, body length/ease/flare/shoulder drop in cm, neckline, sleeve
length/width/cuff, closure, hem, pockets, contrast panels) into named region meshes (body, sleeves, collar, hood,
lapels, placket, pockets, cuffs, hem band, yoke, side panels, sleeve stripes, edge trim, lining, hardware). The meshes
have pattern-like UVs in metres and are written as a GLB with one material per region in a fixed order. It is a hybrid
modular-parametric construction: procedural modules (block, sleeve, collar variants, pockets) attached at known points
of one body block. The server builds the GLB through the normal asset pipeline (`uploadAsset`), so a created garment is
a real project asset like any upload. The spec lives in `DesignState.garment`; materials stay in `DesignState.parts`.
Studio, versions, compare, review, AI and export therefore work unchanged, and part overrides follow a regenerated base by
region name. The same spec draws the 2D flats (SVG, front/back, selectable regions), so the 2D, the 3D, versions and the
spec sheet share one source of truth.
Rejected: assembling library meshes (monolithic by construction, see above). Pattern-based 3D (GarmentCode) needs a
Python cloth simulator on a GPU, which is too heavy and too slow for a browser MVP, so it stays the future path.
Physically based drape, from any tool, would be beyond the MVP and would claim more than we measure. "AI 3D generation"
would be untrue: we generate from parameters.
Limits (say them in the product): one base block (unisex M), no grading, no physics. Folds are procedural, not
simulated, and measurements are design measurements, not a production pattern.

**D-uipub-11 · FDS: three ways in, one Create** (uipub, 13 Dec 2026, with D-023)
- **Create menu (makers):** Create a design (/create, no 3D model needed) · Use a template (/create?template=1) ·
  Import 3D · New project.
  - Houses get Create a design · Use a template · Write a brief.
  - Signed out it is one direct link to /create.
- **Import 3D:** a small picker of your projects, from GET /api/projects?can=design.create,asset.import.
  - Choosing one opens /projects/<id>?upload=1 (uiws's upload dialog).
  - "New project" creates one and continues straight to its upload dialog (NewProjectDialog.onCreated).
  - There is no upload outside a project: every import becomes a piece with versions, review and credits.
- **CTAs:** "Create a design" on the landing, Discover, Projects, an empty portfolio and the brief page
  (/create?brief=[&project=]).
  - "Use a template" appears where a quick start fits (the empty Projects page).
  - The landing's cloth preview stays the template hand-off (?garment=&fabric=&colour=).
- **Rejected:**
  - Import 3D as its own page (a second upload flow beside the project's);
  - hiding Import 3D from phones (the picker and the project's dialog work there).

**D-product-12 · FDS garment vocabulary in Uzbek and Russian fashion words (atelier-product, 13 Dec ~22:40)**
`messages/*/garment.json` (new namespace, owned by product) names every `src/contracts/garment.ts` id in en/ru/uz:
129 keys per locale, with key parity and ids checked against the contract.
- It uses the words a Tashkent fashion student uses: uz chopon, nimcha (vest), tik yoqa (stand collar), agʻdarma yoqa
  (shirt collar), koketka, jiyak (the chopon's edging), astar (lining), kesma choʻntak (welt pocket), qomatbop (fitted);
  ru кокетка, планка, фурнитура, отворот, запах с поясом, посадка.
- Named measurement stops follow uiws's cm positions.
- Two honest lines ship with it: "One base size (unisex M). Measurements are design measurements, not a production
  pattern.", and the shape/look labels that say which controls change geometry and which change appearance.
*Rejected:*
- uz «Jilet» (a Russian loan) for vest.
- «rang hikoyasi» / «цветовая история» (calques) for colour story.
- A single «koʻylak» for both shirt and dress.

**D-ai-18 · Garment proposal: description → a buildable GarmentSpec + a library look, repaired and listed** (atelier-ai, 13 Dec; D-023, FDS brief §13)
A new kind, `garment_proposal` (contract + schema approved by the lead), runs at LOW effort (120 s timeout). Its context
is the engine's REAL options per type (from GARMENT_RULES, with presets), measurement guides in cm (ease: fitted ≈ 6 …
oversized ≈ 32), which choices create which regions, the 14 library fabrics and the brief palette when given. The
output numbers are plain on purpose: the validator adds `v`, runs normalizeGarmentSpec, parses with garmentSpecSchema,
asserts garmentIssues = [], and lists every changed leaf as `spec_repaired:<path>`. So an impossible request is turned
into the nearest buildable garment, and the person is told how many choices changed. The look keeps only regions the
normalised spec has (`region_absent`), library fabrics (`unknown_fabric` → null), #rrggbb colours (`colour_invalid`), and no
colour on a printed fabric. Notes: ≤ 4 short lines in the requester's language that say what was mapped and what is
not supported. The prompt forbids fit, drape and physics claims, and the card always says "no fit or drape is
simulated". UI `<GarmentProposal>`: a one-line description, chips (type, fit word, collar, sleeves, fastening, hem,
pockets, panels) worded by product's garment glossary, region swatches, Preview / Keep / Discard. Signed-out visitors get
only the sign-in line (no AI request). Private to the requester; the reference image is the next step.
*Rejected:* the model emitting a full GarmentSpec with ranges in the schema (one out-of-range number would fail the
whole run); letting the model name regions freely (it would style parts the engine does not build).

**D-identity-7 · A phone step for reading text** (atelier-identity, approved by the lead, 13 Dec ~22:40)
Below 40rem, `text-ui-md` is 14 px (was 13), `text-ui-lg` 15 (was 14) and `text-body-sm` 15 (was 14), in one
unlayered media block in `globals.css`. Why: measured at 390, 70 % of the characters on phone screens sat at 13–14 px
(tabs, meta lines, notes, descriptions), and before/after shots in en/ru/uz read clearly better. Checked with the CSS
injected on 7 pages (builder, Discover, Projects, portfolio, briefs, studio, project) at 320 and 390. 0 horizontal
overflow and 0 spills; one new ellipsis, ru 320 in the /briefs segmented control, sent to uipub. Unchanged:
`text-ui-sm`/`ui-xs`/`label` (`--ui-label-fs` feeds the 68 px swatch names, which would cut 1–2 per locale at 13 px),
`body-md/lg` and the fluid display steps.
*Rejected:* scaling the whole UI scale on touch (tablets and touch laptops don't need it, and it moves control text
inside fixed 44 px targets); a per-component patch (disconnected CSS, brief §14).
*D-ai-18 addendum (13 Dec 22:26): the reference image.* `POST /api/ai/references` (same-origin, signed-in, 12/min/person,
≤ the platform's image limit) accepts PNG/JPEG/WebP only. It re-encodes to a ≤ 1024 px PNG (EXIF orientation applied;
EXIF/GPS/XMP dropped, verified in a test) and stores it through the platform's `storeBlob` + `addBlobRef(scope "user",
userId)`. A run accepts `referenceHash` only if the requester owns it (else 404), attaches it to the model as
`reference.png` (flattened onto grey if transparent), and the "views" step counts it. Verified on :3004: anonymous and
another person get 404 for the blob, the uploader 200; a cross-origin upload gets 403; a non-image gets 422. The UI
uses React Aria's `FileTrigger` (a real button) with a thumbnail chip and remove. *Rejected:* project-scoped upload
(no project exists in /create); base64 in the run input (it would bloat every run row); keeping the original bytes
(camera and GPS metadata).

**D-platform-13 · Garments from a spec on the server** (atelier-platform, implements D-023)
`POST /api/projects/:id/garments` and `/garment-assets` build the GLB with src/garment and store it through the normal
asset pipeline (`storeProjectAsset`, split out of `uploadAsset`). They are gated by `design.create` / `design.edit`
rather than `asset.import`, because generating is design work, not an import.
- Reuse: the generator is deterministic, so the same spec gives the same bytes and the same original blob hash; a
  project reuses that asset and needs no spec-hash column.
- Regions map to part ids by the processed manifest's part NAMES, never by index. They must be exactly
  `regionsFor(spec)`; anything else is 500 `garment_build_failed` (as is a pipeline refusal of generated output).
- Refused before generating, so nothing is left behind: incoherent specs (422 `garment_incompatible` { issues }), a
  look for regions the spec doesn't make (400 `invalid_input`), unknown fabrics (422 `reference_invalid`).
- V1 goes through `createDesign`, so a generated garment is validated, credited (`create.creditDesign` in the creator's
  language) and authorised like any piece.
- Re-cutting is design work: in version saves a `garment` change needs `design.edit`, and the regenerated base still
  needs `asset.import`, which gives designers and 3D artists.
- Limit: 30 new bases per person per 10 minutes, shared by both endpoints. It's checked before the pipeline and counted
  only once a new asset is stored; reuse is free.
Rejected: a builder origin or a spec-hash column (content addressing already identifies the base); mapping regions by
material index (the pipeline may reorder or dedup); counting every call against the limit (Edit design re-applies the
same spec often).

**D-garment-1 · The torso is a lift of front-view curves** (atelier-garment, implements D-023)
One body block (unisex M, metres, y-up, front +z): high point shoulder 1.45 m, shoulder point x 0.22 m (+0.22 × drop),
armhole depth from ease and drop, girth per height from chest (96 + ease), waist suppression for small ease, flare
towards the hem, and a body-clearance floor. The front and back surfaces are depth fields over the FRONT VIEW:
superellipse sections (flatter front, deeper back) below the shoulders, rounding over a cap into the shoulder seam.
Pattern pieces (front, or two fronts for openings, back, a strip on each side seam) are structured grids whose rows
run from the inner edge (neckline, centre front or front edge) to the outer edge (armhole, then the side-panel seam),
resampled by 3D arc length, with exact rows at the underarm, the neckline corner and key seams (yoke). Shared seams use
identical points, so the shell is watertight; the 2D flats and the 3D share the same outlines.
Rejected: lofting horizontal rings only (no clean neckline, armhole or yoke seams); a hand-made template mesh (cannot
follow ease, length or necklines without distortion); implicit surfaces + marching cubes (no pattern UVs, unstable).

**D-garment-2 · Sleeves are swept from the armhole ring; a dropped shoulder moves the seam, not the arm** (atelier-garment)
A tube follows a gently bent arm axis (17°–31° from the body, wider for short sleeves, slightly forward at the
forearm). Its first ring IS the torso's armhole ring (no gap), the next rings blend into circles. Where the sleeve's
inner side would pass inside the body near the armpit it is pushed onto the body's surface. A dropped shoulder keeps
that geometry and assigns the first `drop` cm of the tube to the body region (the seam ring is an exact row). Extra
sleeve length beyond the arm (hoodies) is compressed into deterministic folds above the cuff.
Rejected: tubes starting inside the body (visible intrusion inside open garments); widening the torso for dropped
shoulders (boxy, breaks the armhole).

**D-garment-3 · Every region the spec lists always has real geometry** (atelier-garment)
Modules attach at known curves: the neck ring (rib bands that lean in to the neck, stand collar, shirt collar = stand
+ fall with points, hood = Coons patch fanned to the forehead and fitted to a head ellipsoid, lined, fronts
overlapping; notched lapels + upper collar), the front edge (placket and bevelled buttons, zip tapes + teeth + pull,
wrap tie), the hem (rolled edge with facing, rib band with blousing, shirt-tail curve), sleeve ends (band, rib,
turn-up cuffs) and the armhole (sleeveless). Free edges are rolled; with a lining the roll joins shell and lining.
"lining" is a full lining for jackets, coats, chapans and vests with a closure, else facings and the hood lining;
"trim" binds free edges and falls back to piping when every edge is covered. Each region's material has unique toile
factors so the asset pipeline never merges two regions.

**D-garment-4 · UVs in metres, laid out like pattern pieces** (atelier-garment)
u = arc length across the piece from its centre line (CF for fronts, CB for backs, the shoulder line for sleeves), v =
arc length along the grain (up from the hem on the body, down the arm on sleeves), so the engine's metresPerUV is ≈ 1
and fabrics land at true scale with the warp along the body and along each sleeve. A pullover front is one island (no
UV seam at the centre front); mirrored halves keep u continuous so prints never mirror; each piece is its own island
for the pattern view.

**D-garment-5 · Flats are drawn from the same curves, with additive extras** (atelier-garment)
drawFlat returns the contract's `{ viewBox, regions, details }` in cm (y down, absolute M/L/Z), regions back-to-front,
every region in the front view, only visible regions in the back view. Additive extras requested by uiws/identity:
`details[].region`, `silhouette`, `bbox` per region, `insides` (inside back neck / inside of a V / hood lining, painted
after the regions as depth) and `regions[].pieces` with an SVG grain `transform` (sleeves, cuffs, stripes); `d` stays
the union of the pieces. Sleeve and body share the armhole points; a dropped-shoulder stub is part of the body outline.

**D-garment-6 · A hand-written, deterministic GLB writer; memoised builds** (atelier-garment)
~120 lines, no glTF-Transform in the client: one mesh, one primitive and one doubleSided material per region in
GARMENT_REGIONS order, POSITION/NORMAL/TEXCOORD_0 + 16-bit indices when possible, no extensions or textures. No
timestamps or random ids, folds seeded from the garment TYPE only (toggling a pocket never reshuffles folds), so the
same spec gives byte-identical bytes (the server reuses assets by hash). The last six builds are memoised, so
drawFlat front/back and the GLB for one spec build once. Measured: 15–47 ms median per preset, 17.8k–43.4k triangles.
Limits (say them in the product): one base block, no grading, no physics; folds are procedural, not simulated.

**D-garment-7 · Hem "split" = real side vents** (atelier-garment)
A slit at each side seam from the hem up (7.5 cm tshirt/shirt, 11 cm jackets/vests, ~15–20 cm coats/chapans scaled to
length): the front and back side strips separate and open slightly towards the hem, both edges are turned like the
hem (bound in the trim fabric when edge trim is on). Flats draw the slit inset from the silhouette with its edge
stitching and a bar tack, front and back. A test guards that "split" never builds the same GLB or flat as "straight"
(the option was briefly a dead control). Bindings run their warp ALONG the edge so striped atlas/adras trims read as a
clean band.

**D-uiws-15 · Studio Design mode, option tiles and Compare everywhere (FDS, D-023)** (atelier-uiws, 14 Dec ~03:00)
Decision: (a) While the Design tab is open on desktop, the garment flat takes the main stage (Front · Back · 3D,
default Front, last choice remembered); shape options sit on the left and look on the right; one DesignSessionProvider
feeds the desktop stage and the phone Design sheet. (b) Option tiles: one crop per row. Rows of parts that come in
mirrored pairs (cuffs, sleeve stripes, hip pockets) crop to the viewer's left piece. Pocket rows crop to the pocket
(pieces every option shares are context). The hem row crops to the left lower corner and draws each option's own
construction lines, because a side vent exists only as lines. Options a spec can't take stay visible, disabled, with the
reason; a sleeveless spec keeps Cuffs and the sleeve stripe. (c) Compare: a visible "Compare…" (desktop timeline) and
"Compare versions" (phone Versions sheet) start picking. While picking, a plain click or tap selects instead of opening,
and the hint stays until the comparison starts. The comparison clears the picks, so a click opens a version again. The
phone shows the desktop's comparison panel in the sheet under the split stage. ⌘/Shift-click still picks.
Why: founder brief §21 step 14 on phones; product's rehearsal (Compare hidden behind Shift-click); identity's tile
reviews (whole-garment crops hid the part that changes); QA's sleeveless finding.
Rejected: starting the comparison on the second pick (it would break the explicit Compare that e2e and power users
use); hiding options a spec can't take (it reads as a bug); drawing all construction lines in every tile (heavy collar
topstitching at tile size).

**D-film-1 · The launch film is a frame-pure composition in the app, rendered by Playwright + ffmpeg** (atelier-film, 14 Dec, founder's film brief)
`/internal/film` (dev-only, like the garment harness) renders FRAME n of the 90 s film on a 1920×1080 stage: every value is a
pure function of t = n/60 (own `interpolate`/`spring`/cubic-bezier with the ATELIER motion tokens, no wall clock), app fonts
(Pliant/Onest/Atelier Mono) and tokens, the official outlined `Wordmark`. `scripts/film-render.mjs` steps frames with
`window.__setFrame(n)` on 3–4 parallel pages and pipes screenshots into ffmpeg (H.264 High, BT.709, CRF 16, 60 fps); segments
are joined without re-encoding. Pictures are real: (a) stop-motion state captures of the running product on a disposable
copy of the live data (1440×900 @2×, phone 390 @3×, the product's own reduced-motion mode, real micro-steps for drags),
(b) ENGINE PLATES: saved design states rendered by the real viewport (`AtelierViewport` + `buildGarmentGlb(spec)`, exact
camera per frame, transparent stage → alpha WebP) via `/internal/film/plate` + `scripts/film-plates.mjs`, (c) the product's
own `FlatSvg` of `drawFlat(spec)` with the builder's fabric mapping. The film adds only framing, motion, type, a
choreographed pointer, light and grain; UI is never redrawn and geometry is never morphed (spec changes are real rebuilds).
Rejected: Remotion (source-available two-tier licence, company licence above 3 employees: not on our licence list,
remotion.dev/docs/license checked 14 Dec), GSAP (D-015), Playwright `recordVideo` (25 fps, VP9 bitrate too low for macro
crops), a real-time screen recording (not deterministic, chrome and timing visible).

**D-film-2 · Fresh captures on a disposable copy; two real AI runs; the collection made in the builder** (atelier-film)
A copy of the live storage served by the live build on :3014 (never :3000 or :3006); `scripts/film-capture-ui.mjs` drives
the real UI with the product's own labels (messages/uz), like the rehearsal. The story is the presentation's chapan: Chopon
→ stand collar, knee (100 cm) → Adras · Madder & saffron + teal edge trim → Create 3D garment (studio V1 in 1.08 s) → the
Creative Director's review of V1 (real run, gpt-6.2-astra, 31 s, in Uzbek: proposes a dark-red trim, previewed in 3D, NOT
applied) → the designer's own trim, Atlas · Pomegranate → V2 (note prefilled) → compare → review request → the invited art
director (demo persona) approves → the portfolio's verified evidence. The second and last real AI run is the garment
proposal from one line of text (15 s; an oversized stand-collar jacket in denim with Adras · Indigo night panels), kept and
created as a piece. Three more pieces (hoodie, coat, nimcha) were made in the builder without AI, so the finale shows a
real five-piece collection of the same project. The design states the plates render are exported read-only from that
copy (`scripts/film-export-designs.mjs`). The copy is deleted when the film is done.

**D-film-3 · Music, beat map and mix** (atelier-film)
"Cat Walk" by Arulo (Mixkit Stock Music Free License: web/VOD/ads and modification allowed; no CD/DVD, broadcast TV/radio,
games, music-only remix or Content ID), chosen from 14 measured Mixkit candidates by structure and measurements
(`scripts/film-audio-analyze.mjs`): 130 BPM, first downbeat 1.553 s, 8/16-bar arc (bar 8 build, bar 16 drop, bar 32 break,
bar 40 build, bar 48 drop). The film starts on track bar 4, so the 3D reveal lands on the drop (0:22.15), collaboration on
the break, the portfolio on the second build and the collection on drop 2 (1:21.23); the music ends on bar 52's downbeat
with an in-tempo echo tail. Every scene time and every SFX cue is written in bars/beats in one file
(`src/app/internal/film/lib/timeline.ts`); the audio script reads the cue list from the page, aligns each SFX's onset or
loudest moment to its frame, and mixes: look-ahead limiter (−4.2 dBFS) → linear two-pass loudnorm → −14 LUFS integrated,
true peak ≤ −1.5 dBTP, verified with ebur128/astats. Rejected: Deep Urban (drop at 15 s, break too late: would need cuts),
steady tech-house loops (no arc). The choice was made by measurement; the founder listens before the final.

**D-film-4 · What the film may claim** (atelier-film, brief §7/§21)
2D drawings are called technical flats (never patterns); the engine is parametric, from a GarmentSpec (not AI 3D, not
cloth simulation; one base size, procedural folds); the flat → 3D moment registers the flat on the first frame of a plate
of the saved V1 (same spec), so nothing is morphed that the engine did not build; AI results appear as recommendations
unless the product applied them (the proposal was kept by the designer; the review was previewed, not applied); personas
are demo personas; the closing line says so ("Product footage captured from the running build · demo personas · garments
built by the parametric engine (one base size, procedural folds)"). No statistics beyond what the product's own screens
show.
