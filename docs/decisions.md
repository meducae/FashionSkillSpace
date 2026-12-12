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
