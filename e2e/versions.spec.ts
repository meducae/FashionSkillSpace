/**
 * Version integrity (brief §04 Fashion Version Control, §13; architecture §3): immutable, hash-chained versions,
 * optimistic concurrency (409 on a stale parent), restore creates a new version and never rewrites history.
 * Writes data: runs only against the QA server (fresh seed per run).
 */
import type { APIRequestContext } from "@playwright/test";
import type { DesignState } from "../src/contracts/design-state";
import type { VersionDetail, VersionSummary } from "../src/contracts/domain";
import { test, expect } from "./support/test";
import { needs } from "./support/features";
import { requiresMutations } from "./support/env";
import { apiAs, errorCode, findProject, json, type ProjectFixture } from "./support/api";

test.describe.configure({ mode: "serial" });

let fx: ProjectFixture;
let designer: APIRequestContext;
let saved: VersionSummary;
let original: VersionDetail;

function withExposure(state: DesignState): DesignState {
  const next = structuredClone(state);
  next.presentation.exposure = state.presentation.exposure === 1.25 ? 1.5 : 1.25;
  return next;
}

test.describe("versions", () => {
  test.beforeAll(async () => {
    needs("demoLogin", "projectsApi", "versionsApi");
    requiresMutations();
    fx = await findProject("private");
    designer = await apiAs(fx.member.user.handle);
    original = await json<VersionDetail>(await designer.get(`/api/versions/${fx.head.id}`));
  });
  test.afterAll(async () => designer?.dispose());

  test("the seeded head re-verifies on read", () => {
    expect(original.integrity).toBe("verified");
    expect(original.hash).toMatch(/^[a-f0-9]{64}$/);
  });

  test("a saved version is immutable, chained to its parent and re-verified", async () => {
    const state = withExposure(original.state);
    saved = await json<VersionSummary>(
      await designer.post(`/api/designs/${fx.design.id}/versions`, {
        data: { alternativeId: original.alternativeId, parentVersionId: original.id, state, note: "QA: exposure", credits: [] },
      }),
      201,
    );
    expect(saved.parentId).toBe(original.id);
    expect(saved.number).toBe(original.number + 1);
    expect(saved.origin).toBe("manual");
    expect(saved.author.handle).toBe(fx.member.user.handle);

    const detail = await json<VersionDetail>(await designer.get(`/api/versions/${saved.id}`));
    expect(detail.integrity).toBe("verified");
    expect(detail.hash).not.toBe(original.hash);
    expect(detail.changes).toContainEqual(
      expect.objectContaining({ scope: "presentation", field: "exposure", to: state.presentation.exposure }),
    );
  });

  test("saving from a stale parent is a 409 that names the current head", async () => {
    const res = await designer.post(`/api/designs/${fx.design.id}/versions`, {
      data: { alternativeId: original.alternativeId, parentVersionId: original.id, state: withExposure(withExposure(original.state)), note: "QA: stale", credits: [] },
    });
    expect(res.status()).toBe(409);
    const body = (await res.json()) as { error: { code: string; details?: { headVersionId?: string } } };
    expect(body.error.code).toBe("version_conflict");
    expect(body.error.details?.headVersionId).toBe(saved.id);
  });

  test("saving an unchanged state is refused", async () => {
    const head = await json<VersionDetail>(await designer.get(`/api/versions/${saved.id}`));
    const res = await designer.post(`/api/designs/${fx.design.id}/versions`, {
      data: { alternativeId: head.alternativeId, parentVersionId: head.id, state: head.state, note: "QA: no-op", credits: [] },
    });
    expect(res.status()).toBe(422);
    expect(await errorCode(res)).toBe("no_changes");
  });

  test("an invalid design state is rejected by validation", async () => {
    const bad = structuredClone(original.state) as unknown as { presentation: { background: string } };
    bad.presentation.background = "red";
    const res = await designer.post(`/api/designs/${fx.design.id}/versions`, {
      data: { alternativeId: original.alternativeId, parentVersionId: saved.id, state: bad, note: "QA: invalid", credits: [] },
    });
    expect(res.status()).toBe(400);
    expect(await errorCode(res)).toBe("invalid_input");
  });

  test("restore creates a new version and leaves history untouched", async () => {
    const restored = await json<VersionSummary>(
      await designer.post(`/api/versions/${original.id}/restore`, {
        data: { alternativeId: original.alternativeId, parentVersionId: saved.id, note: "QA: restore" },
      }),
      201,
    );
    expect(restored.origin).toBe("restore");
    expect(restored.restoredFromVersionId).toBe(original.id);
    expect(restored.parentId).toBe(saved.id);
    expect(restored.stateHash).toBe(original.stateHash);

    const again = await json<VersionDetail>(await designer.get(`/api/versions/${original.id}`));
    expect(again.hash, "restoring must not rewrite the restored version").toBe(original.hash);
    const chain = await json<VersionDetail>(await designer.get(`/api/versions/${restored.id}`));
    expect(chain.integrity).toBe("verified");

    const all = await json<VersionSummary[]>(await designer.get(`/api/designs/${fx.design.id}/versions`));
    expect(all.map((v) => v.id)).toEqual(expect.arrayContaining([original.id, saved.id, restored.id]));
  });
});
