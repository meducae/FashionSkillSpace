# ATELIER 3D — API reference (platform)

Owner: atelier-platform. Inputs are the zod schemas in `src/contracts/api.ts` (client-importable); outputs are DTOs from
`src/contracts/domain.ts` unless noted. Every non-2xx JSON body is `ApiError` → `{ error: { code, message, details? } }`;
UI text for codes lives in `messages/<locale>/errors.json` (AI codes: `messages/<locale>/ai.json → errors.<code>`).

**Rules for every endpoint**
- Mutations: `Origin` must be this server (or `Sec-Fetch-Site: same-origin`; non-browser clients without both are
  allowed), JSON bodies `application/json` ≤ 1 MB (state-carrying bodies ≤ 256 KB + overhead), session cookie
  `atelier_session` (httpOnly, SameSite=Lax).
- Malformed ids/hashes in the URL → **400 `invalid_id`** before any lookup. Missing **or invisible** resources → **404
  `not_found`** (same response; no existence oracle). Anonymous mutation → 401 `unauthenticated`; visible but not
  allowed → 403 `forbidden` with `details.capability`.

## Server queries (RSC) — `import { … } from "@/server/queries"`
All read the viewer themselves; `null` = not found / not visible.
`getViewer` · `isDemoLoginEnabled` · `listDemoPersonas` · `searchUsers({q,role,limit})` · `getUserByHandle` ·
`getProjectDetail(id)` · `listMyProjects()` · `listVisibleProjects({limit,publicOnly})` · `listProjectDesigns(id)` ·
`listProjectActivity(id,limit)` · `listProjectCredits(id)` → `ProjectCredit[]` · `listProjectReviews(id,{status})` ·
`listProjectLineHeads(id)` → `VersionDetail[]` (line board) · `listProjectAssets(id)` · `listProjectInvitations(id)` ·
`getDesign(id)` → `DesignDetail` (summary + `baseAsset: AssetDTO` with manifest + `assets` + `viewerCapabilities`) ·
`listDesignVersions(id)` (all lanes, oldest→newest) · `getVersionDetail(id)` · `compareVersions(fromId,toId)` ·
`getDraft(designId,alternativeId)` → `DraftDTO|null` · `listDesignNotes(id)` (threads) · `listDesignReviews(id)` ·
`getReview(id)` → `{ review, evidence }` · `listLibraryAssets(kind?)` → `LibraryAssetDTO[]` ·
`listBriefs({status,brandIds,role,limit})` · `getBrief(id)` · `listBriefTeams(id)` → `{ projects, hiddenCount }` ·
`listSubmissions(briefId)` · `listShortlist(briefId)` · `listBrands()` → `BrandListItem[]` · `getBrandBySlug(slug)` ·
`listMyHouseBriefs()` · `getFolio(handle)` · `getEvidence(id)` · `listEvidenceForUsers(ids)` ·
`listTalent({role,skill,minBand,q,limit})` · `listPublicPieces({category,brandId,userId,limit})` ·
`listMyReviews({as:"reviewer"|"requester",status})` · `listMyInvitations(status?)` ·
`getAttention()` → `AttentionDTO` (changes requested on my work, my sign-off queue, open notes / fit notes, invitations) ·
`listMyOpenFeedback()` → `{ reviews, notes }`.

**Evidence DTOs** carry `redacted` (project/version/statement hidden when the viewer cannot open the project; verifier,
`verifierOrg`, skills, criteria scores, weight, date and a published brief stay), `verifierOrg` (the house or school the
verifier acted for) and `weightFactors` {tier, credibility, outcome, scope, recency, repeat, critique} — the exact factors
of `weight` (D-011/D-012/D-016), for explaining every number in the UI.

## Auth
| Method & path | Body | 2xx |
|---|---|---|
| POST `/api/auth/signin` | `signInInput` | `{ viewer }` + cookie · 401 `invalid_credentials` · 429 `rate_limited` (`Retry-After`) |
| POST `/api/auth/signup` | `signUpInput` | 201 `{ viewer }` + cookie · 409 `email_taken` / `handle_taken` |
| POST `/api/auth/signout` | — | 204 |
| GET `/api/auth/demo` | — | `{ enabled, personas: DemoPersonaDTO[] }` |
| POST `/api/auth/demo` | `demoSignInInput` `{handle}` | `{ viewer }` + cookie · 403 `demo_disabled` · 404 |
| GET `/api/me` · PATCH `/api/me` | `updateProfileInput` | `{ viewer }` |

## Projects & people
| | | |
|---|---|---|
| GET `/api/projects?can=` | `myProjectsQuery` (`can` = comma list of capabilities) | `ProjectSummary[]` (mine; with `can`, only projects where I hold every listed capability right now: the garment builder uses `can=design.create,design.edit`, which drops archived projects and ones I can't configure pieces in) · 400 unknown capability |
| POST `/api/projects` | `createProjectInput` | 201 `ProjectDetail` (brief projects get the brief's plan as milestones/tasks) · 422 `role_restricted` (brand_rep needs a house, mentor an education partner) |
| GET · PATCH `/api/projects/:id` | `updateProjectInput` | `ProjectDetail` |
| GET `/api/projects/:id/activity?limit=` | — | `ActivityDTO[]` (`summary` = user content; compose sentences from `verb`) |
| GET · POST `/api/projects/:id/invitations` | `inviteMemberInput` | `InvitationDTO[]` · 201 `InvitationDTO` |
| POST `/api/invitations/:id/{accept|decline|withdraw}` | — | `InvitationDTO` |
| PATCH · DELETE `/api/projects/:id/members/:userId` | `updateMemberInput` | 204 |
| PATCH `/api/tasks/:id` | `updateTaskInput` | 204 |
| GET `/api/users/search?q=&role=` | — | `UserSummary[]` (signed in) |
| GET `/api/users/:handle/folio` | — | `FolioDTO` |

## Designs, versions, alternatives, drafts
| | | |
|---|---|---|
| GET · POST `/api/projects/:id/designs` | `createDesignInput` (+ optional `state`: the garment builder's configured garment, D-022) | `DesignSummary[]` · 201 `DesignDetail`: V1 origin `import`, either the template default or exactly `state`, crediting the creator (`designer`, else their own role) with `create.credit` in their language · 422 `state_invalid` (contract issues with `path`, or `details.field: "base"` for another garment) · 422 `reference_invalid` (`details.field`: `base` stale file · `parts` + `partIds` · `fabrics` + `materials` · `accessories` + `assetId`) · 413 `state_too_large` · 403 `capability_field` (changes over the template need the same role capabilities as an edit) · nothing is written when refused |
| POST `/api/projects/:id/garments` | `createGarmentDesignInput` (title, `spec`: GarmentSpec, `look`: parts by REGION name, accessories, presentation) | 201 `CreatedGarmentDesign` { projectId, designId, versionId, asset: GarmentAssetDTO }: src/garment builds the GLB, the asset pipeline stores it (reused for the same spec in the same project), V1 = { base, garment: spec, parts mapped region → part id, accessories, presentation }, creator credited with `create.creditDesign` in their language · 422 `garment_incompatible` { issues } · 400 `invalid_input` (schema, or { field: "look.parts", regions } for parts the spec doesn't make) · 422 `reference_invalid` (fabrics, accessories) · 403 (needs `design.create`) · 429 `rate_limited` + Retry-After (30 NEW bases per 10 min per person, shared with garment-assets; reusing a spec's base is free) · 500 `garment_build_failed` |
| POST `/api/projects/:id/garment-assets` | `buildGarmentAssetInput` { spec, designId? } (with designId, a NEW base is named "<piece title> · V<next>"; 404 unless the piece is in this project; a reused base keeps its first name) | `GarmentAssetDTO` { asset: AssetDTO, regions: region → part id read from the processed manifest BY NAME }: the base for a changed spec (studio Edit design), built once per spec per project · 422 `garment_incompatible` · 403 (needs `design.edit`) · 429 `rate_limited` (shared limit, above) · 500 `garment_build_failed`. Saving a version whose spec changed needs `design.edit` (garment) + `asset.import` (base): designers and 3D artists |
| GET `/api/designs/:id` | — | `DesignDetail` |
| GET · POST `/api/designs/:id/versions` | `createVersionInput` | `VersionSummary[]` · 201 `VersionSummary` · **409 `version_conflict` `{details:{headVersionId, head}}`** · 403 `capability_field` `{details:{scope,capability}}` · 422 `note_required` / `no_changes` / `reference_invalid` / `state_invalid` / `credit_invalid` |
| GET `/api/versions/:id` | — | `VersionDetail` (`changes` vs parent, `integrity` re-verified) |
| GET `/api/versions/compare?from=&to=` | — | `{ from, to, changes }` |
| POST `/api/versions/:id/restore` | `restoreVersionInput` | 201 `VersionSummary` (new version, origin `restore`) |
| POST `/api/versions/:id/previews` | `attachPreviewsInput` | `VersionSummary` · 409 `preview_exists` (previews are append-only) |
| POST `/api/designs/:id/alternatives` | `createAlternativeInput` | 201 `AlternativeSummary` |
| POST `/api/alternatives/:id/adopt` | `adoptAlternativeInput` | 201 `VersionSummary` (line version, origin `adopt`; needs `alternative.adopt`) |
| POST `/api/alternatives/:id/archive` | — | `AlternativeSummary` |
| POST `/api/designs/:id/garment` | multipart `file`, `alternativeId`, `parentVersionId`, `note?` | 201 `GarmentUpdateDTO` (version = `VersionDetail`; parts carried/dropped/added/removed; `notesNeedingRepin`) · 409 `version_conflict` · `asset_*` · needs `design.version` + `asset.import` (D-020) |
| GET · PUT · DELETE `/api/designs/:id/drafts/:alternativeId` | `saveDraftInput` | `{ draft }` · `{ updatedAt }` · 204 |

Concurrency: `parentVersionId` must equal the lane head (`headVersionId ?? forkedFromVersionId`). Field rules: part
changes need `design.edit`; accessories `look.compose|design.edit`; presentation `scene.present|design.edit`; base
garment `asset.import`.

## Notes & sign-off
| | | |
|---|---|---|
| GET · POST `/api/designs/:id/notes` | `createNoteInput` (`kind: note|fit`, `anchor`, `parentId` for replies) | `NoteDTO[]` · 201 `NoteDTO` |
| POST `/api/notes/:id/{resolve|reopen}` | — | `NoteDTO` |
| PATCH `/api/notes/:id/anchor` | `repinNoteInput` | `NoteDTO` (re-pin, clears `needsRepin`; author or `note.resolve`; 422 `note_invalid` if the part is not on the lane's garment) |
| GET · POST `/api/designs/:id/reviews` | `requestReviewInput` | `ReviewDTO[]` · 201 `ReviewDTO` · 409 `review_exists` (one open sign-off per version) · 422 `reviewer_invalid` |
| GET `/api/reviews/:id` | — | `{ review, evidence: EvidenceDTO[] }` |
| POST `/api/reviews/:id/decisions` | `decideReviewInput` | 201 `{ review, evidence }` — approval records D-012/D-014 evidence |
| POST `/api/reviews/:id/withdraw` | — | `ReviewDTO` |

## Assets, uploads, blobs, library
| | | |
|---|---|---|
| GET · POST `/api/projects/:id/assets` | multipart `file`, `kind`, `name?`, `category?` | `AssetDTO[]` · 201 `AssetDTO` · 4xx `asset_*` (`details.pipelineCode`) |
| POST `/api/projects/:id/uploads` | raw PNG/WebP/JPEG body ≤ 8 MB | 201 `{ hash, width, height, contentType }` |
| GET/HEAD `/api/blobs/:sha256` | — | bytes (verified), `ETag`, `Cache-Control: private, max-age=31536000, immutable`, 304 |
| GET `/api/library?kind=` | — | `LibraryAssetDTO[]` (public library with blob hashes) |
| GET `/api/pieces?category=&brandId=&userId=` | — | `PublicPieceDTO[]` |

## Briefs, submissions, talent
| | | |
|---|---|---|
| GET · POST `/api/briefs` | `briefDraftInput` | `BriefDTO[]` · 201 `BriefDTO` (draft) |
| GET · PATCH `/api/briefs/:id` | `updateBriefInput` | `BriefDTO` |
| POST `/api/briefs/:id/publish` | `publishBriefInput` | `BriefDTO` (open; roles/criteria/deliverables from the plan) · 422 `ai_run_invalid` |
| POST `/api/briefs/:id/status` | `briefStatusInput` | `BriefDTO` |
| GET `/api/briefs/:id/teams` | — | `{ projects, hiddenCount }` |
| GET · POST `/api/briefs/:id/submissions` | `submitToBriefInput` | `SubmissionDTO[]` · 201 `SubmissionDTO` |
| POST `/api/submissions/:id/decision` | `decideSubmissionInput` | `{ submission, evidenceIds }` · 403 `conflict_of_interest` (own work in the submission) |
| GET · POST · DELETE `/api/briefs/:id/shortlist(?userId=)` | `shortlistAddInput` | `ShortlistEntryDTO[]` · 201 · 204 |
| POST `/api/briefs/:id/invitations` | `briefInvitationInput` | 201 `InvitationDTO` |
| GET `/api/talent?role=&skill=&minBand=&q=` | — | `TalentCardDTO[]` |
| GET `/api/brands` | — | `BrandListItem[]` |

## Proof of Skill
| | | |
|---|---|---|
| POST `/api/portfolio` | `publishPortfolioInput` | 201 `PortfolioItemDTO` · 403 `portfolio_project_private` / `portfolio_not_allowed` / `not_credited` |
| PATCH · DELETE `/api/portfolio/:id` | `updatePortfolioInput` | `PortfolioItemDTO` · 204 |
| POST `/api/portfolio/order` | `reorderPortfolioInput` | 204 |
| POST `/api/mentor-verifications` | `mentorVerificationInput` | 201 `{ evidence }` |
| GET `/api/evidence/:id` | — | `EvidenceDTO` (redacted when its project is not visible) |

## Realtime
`GET /api/projects/:id/events?designId=&versionId=` — SSE (`src/contracts/realtime.ts`), members join presence;
`POST /api/projects/:id/presence` (`presenceInput`) moves the viewer's location. Client: `useProjectEvents` in
`src/client/use-project-events.ts`. Caps: 8 streams per user, 200 anonymous per project, 2000 total (429).

## Typed client and scripts
- Client components: `import { api, ApiRequestError, isApiError, blobUrl } from "@/client/api"` (every endpoint above).
- Scripts (e.g. preview rendering): `attachPreviewImages(ctx, versionId, [{ view, bytes }])` in
  `src/server/services/assets.ts`; `ctx = { db: getDb(), blobs: getBlobStore(), now: () => new Date(), publish: () => {} }`.
- Database: `npm run db:migrate` · `npm run db:seed` (idempotent logical reset; product content once
  `public/library/catalog.json` exists, otherwise the dev content) · dev servers apply new migrations automatically.
