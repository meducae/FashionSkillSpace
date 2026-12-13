<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# ATELIER 3D — rules for every session (Claude and Codex)

## Read first
1. `docs/brief/ATELIER-3D-brief.md` — the founder's brief, verbatim. It is the quality bar.
2. `docs/architecture.md` — shared decisions and the **ownership map (§10)**.
3. `src/contracts/**` — cross-session contracts (design state, assets, viewport, roles, skills, AI, realtime, DTOs).
4. `docs/decisions.md` (decision log) and `docs/brief/hackathon-materials.md` (provided research, as claims).

## Multi-session protocol
- Several sessions work in parallel in ONE working tree. Lead (Claude) session name: `fashionskillspacehackathon-b0`.
- Stay inside the paths you own (architecture §10). Never edit, reformat, move or delete another session's files.
  Need a change there? Claude sessions: `SendMessage` to the owner or the lead. Codex sessions: put the request in your final report.
- Lead-owned shared files: `package.json`, lockfile, `next.config.ts`, `tsconfig.json`, `src/app/layout.tsx`,
  `src/app/providers.tsx`, `src/i18n/**`, `src/contracts/**`, `src/lib/**`, `AGENTS.md`, `docs/architecture.md`.
- **Git: only the lead commits.** Never run `git add/commit/checkout/switch/reset/restore/stash/clean/rebase/merge/push`.
  Read-only git (`status`, `diff`, `log`, `show`) is fine.
- **Dependencies:** only via `ATELIER_SESSION=<you> scripts/dep-add.sh [--dev] pkg@version` (serialised with a lock).
  Never run plain `npm install`/`npm ci`. Log every new dependency in `docs/decisions.md` (why + licence).
- **Dev server:** your own build dir, port and data dir:
  `NEXT_DIST_DIR=.next-<you> PORT=<port> ATELIER_DATA_DIR=.data/<you> npm run dev`
  Ports: lead 3000 · uiws 3001 · uipub 3002 · platform 3003 · ai 3004 · identity 3005 · codex (run by lead) 3006 · landing 3007 · components 3008 · qa 3009 · render service 3099.
  Never run `next build` without `NEXT_DIST_DIR=.next-<you>`.
- Typecheck with `node scripts/tsc-status.mjs <your path prefixes>`: it reads the lead's shared incremental
  `tsc --watch` (one watcher instead of a full `tsc` per session; the machine is shared). Run a full `npx tsc --noEmit`
  only if it reports no watcher. Fix errors in your own paths only and tell owners about theirs.
- Decisions: append to `docs/decisions.md` as `D-<session>-<n>` (decision, why, alternatives rejected).
  Research: append rows to `docs/reference-map.md`.
- At each milestone, report to the lead: what is done, how to verify it, files touched, open issues, requests.

## Product rules (non-negotiable)
- Every visible control works. No dead buttons and no "coming soon" in primary flows. If it is not built, do not show it.
- Never fabricate AI output, contributions, achievements or metrics. Seeded records carry `isSeed` and show ONE quiet
  marker: the word "Demo" once per record in its metadata line (once per detail page in the header meta), with the
  accessible name "Demo data" (`common.demoData`) and a popover explaining it (`common.demoExplain`). No dashed badges.
- AI states reflect real system activity (architecture §6). No decorative or simulated progress.
- Every data view has loading, empty and error states. Every control is keyboard-reachable with a visible focus state.
  Respect `prefers-reduced-motion`.
- No hard-coded user-facing strings: next-intl with `messages/<locale>/<namespace>.json` for **uz, ru and en**.
  Uzbek Latin uses ʻ (U+02BB) in oʻ/gʻ and ʼ (U+02BC) for the tutuq belgisi.
- Visual identity: only ATELIER tokens from `src/styles/**`. Tailwind's default palette, radii and shadows are removed
  on purpose. No shadcn/default-library look, no emoji as icons, no purple "AI" gradients, no glassmorphism.
- Icons only from the chosen icon system (`src/icons`). Fonts only from `src/styles/fonts.ts`.
- Third-party assets: CC0 / CC-BY / MIT / Apache-2.0 / OFL (or equivalent documented licences) only. Record source,
  licence and attribution. No NC, ND or SA assets.
- Security: authorisation on every server read and write (`src/server/authz.ts`), zod validation on every input,
  Origin check on mutations, no secrets in client code or logs. Private projects stay private.

## Stack notes
- Next 16.5 App Router, React 19.3, TypeScript strict. **Read `node_modules/next/dist/docs/` before using a Next API.**
  `cacheComponents` is OFF (decisions D-004). Route types: `npx next typegen`.
- 3D: three 0.187, @react-three/fiber 9, drei 10 in `src/three` (client-only; consumers load it with
  `next/dynamic(..., { ssr: false })`). glTF processing: glTF-Transform 4 + gltf-validator (server).
- Data: better-sqlite3 + drizzle-orm 0.45 in `src/server/db`; files under `$ATELIER_DATA_DIR` (default `./storage`).
- Behaviour/a11y: `react-aria-components`. Panels: `react-resizable-panels`. Motion: `motion` for ALL animation incl. the landing scroll (no GSAP — licence, D-015).
- i18n: `next-intl` (no locale routing). Server: `getTranslations("ns")`; client: `useTranslations("ns")`.
- Tests: `npm test` (Vitest, `*.test.ts` next to the code), `npm run e2e` (Playwright, `e2e/`).
- npm 11 blocks dependency install scripts; better-sqlite3, sharp and esbuild work from prebuilt binaries.
  Do not approve install scripts without the lead.
