/**
 * Asset upload validation (brief §13: "Asset upload validation"; architecture §5). A real GLB is accepted, inspected
 * and served only to people who can see the project. Anything else is rejected with a stable error code that has
 * a translated message in uz, ru and en. Writes data: runs only against the QA server.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import type { APIRequestContext } from "@playwright/test";
import type { AssetDTO } from "../src/contracts/domain";
import { buildDevFixtureGlb } from "../src/server/seed/dev-fixture";
import { test, expect } from "./support/test";
import { needs } from "./support/features";
import { requiresMutations } from "./support/env";
import { apiAs, errorCode, findProject, json, newApi, type ProjectFixture } from "./support/api";

const ROOT = path.resolve(__dirname, "..");
const errorsIn = (locale: string) =>
  JSON.parse(readFileSync(path.join(ROOT, `messages/${locale}/errors.json`), "utf8")) as Record<string, unknown>;

let fx: ProjectFixture;
let owner: APIRequestContext;

function upload(api: APIRequestContext, projectId: string, bytes: Uint8Array | Buffer, name = "piece.glb", kind = "garment") {
  return api.post(`/api/projects/${projectId}/assets`, {
    multipart: { file: { name, mimeType: "model/gltf-binary", buffer: Buffer.from(bytes) }, kind, name: "QA upload" },
  });
}

/** The code must be a real, translated message in every locale (the UI shows t(`errors.${code}`)). */
function expectTranslated(code: string | undefined) {
  expect(code, "error code").toBeTruthy();
  const texts = ["en", "ru", "uz"].map((l) => errorsIn(l)[code!]);
  for (const [i, t] of texts.entries()) expect(typeof t === "string" && t.length > 0, `errors.${code} missing in ${["en", "ru", "uz"][i]}`).toBe(true);
  expect(new Set(texts).size, `errors.${code} is not translated (same text in every locale)`).toBe(3);
}

test.describe("uploads · garment assets", () => {
  test.beforeAll(async () => {
    needs("demoLogin", "projectsApi", "uploads");
    requiresMutations();
    fx = await findProject("private");
    owner = await apiAs(fx.member.user.handle);
  });
  test.afterAll(async () => owner?.dispose());

  test("a valid GLB is accepted, inspected and served to the project only", async () => {
    const asset = await json<AssetDTO>(await upload(owner, fx.project.id, await buildDevFixtureGlb()), 201);
    expect(asset.kind).toBe("garment");
    expect(asset.manifest.parts.length).toBeGreaterThan(0);
    expect(asset.manifest.validation.errors).toBe(0);
    expect(asset.blobHash).toMatch(/^[a-f0-9]{64}$/);
    expect(asset.license, "a user upload is the user's own work").toBeNull();

    const listed = await json<AssetDTO[]>(await owner.get(`/api/projects/${fx.project.id}/assets`));
    expect(listed.map((a) => a.id)).toContain(asset.id);

    const served = await owner.get(`/api/blobs/${asset.blobHash}`);
    expect(served.status()).toBe(200);
    expect(served.headers()["content-type"]).toBe("model/gltf-binary");
    // The fixture is also the seed's library dress, so its blob may be public; privacy of project-only files is
    // covered by privacy.spec.ts (unique upload).
  });

  const rejections: { name: string; bytes: () => Uint8Array; codes: RegExp; status: number[] }[] = [
    { name: "a text file named .glb", bytes: () => new TextEncoder().encode("this is not a 3D file\n".repeat(20)), codes: /^asset_not_gltf$/, status: [422] },
    {
      name: "a corrupt GLB (valid magic, garbage chunks)",
      bytes: () => {
        const b = new Uint8Array(4096);
        b.set([0x67, 0x6c, 0x54, 0x46, 2, 0, 0, 0]); // "glTF" v2
        new DataView(b.buffer).setUint32(8, 4096, true);
        for (let i = 12; i < b.length; i++) b[i] = (i * 31) % 251;
        return b;
      },
      codes: /^asset_(invalid_gltf|not_gltf)$/,
      status: [422],
    },
  ];

  for (const r of rejections) {
    test(`rejects ${r.name} with a translated error`, async () => {
      const res = await upload(owner, fx.project.id, r.bytes());
      expect(r.status, `${r.name} → ${res.status()} ${(await res.text()).slice(0, 200)}`).toContain(res.status());
      const code = await errorCode(res);
      expect(code).toMatch(r.codes);
      expectTranslated(code);
    });
  }

  test("rejects an oversized file before reading it all", async () => {
    const big = Buffer.alloc(61 * 1024 * 1024, 7);
    const started = Date.now();
    const res = await upload(owner, fx.project.id, big);
    expect([413], `oversized → ${res.status()}`).toContain(res.status());
    const code = await errorCode(res);
    expect(code).toMatch(/^(payload_too_large|asset_too_large)$/);
    expectTranslated(code);
    expect(Date.now() - started, "the limit should stop the read early").toBeLessThan(30_000);
  });

  test("rejects an unknown asset kind", async () => {
    const res = await upload(owner, fx.project.id, await buildDevFixtureGlb(), "piece.glb", "spaceship");
    expect(res.status()).toBe(422);
    const code = await errorCode(res);
    expect(code).toBe("asset_kind_invalid");
    expectTranslated(code);
  });

  test("outsiders and anonymous visitors cannot upload", async () => {
    const outsider = await apiAs(fx.outsider.user.handle);
    const anon = await newApi();
    const glb = await buildDevFixtureGlb();
    expect((await upload(outsider, fx.project.id, glb)).status(), "outsider").toBe(404);
    expect((await upload(anon, fx.project.id, glb)).status(), "anonymous").toBe(401);
    await Promise.all([outsider.dispose(), anon.dispose()]);
  });
});
