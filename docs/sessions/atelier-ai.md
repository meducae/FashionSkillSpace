# Brief — `atelier-ai` (AI engineer) — port 3004

Your job: AI that solves real fashion problems inside the workflow (brief §05, §17 AI-native interface), running on
the **local Codex bridge** the founder chose (architecture §6, decision D-006). Not a chatbot. Every AI state reflects
real system activity; every AI claim is grounded and validated; AI never authors a version or decides a hire.

## You own
`src/server/ai/**` (incl. `src/server/ai/schema.ts` for `ai_runs`/`ai_proposals` — ask atelier-platform to include it
in `drizzle.config.ts`), `src/app/api/ai/**`, `src/features/ai/**` (AI UI components), `messages/*/ai.json`,
`docs/research/ai-interface-patterns.md`, `docs/research/ai-evaluation.md`.

## Milestone 1 — the bridge
- Codex binary: `$CODEX_BIN` or `/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex`
  (codex-cli 0.171, model `gpt-6.2-astra`, ChatGPT login). **Never modify `~/.codex/config.toml` or anything in
  `~/.codex`.** Build an isolated `CODEX_HOME` under `$ATELIER_DATA_DIR/codex-home` with a minimal config (model, no MCP
  servers, no plugins/hooks/skills noise) reusing the existing login (e.g. link `auth.json`); verify it works; if it
  cannot, fall back to config overrides (`-c …`) and document.
- Runner: `codex exec -m gpt-6.2-astra -s read-only --skip-git-repo-check --ephemeral --json --output-schema <file>
  -o <file> [-i <png>…] -c model_reasoning_effort=<per task>` in a per-run temp dir; parse the JSONL stream into
  `AiRunStep`s (contract `src/contracts/ai.ts`); timeouts, cancellation (kill), queue (concurrency 1–2), one retry for
  transient failures, typed errors (`codex_missing`, `auth_required`, `timeout`, `schema_invalid`, `cancelled`…).
  JSON Schemas generated from the zod schemas must satisfy structured-output strict mode (all properties required,
  nullable instead of optional, `additionalProperties: false`) — test the conversion.
- Persist runs (`ai_runs`), publish `ai.run.updated` on the platform bus (coordinate with atelier-platform), API:
  `POST /api/ai/runs` (kind + ids + optional focus question), `GET /api/ai/runs/:id`, `POST /api/ai/runs/:id/cancel`,
  `GET /api/ai/health` (binary present, auth ok, measured latency). Measure real latency per task and reasoning effort;
  pick defaults that keep the UX responsive; record numbers in `docs/research/ai-evaluation.md`.

## Milestone 2 — the capabilities (prompts in `src/server/ai/prompts/*`, expert-level, locale-aware uz/ru/en)
- **Creative Director** (`creative_review`): context builder (project, brief + brand identity + criteria, design state,
  deterministic diff vs parent via `diffStates`, asset manifest parts with names, library fabric ids/names, open notes,
  previous decisions, viewer role/locale) + the version's rendered views as `-i` images. Output `creativeReviewSchema`.
  Validate references (part ids ∈ manifest, fabric ids ∈ catalog, patch applies cleanly to the state and passes
  `designStateSchema`); dropped items recorded in the run. Always labelled "visual review — not manufacturing/fit
  validation"; physical-validation points go to `outOfScope`. Proposals → `ai_proposals`; accept = a new version
  through the platform's `createVersion` with `origin: "ai_proposal"`, author = the accepting human, AI credited as a
  tool; reject is recorded. Observations can be turned into pinned notes (anchor at the part) on request.
- **Project Architect** (`project_plan`): brief text + brand identity → `projectPlanSchema`; validate (task deps
  reference existing keys, no cycles, weights normalised to 100). Human edits then publishes (UI in atelier-uipub).
- **Talent Intelligence** (`talent_match`): brief + candidates' visible evidence (from the platform's talent search)
  → `talentMatchSchema`; drop any reason whose evidence ids do not belong to that candidate; never rank people you
  were not given; explain method.
- **Change note** (`change_note`): narrate a deterministic diff into an editable design-note draft (fast, low effort).
- Research and propose 1–2 more AI capabilities with genuine value (e.g. collection consistency across pieces,
  brief-compliance checklist before submission) — implement only if strong and cheap; document in the research doc.

## Milestone 3 — AI-native UI (`src/features/ai/**`, using `src/ui` primitives + tokens + `src/icons`)
Research first (real pages): shadcn AI Elements (+ the 2026-10 changelog), elements.ai-sdk.dev, assistant-ui (+ Tool
UI) → `docs/research/ai-interface-patterns.md` + reference-map rows; adopt patterns, not their default look.
Components (props/callbacks only; uiws/uipub place them):
- `CreativeDirectorPanel`: context chips (exactly what the AI sees), focus question composer, run timeline with real
  steps, criteria scores, observations (click → fly to part / create note), **proposal cards with "Preview in 3D"**
  (calls back with the patched state so the viewport renders it), Accept (creates attributed version) / Reject,
  out-of-scope list, disclaimer, dropped-items transparency, error/unavailable states.
- `ProjectArchitectPlan`: editable structured plan (roles, milestones, tasks with dependencies, criteria weights),
  regenerate with instructions, approve.
- `TalentRecommendations`: ranked people with claims → evidence chips linking to evidence; shortlist is a human action.
- `ChangeNoteSuggestion`: inline in the save-version dialog.
Tests: validators, schema conversion, the runner against a fake codex script (fixtures for success, schema failure,
timeout, cancel), reference validation. Log decisions `D-ai-<n>`.
