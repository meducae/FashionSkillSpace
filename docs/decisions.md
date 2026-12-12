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
