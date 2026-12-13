# AI-native interface patterns — research for ATELIER 3D (atelier-ai)

Sources actually read on 2026-12-13 (via WebFetch): `ui.shadcn.com/docs/ai-elements`,
`ui.shadcn.com/docs/changelog/2026-10-ai-elements`, `elements.ai-sdk.dev` (landing; the components index returned 404 and
part of the page was unreadable), `assistant-ui.com`, `assistant-ui.com/docs/tools/tool-ui`,
`assistant-ui.com/docs/tools/tool-approvals`. Licences were **not stated on the pages read** — we copy no code from them,
only interaction patterns, so no licence obligation arises; rows in `docs/reference-map.md` say "not confirmed".

## What the references offer

**shadcn AI Elements (Oct 2026)** — 21 copy-in patterns built from shadcn/ui: Chain of Thought, Chat, Checkpoint,
Confirmation, Context, File Tree, Inline Citation, Message, Model Selector, Plan, Prompt Input, Queue, Reasoning, Sources,
Stack Trace, Subagent, Suggestion, Task, Terminal, Test Results, Tool. The changelog adds **Trace** ("a list of lines for
the steps an agent takes"; statuses `running` · `error` · `pending`, a shimmer while running, nested lines, lines that
expand or open a sheet) and **Code Block**. Artifacts and response branches are *not* patterns (artifact.tsx was not
rebuilt). AI SDK Elements (elements.ai-sdk.dev) is the predecessor, deprecated end of Nov 2026.

**assistant-ui** — runtimes own the thread, stream and tools; Tool UI renders a component per tool call with
`status.type`: `running` → `requires-action` → `complete` | `incomplete` (cancelled, error, length, content-filter…).
Human-in-the-loop in three forms: a human-supplied result, an interrupt/resume, and an **approval gate**
(`respondToApproval({ approved, reason })`, options allow-once / reject-once…). Their design guidance: one job per tool
UI, stable ids, **"receipts" after a decision**, **no silent actions**.

## What we adopt, and how it changes for fashion

| Pattern (source) | Where in ATELIER | How ours differs |
|---|---|---|
| Context (AI Elements) | Context chips above every AI action | Not a token gauge: the chips list *exactly what the model will see* — brief, criteria, version + diff, parts, fabrics, open notes, sign-off decisions, rendered views (thumbnails), focus part. Previewed before a run (`POST /api/ai/context`), then frozen from the run's stored context. |
| Prompt Input (AI Elements) | Focus question composer (Creative Director); "Regenerate with instructions" (Project Architect) | No chat thread. One optional question that steers a structured review; the result is never a chat bubble. |
| Trace / Chain of Thought / Task (AI Elements 2026-10) | Run timeline in every AI component | Lines are **real system steps** persisted on the run (context → views → dispatch → reasoning → output → schema → references → persist), each with language-neutral facts (counts, seconds, tokens) rendered through ICU. A spinner only on the step that is genuinely running; failed step marked where the run stopped. We do not show the model's private reasoning text. |
| Tool UI + approval gate + receipts (assistant-ui) | Proposal cards: **Preview in 3D → Accept / Reject** | The "tool call" is a design-state patch. Preview renders the patched state in the real viewport (changed parts highlighted) before any decision. Accept creates a new, attributed version (origin "ai_proposal", the accepter is the author); the card then shows its receipt ("Accepted as V8 by …"). Reject is recorded with an optional reason. |
| Plan / Queue (AI Elements) | Project Architect | An **editable** structured plan (roles, milestones, tasks with dependencies, criteria weights) with live validation (no cycles, weights = 100) — the human approves; nothing is created from AI output directly. |
| Inline Citation / Sources (AI Elements) | Talent Intelligence | Every claim carries evidence chips that link to the Folio's evidence ledger (`/u/<handle>#evidence-<id>`); uncited claims never reach the UI (dropped server-side and listed). |
| Confirmation (AI Elements) | Accept dialog | Shows the editable design note that will be stored with the version, and the credit. |
| Suggestion (AI Elements) | Change-note draft in the save dialog | Inline, one click to use, never blocks saving. |

**Our additions, not in the references:**
- **Dropped-items transparency** — a disclosure listing what validation removed and why ("referred to a part that is not
  on this garment: p7-pocket"). Grounding is visible, not just claimed.
- **Scope label** — "Visual review — not a manufacturing or fit validation" on every Creative Director result, and an
  "Out of scope — needs a physical sample" list from the model.
- **Honest availability** — health from `codex login status` + the last usage-limit reset; "AI unavailable until 04:44"
  instead of a disabled-looking button. Runs that would certainly fail are refused before they start.
- **Test-double banner** — any run made by the e2e double is labelled "Test double — not a real AI answer".

## What we reject
- A generic chat panel or floating assistant: the brief forbids it, and our tasks have structured outputs bound to
  real objects (versions, briefs, candidates).
- Streaming prose: answers are validated JSON; partial text would show unvalidated claims. Progress is shown as real
  steps instead.
- Purple/sparkle "AI" styling: the AI marker is the verdigris token (`--a-ai`) plus an explicit "AI" label.
- Copying shadcn/AI Elements markup: their visuals are exactly the default-library look the brief forbids; behaviour
  comes from React Aria through `src/ui`.

## Component map (src/features/ai)
`CreativeDirectorPanel` (workspace, dark, ~320 px) · `ProjectArchitectPlan` (studio, light) · `TalentRecommendations`
(studio, light) · `ChangeNoteSuggestion` (save dialog) · `AiRunIndicator` (top bar) · shared: `AiRunTimeline`,
`AiContextChips`, `AiDroppedItems`, `AiUnavailable`, hooks `useAiRun` (per-run SSE with polling fallback), `useAiHealth`.

## v2 — how the redesign brief §12 maps onto these patterns (13 Dec, D-ai-13)
| §12 asks for | pattern borrowed (not the look) | ATELIER v2 |
|---|---|---|
| Soft expandable prompt composer | AI Elements `PromptInput` (auto-grow, attachments row, submit with status) | `CdComposer`: `rounded-composer` + `shadow-float`, auto-grows to 6 lines, ⌘/Ctrl+Enter, one send pill "Review V7". |
| Contextual garment attachments | AI Elements `Attachments` / assistant-ui composer attachments | The chips ARE the request: renders (`withViews`), selected part (`focusPartId`), brief (`withBrief`). Removing one changes what is sent; removed chips stay addable. |
| Material suggestions / visual alternatives | assistant-ui Tool UI: render a tool result as an interactive component, not text | `SuggestionCard`: library fabric thumbnails and swatches; alternatives on one part as a `RadioGroup` strip (keyboard arrows). Grouping is derived from the patches, never from model labels. |
| Interactive colour palettes | Tool UI "human-in-the-loop" result components | Picking a swatch while comparing re-renders the 3D preview at once. |
| Before / after previews | AI Elements `Artifact` / compare views | Compare in 3D with a Before / After toggle (live viewport render; "Before" = the version as saved). |
| Apply / reject, reversible | Tool UI approve/deny with a receipt | Apply = attributed version (one click); Undo = restore version; receipts "Applied as V8 · Undo" / "undone in V9" / "Rejected". |
| Real execution states | AI Elements `Task`/`Reasoning` status, assistant-ui running indicators | `LiveStatus`: ember dot only while queued/running, the real active step, elapsed (not announced every second), Cancel; full step list on demand. |
| Structured, short feedback | Tool UI structured result over prose | One-line observations (tone dot + ≤60-char title) with part and view chips; detail and score rationale on demand. |
