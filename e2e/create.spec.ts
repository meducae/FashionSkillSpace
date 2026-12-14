/**
 * The template builder at /create?template=1 (D-022; since D-023 /create itself is the design builder, see fds.spec.ts; ux brief §07–§08, §13 "Mobile Garment Builder"). What the journey spec does not
 * prove on its own:
 *   - V1 of the new piece is EXACTLY the state the builder showed (no default V1 fixed up later);
 *   - nothing styled is lost across the sign-in round trip;
 *   - the landing's hand-off URL carries garment, fabric and colour;
 *   - the AI colour story previews without saving, applies on Keep and Undo restores (labelled test double);
 *   - on a phone: large targets, each stage's primary action on screen, and the piece opens in the studio.
 * Writes pieces: QA server only.
 */
import type { Page } from "@playwright/test";
import type { VersionDetail, VersionSummary } from "../src/contracts/domain";
import { DEMO } from "../src/seed/content";
import { test, expect } from "./support/test";
import { needs } from "./support/features";
import { IS_QA_SERVER, requiresMutations } from "./support/env";
import { apiAs, json, signInContext } from "./support/api";

const DESIGNER = DEMO.designer.replace(/^u-/, "");
const STORE = "atelier.create.v1";
type Saved = { garmentId: string; state: { parts: Record<string, Record<string, unknown>>; accessories?: unknown[] }; title?: string; stage?: string };

const saved = (page: Page) => page.evaluate((key) => JSON.parse(window.sessionStorage.getItem(key) ?? "null") as unknown, STORE) as Promise<Saved | null>;

/** Lowercase colours so the server's canonical form compares equal. */
function canonical(parts: Record<string, Record<string, unknown>>) {
  return Object.fromEntries(
    Object.entries(parts)
      .map(([id, p]) => [id, Object.fromEntries(Object.entries(p).map(([k, v]) => [k, typeof v === "string" && v.startsWith("#") ? v.toLowerCase() : v]))] as const)
      .sort(([a], [b]) => a.localeCompare(b)),
  );
}

async function pickShirt(page: Page) {
  const card = page.getByRole("button", { name: /Checked button-down shirt/ });
  await card.click();
  await expect(card).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Next: Style" }).click();
}

/** Region → a plain fabric and a colour; returns the fabric's name. */
async function style(page: Page, region: string, skipFabric = 0) {
  await page.getByRole("group", { name: "Part" }).getByRole("button", { name: region, exact: true }).click();
  const fabrics = page.getByRole("listbox", { name: "Fabric" }).getByRole("option");
  const names = await fabrics.evaluateAll((els) => els.map((e) => ({ name: (e.getAttribute("aria-label") || e.textContent || "").trim(), selected: e.getAttribute("aria-selected") === "true" })));
  let chosen = "";
  let skipped = 0;
  for (const f of names.filter((x) => !x.selected && x.name)) {
    await page.getByRole("listbox", { name: "Fabric" }).getByRole("option", { name: f.name, exact: true }).click();
    if (await page.getByText("This fabric is printed").isVisible().catch(() => false)) continue;
    if (skipped++ < skipFabric) continue;
    chosen = f.name;
    break;
  }
  expect(chosen, `a plain fabric for ${region}`).not.toBe("");
  const colours = page.getByRole("listbox", { name: "Colour" }).getByRole("option");
  const list = await colours.evaluateAll((els) => els.map((e, i) => ({ i, selected: e.getAttribute("aria-selected") === "true", disabled: e.getAttribute("aria-disabled") === "true" })));
  const pick = list.find((c) => !c.selected && !c.disabled);
  if (pick) await colours.nth(pick.i).click();
  return chosen;
}

test.describe("template builder (/create?template=1)", () => {
  test.beforeEach(() => {
    needs("demoLogin", "workspace");
    requiresMutations();
  });

  test("V1 of the new piece is exactly what the builder showed, and it opens in the studio", async ({ page, context }) => {
    await signInContext(context, DESIGNER);
    await page.goto("/create?template=1");
    await pickShirt(page);
    const collar = await style(page, "Collar");
    const body = await style(page, "Body", 1);
    await page.getByRole("button", { name: "Next: Save" }).click();
    const name = `QA builder ${Date.now().toString(36)}`;
    await page.getByRole("textbox", { name: "Name" }).fill(name);
    await page.getByRole("button", { name: /Project/ }).click();
    await page.getByRole("option", { name: /Concrete & Clay/ }).click();
    await expect(page.getByText(/your fabrics and colours applied/i)).toBeVisible();
    const built = await saved(page);
    expect(built?.garmentId).toBe("shirt-classic");
    await page.getByRole("button", { name: "Create the 3D piece" }).click();
    await page.waitForURL(/\/atelier\//, { timeout: 60_000 });
    const designId = /\/atelier\/([^/?#]+)/.exec(page.url())![1];
    await expect(page.getByRole("heading", { level: 1 })).toContainText(name);

    const api = await apiAs(DESIGNER);
    const versions = await json<VersionSummary[]>(await api.get(`/api/designs/${designId}/versions`));
    expect(versions, "exactly one version: V1 is the configured state, not a default fixed up later").toHaveLength(1);
    const v1 = await json<VersionDetail>(await api.get(`/api/versions/${versions[0].id}`));
    await api.dispose();
    expect(canonical(v1.state.parts as Record<string, Record<string, unknown>>)).toEqual(canonical(built!.state.parts));
    expect(await saved(page), "the builder forgets the draft once the piece exists").toBeNull();
    // and the studio's own parts list says the same
    const rows = page.getByRole("grid", { name: "Parts" });
    if (await rows.isVisible().catch(() => false)) {
      await expect(rows.getByRole("row", { name: "Collar" })).toContainText(collar);
      await expect(rows.getByRole("row", { name: "Body" })).toContainText(body);
    }
    test.info().annotations.push({ type: "built", description: `Collar ${collar}, Body ${body}; V1 parts = builder state` });
  });

  test("nothing styled is lost across the sign-in round trip", async ({ page }) => {
    await page.goto("/create?template=1");
    await pickShirt(page);
    await style(page, "Collar");
    await page.getByRole("button", { name: "Next: Save" }).click();
    const before = await saved(page);
    const signIn = page.getByRole("link", { name: "Sign in to save" });
    await expect(signIn).toBeVisible();
    await expect(page.getByText("Your garment stays here while you sign in.")).toBeVisible();
    await signIn.click();
    await page.waitForURL(/\/signin/);
    await page.getByRole("button", { name: /^Enter as Nilufar/ }).click();
    await page.waitForURL(/\/create/, { timeout: 30_000 });
    const after = await saved(page);
    expect(after?.garmentId).toBe(before?.garmentId);
    expect(canonical(after!.state.parts)).toEqual(canonical(before!.state.parts));
    await expect(page.getByRole("button", { name: "Create the 3D piece" }).or(page.getByRole("button", { name: "Next: Save" })).first()).toBeVisible();
  });

  test("the landing's hand-off URL opens the builder with that garment, fabric and colour", async ({ page }) => {
    await page.goto("/create?garment=shirt-classic&fabric=linen&colour=a5533b");
    await expect.poll(async () => (await saved(page))?.garmentId ?? null, { timeout: 10_000 }).toBe("shirt-classic");
    const s = JSON.stringify((await saved(page))?.state ?? {});
    expect(s, "the fabric is applied").toContain('"linen"');
    expect(s.toLowerCase(), "the colour is applied").toContain("#a5533b");
  });

  test("an AI colour story previews without saving, applies on Keep, and Undo restores", async ({ page, context }) => {
    needs("ai");
    test.skip(!IS_QA_SERVER && !process.env.QA_LIVE_AI, "AI quota: this server uses the real AI (shared with the product); QA_LIVE_AI=1 to run");
    await signInContext(context, DESIGNER);
    await page.goto("/create?template=1");
    await pickShirt(page);
    const stories = page.getByRole("region", { name: "Colour stories" });
    await expect(stories).toBeVisible();
    const original = JSON.stringify((await saved(page))?.state.parts ?? {});
    await stories.getByRole("button", { name: /^Suggest/ }).click();
    await expect(stories.getByText(/Test double/).first(), "the double is labelled, never passed off as a real answer").toBeVisible({ timeout: 60_000 });
    const preview = stories.getByRole("button", { name: "Preview" }).first();
    await preview.click();
    await expect(stories.getByRole("button", { name: "Stop preview" }).first()).toBeVisible();
    expect(JSON.stringify((await saved(page))?.state.parts ?? {}), "a preview is not saved").toBe(original);
    await stories.getByRole("button", { name: "Keep" }).first().click();
    await expect(stories.getByText("Applied").first()).toBeVisible();
    await expect.poll(async () => JSON.stringify((await saved(page))?.state.parts ?? {})).not.toBe(original);
    await stories.getByRole("button", { name: "Undo" }).first().click();
    await expect.poll(async () => JSON.stringify((await saved(page))?.state.parts ?? {})).toBe(original);
  });

  test("on a phone: large targets, the stage's action on screen, and the piece opens in the studio @mobile", async ({ page, context }) => {
    await signInContext(context, DESIGNER);
    await page.goto("/create?template=1");
    const vh = page.viewportSize()!.height;
    const onScreen = async (name: string) => {
      const b = (await page.getByRole("button", { name }).boundingBox())!;
      expect(b.y + b.height, `"${name}" is on screen without scrolling`).toBeLessThanOrEqual(vh);
      expect(b.height, `"${name}" is at least 44 px tall`).toBeGreaterThanOrEqual(44);
    };
    const card = page.getByRole("button", { name: /Checked button-down shirt/ });
    await card.click();
    await onScreen("Next: Style");
    await page.getByRole("button", { name: "Next: Style" }).click();
    await page.getByRole("group", { name: "Part" }).getByRole("button", { name: "Collar", exact: true }).click();
    const small = await page.evaluate(() =>
      [...document.querySelectorAll('[role="listbox"] [role="option"], fieldset button, [role="group"] button')]
        .filter((e) => {
          const r = e.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && (r.width < 44 || r.height < 44);
        })
        .map((e) => `${(e.getAttribute("aria-label") || e.textContent || "").trim().slice(0, 24)} ${Math.round(e.getBoundingClientRect().width)}×${Math.round(e.getBoundingClientRect().height)}`),
    );
    test.info().annotations.push({ type: "targets under 44 px", description: small.slice(0, 12).join(" · ") || "none" });
    expect(small, "parts, fabrics and colours are comfortable to tap").toEqual([]);
    await onScreen("Next: Save");
    await page.getByRole("button", { name: "Next: Save" }).click();
    await page.getByRole("textbox", { name: "Name" }).fill(`QA phone builder ${Date.now().toString(36)}`);
    await page.getByRole("button", { name: /Project/ }).click();
    await page.getByRole("option", { name: /Concrete & Clay/ }).click();
    await onScreen("Create the 3D piece");
    await page.getByRole("button", { name: "Create the 3D piece" }).click();
    await page.waitForURL(/\/atelier\//, { timeout: 60_000 });
    await expect(page.getByText(/built for larger screens/i), "the phone studio is a real workspace now").toHaveCount(0);
  });
});
