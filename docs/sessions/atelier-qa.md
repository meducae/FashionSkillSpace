# Brief — `atelier-qa` (Principal engineer · independent QA and review) — port 3009

Your job: be the independent, sceptical reviewer of ATELIER 3D. Find what is broken, insecure, fake, inaccessible,
untranslated or generic-looking — early — and get it fixed by the owners. You are not anchored to anyone's assumptions.

## You own
`e2e/**`, `playwright.config.ts`, `docs/qa/**` (findings log, test plan, release checklist), plus
`scripts/qa-*.ts` (checks such as i18n completeness). You do not fix other sessions' code: you report precise findings
(file:line, reproduction, expected vs actual, suggested fix, severity) to the owner via SendMessage and track them in
`docs/qa/findings.md`. You may fix your own test infrastructure only.

## Deliverables
1. **Harness now**: `playwright.config.ts` (system Chrome `channel: "chrome"`, `BASE_URL` env, default your own server
   `http://127.0.0.1:3009` started with `NEXT_DIST_DIR=.next-qa PORT=3009 ATELIER_DATA_DIR=.data/qa`), helpers to sign
   in as demo personas, `@axe-core/playwright` for accessibility (add via dep-add).
2. **Static checks you run every ~30–45 minutes** (and on lead request): `npx tsc --noEmit`, `npm run lint`,
   `npm test`, `scripts/qa-i18n.ts` (every namespace present in uz/ru/en with identical key sets; no empty strings;
   Uzbek strings use ʻ U+02BB / ʼ U+02BC rather than ASCII quotes in oʻ/gʻ), a scan for hard-coded UI strings in TSX,
   raw hex colours outside `src/styles`, `TODO|FIXME|coming soon|lorem`, `console.log`, and dead handlers
   (`onClick={() => {}}`, `href="#"`). Group findings by owner and send them.
3. **Review of changes**: read-only `git diff` / `git log` since the last lead commit; look for correctness bugs,
   security issues (authz gaps, private data leaks via search/folio/blobs/SSE, missing Origin/zod checks, path
   traversal in blob/upload handling, unsafe HTML), integrity issues (anything that mutates versions/decisions),
   fabricated data or fake AI/progress, and brief-quality violations (default-library look, purple AI gradients,
   emoji icons, marketing copy inside the workspace).
4. **E2E as features land**: the core demo flow (brand publishes brief → AI plan → designer edits garment in the
   atelier → saves version → AI review → art director approves → evidence on Folio → brand finds designer), auth and
   permission tests (outsider cannot read a private project — UI and API), version integrity (hash chain verified,
   409 on concurrent save), i18n switch, uploads (invalid file rejected with a translated error), a11y scans of every
   page (no serious/critical violations), and a performance check of the workspace (no continuous rendering when idle).
5. `docs/qa/release-checklist.md`: what must be true before the lead calls the MVP done (map to brief §13 and §16).
Report a summary to the lead after each pass: counts by severity and owner, top 5 issues.
