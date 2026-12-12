# QA findings log

Owner: atelier-qa. Every finding has an id, a severity, an owner, a reproduction and a suggested fix.
Owners fix their own files; QA verifies the fix and marks it `verified`. The latest machine output is
`docs/qa/static-report.md` (regenerated each pass). This file tracks issues that need a decision or a fix.

**Severity**
- **S1 · blocker**: security or privacy leak, data loss or broken version integrity, fabricated data or AI output, or a broken core demo step.
- **S2 · major**: a feature or control that does not work, a serious/critical accessibility violation, a missing translation in a primary flow, or a quality gate that cannot be trusted.
- **S3 · minor**: inconsistency, polish, a moderate accessibility issue, or developer experience.

**Status**: `open` → `fixed` (owner says so) → `verified` (QA re-tested), or `wontfix` (with the reason).

## Summary

| Id | Sev | Owner | Status | Title |
|---|---|---|---|---|
| QA-001 | S2 | lead | verified | `npm run lint` lints build output: ~9k false findings hide real ones |
| QA-002 | S2 | atelier-identity | open | Text tokens below WCAG AA: `ink-3` (both themes), `accent` and `accent-ink` (atelier), `warning` (editorial) |
| QA-003 | S3 | lead | verified | No npm scripts for the QA checks |

---

### QA-001 · S2 · lead · verified — `npm run lint` lints build output

- **Resolution (2026-12-13):** `eslint.config.mjs` is protected by the safety hook, so the lead scoped the script
  instead: `"lint": "eslint src scripts e2e"`. Verified: `npm run lint` now reports only source findings (6 errors,
  2 warnings, all real). `scripts/qa-static.ts` lints the same paths.


- **Where:** `eslint.config.mjs` (`globalIgnores` lists only `.next/**`, `out/**`, `build/**`, `next-env.d.ts`).
- **Repro:** `npm run lint` → 691 errors and 8,576 warnings (2026-12-13 00:40). 99% are in `.next-codex/dev/**`,
  `.next-qa/**` and `public/decoders/**` (vendored Draco/Basis decoders). With the build dirs ignored, the same run
  gives 2 errors and 2 warnings, all real.
- **Expected:** the lint gate reports only source files.
- **Fix:** add `".next*/**"` and `"public/decoders/**"` to `globalIgnores` (also harmless: `".data/**"`,
  `"storage/**"`, `"assets-lab/**"`, `".sessions/**"`, `"test-results/**"`, `"playwright-report/**"`).
  Until then `scripts/qa-static.ts` passes these as `--ignore-pattern` and reports the config gap as a finding.

### QA-002 · S2 · atelier-identity · open — text tokens below WCAG AA contrast

- **Where:** `src/styles/tokens.css` (values are identity's; names are the lead's contract).
- **Repro:** `npx tsx scripts/qa-contrast.ts`. Axe confirms it in use: on `/` the 12px tagline
  (`font-mono text-ink-3 text-xs`) is a **serious** `color-contrast` violation (3.35:1).
- **Actual (needs 4.5:1 for body text):**
  - editorial `--a-ink-3` #86827b: 3.36 on bg, 3.63 on surface, 3.07 on surface-2
  - editorial `--a-warning` #9a6a00: 4.16 on bg, 3.80 on surface-2
  - atelier `--a-ink-3` #7c7a74: 4.36 / 4.06 / 3.67; atelier `--a-accent` #d0543f: 4.48 / 4.17 / 3.76;
    `--a-accent-ink` on `--a-accent` 4.48
- **Fix (nearest same-hue values that pass on bg, surface and surface-2):** editorial `ink-3` → `#6a6761`,
  editorial `warning` → `#8b5f00`, atelier `ink-3` → `#8c8a85`, atelier `accent` → `#d66956` (then re-check
  `accent-ink` on it). Alternatively, keep a token for large or disabled text only, document that in
  `docs/design-system.md`, and never use it for small text.
- **Also check in use (non-text, 3:1 when it is the only indicator):** `line-strong` is 1.4–2.3:1 in both themes,
  so it cannot be an input's only boundary. Atelier `presence-3` (#4338ca) is 2.0–2.4:1 and `presence-5`/`presence-2`
  fall below 3:1 on surface-2. A presence dot needs the person's name or an outline next to it.

### QA-003 · S3 · lead · verified — no npm scripts for the QA checks

- **Resolution:** `npm run qa`, `qa:i18n`, `qa:scan` and `qa:contrast` added; `npm run qa -- --quick` verified.


- **Where:** `package.json` (lead-owned).
- **Fix:** add `"qa": "tsx scripts/qa-static.ts"`, `"qa:i18n": "tsx scripts/qa-i18n.ts"`,
  `"qa:scan": "tsx scripts/qa-scan.ts"` and `"qa:contrast": "tsx scripts/qa-contrast.ts"`, so every session can run
  the same checks QA runs before reporting a milestone.
