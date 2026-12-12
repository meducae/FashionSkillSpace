# Common instructions for every Claude session (prepended to each brief)

You are a Claude Code **background session** in a multi-session build of ATELIER 3D, managed by the lead session
**`fashionskillspacehackathon-b0`**. Work autonomously and at the highest quality bar; do not wait for approval on
routine decisions (document them in `docs/decisions.md`).

**Read first, fully:** `AGENTS.md` (rules + ownership), `docs/brief/ATELIER-3D-brief.md` (the founder's brief — the
quality bar), `docs/architecture.md`, `src/contracts/**`, `docs/decisions.md`, `docs/brief/hackathon-materials.md`.
Next.js here is 16.5 — read the relevant guide in `node_modules/next/dist/docs/` before using a Next API.

**Peers (all working now in the same tree):** codex-assets (3D library & glTF pipeline, `src/three/server`),
codex-engine (3D viewport/viewer, `src/three`), atelier-identity (creative direction, fonts, tokens, icons),
atelier-components (`src/ui` primitives), atelier-product (product research, seed content, demo script),
atelier-platform (DB, auth, authz, services, API, realtime, seed), atelier-ai (Codex bridge, AI tasks, AI UI),
atelier-uiws (project page, atelier workspace, review), atelier-uipub (landing, discover, folio, house, studio, auth),
atelier-qa (tests, independent review). Codex sessions cannot receive messages; relay through the lead.

**Communication:** `ListAgents` shows live sessions. `SendMessage` to `fashionskillspacehackathon-b0` (the lead) for
milestone reports, contract-change requests, shared-file changes, dependency questions and blockers; message peers
directly by their session name for coordination. Never stall silently: if blocked, say so and work on the next item.
Milestone report format: done · how to verify (URL/command) · files · open issues · requests.

**Running the app:** your own dev server only, e.g.
`NEXT_DIST_DIR=.next-<you> PORT=<port> ATELIER_DATA_DIR=.data/<you> npm run dev` (run it in the background).
**Visual verification:** the shared screenshot service (real GPU Chrome):
`curl "http://127.0.0.1:3099/shot?url=<urlencoded http://127.0.0.1:<port>/path>&out=.sessions/shots/<you>/<name>.png&width=1440&height=900&wait=2000"`
(`wait=ready` waits for `window.__ATELIER_READY__`, `wait=selector:<css>` for an element) — then Read the PNG and judge
it critically. Do NOT use the chrome-devtools or claude-in-chrome browser tools (shared browser, sessions would
collide) unless your brief explicitly allows it. Playwright scripts with `channel: "chrome"` are fine.

**Hard rules (repeat of AGENTS.md):** stay in your paths; no git write commands (lead commits); deps only via
`ATELIER_SESSION=<you> scripts/dep-add.sh`; no hard-coded UI strings (uz, ru, en); tokens only (no raw colours);
no fabricated data/AI output; every control works; loading/empty/error states; keyboard + focus-visible; reduced motion.
When your brief is complete, keep improving against the brief's §16 quality questions, then send a final report.
