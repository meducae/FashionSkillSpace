/**
 * Sign-off integrity (architecture §3–§4; brief §04 "art director approvals"): nobody approves their own work, only
 * people with review.decide sign off, an approval scores every criterion, and a decided review is closed.
 * Writes data: QA server only.
 */
import type { APIRequestContext } from "@playwright/test";
import type { ReviewDTO, VersionDetail, VersionSummary } from "../src/contracts/domain";
import { test, expect } from "./support/test";
import { needs } from "./support/features";
import { requiresMutations } from "./support/env";
import { apiAs, errorCode, findProject, json, listPersonas, newApi, type Persona, type ProjectFixture } from "./support/api";

test.describe.configure({ mode: "serial" });

let fx: ProjectFixture;
let designer: Persona;
let director: Persona;
let designerApi: APIRequestContext;
let directorApi: APIRequestContext;
let review: ReviewDTO;

test.beforeAll(async () => {
  needs("demoLogin", "projectsApi", "versionsApi", "review");
  requiresMutations();
  const anon = await newApi();
  const personas = await listPersonas(anon);
  await anon.dispose();
  fx = await findProject("brief");
  const byId = (id: string) => personas.find((p) => p.user.id === id);
  const memberWith = (role: string) => fx.project.members.find((m) => m.roles.includes(role as never) && byId(m.user.id));
  designer = byId(memberWith("designer")!.user.id)!;
  director = byId(memberWith("art_director")!.user.id)!;
  designerApi = await apiAs(designer.user.handle);
  directorApi = await apiAs(director.user.handle);

  // A fresh version to review.
  const versions = await json<VersionSummary[]>(await designerApi.get(`/api/designs/${fx.design.id}/versions`));
  const head = versions.filter((v) => v.alternativeId === fx.head.alternativeId).at(-1)!;
  const detail = await json<VersionDetail>(await designerApi.get(`/api/versions/${head.id}`));
  const state = structuredClone(detail.state);
  state.presentation.exposure = state.presentation.exposure === 1.75 ? 1.8 : 1.75;
  const saved = await json<VersionSummary>(
    await designerApi.post(`/api/designs/${fx.design.id}/versions`, {
      data: { alternativeId: head.alternativeId, parentVersionId: head.id, state, note: "QA: review integrity", credits: [] },
    }),
    201,
  );
  review = await json<ReviewDTO>(
    await designerApi.post(`/api/designs/${fx.design.id}/reviews`, {
      data: { versionId: saved.id, title: "QA: review integrity", message: "", reviewerIds: [director.user.id] },
    }),
    201,
  );
});
test.afterAll(async () => Promise.all([designerApi?.dispose(), directorApi?.dispose()]));

const scoresFor = (r: ReviewDTO, score = 4) => r.criteria.map((c) => ({ criterionId: c.id, score }));

test("nobody can name themselves as their own reviewer", async () => {
  const versions = await json<VersionSummary[]>(await designerApi.get(`/api/designs/${fx.design.id}/versions`));
  const res = await designerApi.post(`/api/designs/${fx.design.id}/reviews`, {
    data: { versionId: versions.at(-1)!.id, title: "QA: self review", message: "", reviewerIds: [designer.user.id] },
  });
  expect([409, 422], `self-review request → ${res.status()}`).toContain(res.status());
  expect(await errorCode(res)).toMatch(/^(reviewer_invalid|review_exists)$/);
});

test("a designer cannot sign off (no review.decide), not even someone else's request", async () => {
  const res = await designerApi.post(`/api/reviews/${review.id}/decisions`, {
    data: { decision: "approve", criteriaScores: scoresFor(review), summary: "QA: designer approving" },
  });
  expect([403]).toContain(res.status());
  expect(await errorCode(res)).toMatch(/^(forbidden|review_self_approval)$/);
});

test("an approval must score every criterion of the brief", async () => {
  test.skip(review.criteria.length < 2, "needs a brief with at least two criteria");
  const res = await directorApi.post(`/api/reviews/${review.id}/decisions`, {
    data: { decision: "approve", criteriaScores: scoresFor(review).slice(1), summary: "QA: partial scores" },
  });
  expect(res.status()).toBe(422);
  expect(await errorCode(res)).toBe("criteria_invalid");
});

test("the art director approves; the review is then closed to further decisions", async () => {
  const ok = await directorApi.post(`/api/reviews/${review.id}/decisions`, {
    data: { decision: "approve", criteriaScores: scoresFor(review), summary: "QA: approved" },
  });
  expect(ok.status(), await ok.text()).toBeLessThan(300);
  const again = await directorApi.post(`/api/reviews/${review.id}/decisions`, {
    data: { decision: "request_changes", criteriaScores: scoresFor(review, 2), summary: "QA: changing my mind" },
  });
  expect(again.status()).toBe(409);
  expect(await errorCode(again)).toBe("review_closed");
});
