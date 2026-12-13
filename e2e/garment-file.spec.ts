/**
 * "Update garment file" (brief §16 C10, D-020 / D-uiws-11): a designer replaces a piece's garment file. The change becomes a
 * new verified version, parts are matched (kept / new / removed), and notes whose part disappeared ask to be re-pinned.
 * Uses Jasur's side project (d-js-sb-shirt) so the demo story's main piece stays untouched in later specs.
 * Writes data: QA server only.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import type { VersionDetail, VersionSummary } from "../src/contracts/domain";
import { test, expect } from "./support/test";
import { needs } from "./support/features";
import { ORIGIN_HEADERS, requiresMutations } from "./support/env";
import { apiAs, json, listPersonas, newApi, signInContext } from "./support/api";

const ROOT = path.resolve(__dirname, "..");
const DESIGN = "d-js-sb-shirt";
const NEW_FILE = path.join(ROOT, "public/library/models/dress-midi/model.glb");
let owner = "";
let url = "";

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  needs("engine", "uploads");
  requiresMutations();
  const anon = await newApi();
  const jasur = (await listPersonas(anon)).find((p) => p.user.handle === "jasur");
  await anon.dispose();
  test.skip(!jasur, "the product seed's jasur persona is not present");
  owner = jasur!.user.handle;
  const api = await apiAs(owner);
  const res = await api.get(`/api/designs/${DESIGN}`);
  const design = res.ok() ? ((await res.json()) as { projectId: string }) : null;
  await api.dispose();
  test.skip(!design, `the seed has no ${DESIGN}`);
  url = `/projects/${design!.projectId}/atelier/${DESIGN}`;
});

async function openDialog(page: import("@playwright/test").Page) {
  await page.goto(url);
  const viewport = page.getByRole("region", { name: "3D viewport" });
  await expect(viewport.locator("canvas")).toBeVisible({ timeout: 60_000 });
  await expect(viewport.getByRole("status")).toHaveCount(0, { timeout: 60_000 });
  await page.getByRole("button", { name: "Garment file" }).click();
  await page.getByRole("button", { name: "Update garment file…" }).click();
  const dialog = page.getByRole("dialog", { name: "Update garment file" });
  await expect(dialog).toBeVisible();
  return dialog;
}

/** Discards the owner's open drafts on the design (left by the unsaved-changes test). */
async function discardDrafts() {
  const api = await apiAs(owner);
  const design = await json<{ alternatives: { id: string }[] }>(await api.get(`/api/designs/${DESIGN}`));
  for (const a of design.alternatives) {
    const res = await api.delete(`/api/designs/${DESIGN}/drafts/${a.id}`, { headers: ORIGIN_HEADERS });
    expect([200, 204, 404], `discard draft ${a.id}`).toContain(res.status());
  }
  await api.dispose();
}

async function versions(): Promise<VersionSummary[]> {
  const api = await apiAs(owner);
  const list = await json<VersionSummary[] | { versions: VersionSummary[] }>(await api.get(`/api/designs/${DESIGN}/versions`));
  await api.dispose();
  return Array.isArray(list) ? list : list.versions;
}

test("with unsaved changes, the dialog asks to save first", async ({ page, context }) => {
  await signInContext(context, owner);
  await page.goto(url);
  const viewport = page.getByRole("region", { name: "3D viewport" });
  await expect(viewport.getByRole("status")).toHaveCount(0, { timeout: 60_000 });
  const exposure = page.getByRole("slider", { name: "Exposure" });
  await exposure.focus();
  await page.keyboard.press("ArrowRight");
  await page.getByRole("button", { name: "Garment file" }).click();
  await page.getByRole("button", { name: "Update garment file…" }).click();
  const dialog = page.getByRole("dialog", { name: "Update garment file" });
  await expect(dialog.getByText(/Save or discard your changes first/)).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Save version", exact: true })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Update garment file", exact: true })).toHaveCount(0);
});

test("a file that is not glTF is refused and nothing changes", async ({ page, context, pageErrors }) => {
  pageErrors.allow(/status of 4\d\d/); // the refusal is a 4xx by design
  await signInContext(context, owner);
  await discardDrafts();
  const before = (await versions()).length;
  const dialog = await openDialog(page);
  await dialog.locator("input[type=file]").setInputFiles({ name: "garment.glb", mimeType: "model/gltf-binary", buffer: Buffer.from("not a garment") });
  await dialog.getByRole("button", { name: "Update garment file", exact: true }).click();
  await expect(dialog.getByRole("alert")).toContainText(/glTF|GLB/);
  expect((await versions()).length, "no version was created").toBe(before);
});

test("a new garment file becomes a verified version and reports the part match", async ({ page, context }) => {
  await signInContext(context, owner);
  await discardDrafts();

  const before = await versions();
  const dialog = await openDialog(page);
  await expect(dialog.getByText(/Save or discard your changes first/)).toHaveCount(0);
  await dialog.locator("input[type=file]").setInputFiles({ name: "model.glb", mimeType: "model/gltf-binary", buffer: readFileSync(NEW_FILE) });
  await dialog.getByRole("textbox", { name: "What changed in the file (optional)" }).fill("QA: midi dress block replaces the shirt block.");
  await dialog.getByRole("button", { name: "Update garment file", exact: true }).click();

  const summary = page.getByRole("status").filter({ hasText: /Garment file updated in V\d+/ });
  await expect(summary).toBeVisible({ timeout: 60_000 });
  const line = (await summary.innerText()).replace(/\s+/g, " ");
  test.info().annotations.push({ type: "update summary", description: line.slice(0, 240) });
  expect(line).toMatch(/\d+ parts? kept · \d+ new · \d+ removed/);

  const after = await versions();
  expect(after.length, "one new version").toBe(before.length + 1);
  const n = Number(/updated in V(\d+)/.exec(line)![1]);
  const created = after.find((v) => v.number === n && !before.some((b) => b.id === v.id));
  expect(created, `V${n} exists`).toBeTruthy();
  const reader = await apiAs(owner);
  const detail = await json<VersionDetail>(await reader.get(`/api/versions/${created!.id}`));
  await reader.dispose();
  expect(detail.integrity, "the new version re-verifies").toBe("verified");
  expect(detail.parentId, "chained to the previous head").toBeTruthy();
  test.info().annotations.push({ type: "new version", description: `${created!.id} V${n} origin ${detail.origin}` });

  // notes that lost their part ask to be re-pinned; re-pin one on the garment
  const repin = page.getByRole("button", { name: "Re-pin" }).first();
  if (await repin.isVisible().catch(() => false)) {
    const flagged = await page.getByText("Needs re-pin").count();
    await repin.click();
    const canvas = page.getByRole("region", { name: "3D viewport" }).locator("canvas");
    const box = (await canvas.boundingBox())!;
    const patched = page.waitForResponse((r) => /\/api\/notes\/[^/]+\/anchor$/.test(r.url()) && r.request().method() === "PATCH");
    await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.42);
    expect((await patched).status(), "PATCH /api/notes/:id/anchor").toBe(200);
    await expect(page.getByText("Needs re-pin")).toHaveCount(flagged - 1);
    test.info().annotations.push({ type: "re-pin", description: `${flagged} flagged → ${flagged - 1}` });
  } else {
    test.info().annotations.push({ type: "re-pin", description: "no notes needed re-pinning on this design" });
  }
});
