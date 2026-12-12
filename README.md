# ATELIER 3D

**Create. Collaborate. Prove. Get hired.**

ATELIER 3D is a collaborative 3D atelier and professional ecosystem for fashion — "GitHub for fashion", rebuilt
around how fashion teams actually work: pieces with hash-chained immutable versions, alternatives instead of
branches, art-director sign-off instead of merges, notes pinned on the garment, AI that critiques against the
brand brief, and a Folio where every skill is backed by reviewer-verified evidence.

- Brief: [`docs/brief/ATELIER-3D-brief.md`](docs/brief/ATELIER-3D-brief.md)
- Architecture: [`docs/architecture.md`](docs/architecture.md) · Decisions: [`docs/decisions.md`](docs/decisions.md)

## Run locally

Requirements: Node ≥ 26, macOS with the Codex CLI signed in (AI features use the local Codex bridge).

```bash
npm install
npm run db:migrate && npm run db:seed   # creates ./storage with demo data (clearly labelled)
npm run dev                             # http://localhost:3000
```

| Script | Purpose |
|---|---|
| `npm run dev` / `build` / `start` | Next.js |
| `npm run typecheck` · `npm run lint` · `npm test` | TypeScript · ESLint · Vitest |
| `npm run e2e` | Playwright end-to-end tests |

> Status: under active construction. See `docs/decisions.md` for what is built and why.
