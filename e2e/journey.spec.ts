/**
 * The complete MVP journey (ux brief §17), through the interface, as one connected experience, on desktop and on a phone.
 * Every step is recorded with pass/fail, elapsed time, the number of interactions (clicks, taps, fills, key presses) and a
 * note on HOW it was done, and the walk continues past a failed step where it can. The run fails if any step fails.
 *
 * Steps prefer the UX v3 entry points (a global Create → the garment builder at /create) and fall back to the paths that
 * existed before (Studio → project → New piece), so the same spec measures before and after. Steps with no UI at all
 * fail with the reason; nothing is faked through the API (the API is only used to CHECK what the UI did).
 *
 *   QA_SERVER=prod npx playwright test e2e/journey.spec.ts                 (desktop + @mobile projects)
 *   QA_JOURNEY_OUT=.sessions/qa/journey-after.json …                         (results file; default .sessions/qa/journey.json)
 */
import { appendFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import type { Locator, Page, BrowserContext } from "@playwright/test";
import type { VersionDetail, VersionSummary } from "../src/contracts/domain";
import { DEMO } from "../src/seed/content";
import { test, expect } from "./support/test";
import { needs } from "./support/features";
import { BASE_URL, ORIGIN_HEADERS, requiresMutations } from "./support/env";
import { apiAs, json } from "./support/api";
import { installRenderProbe } from "./support/render-probe";
import { FRESH, apiFor, inviteAndAccept, signInWithForm, signUp, type FreshUser } from "./support/fresh";

const h = (id: string) => id.replace(/^u-/, "");
const DESIGNER = h(DEMO.designer);
const AD = h(DEMO.artDirector);
const OUT = path.resolve(process.env.QA_JOURNEY_OUT ?? ".sessions/qa/journey.json");

/** QA_FRESH=1: a new designer and art director (no demo persona, no story data). Set per journey run. */
let freshDesigner: FreshUser | null = null;
let freshDirector: FreshUser | null = null;
const designerApi = () => (freshDesigner ? apiFor(freshDesigner) : apiAs(DESIGNER));
const directorApi = () => (freshDirector ? apiFor(freshDirector) : apiAs(AD));

/** Phones: the design builder's sticky canvas covers the top; tap a control in the band below it. */
async function tapIn(page: Page, target: Locator) {
  if ((page.viewportSize()?.width ?? 1440) >= 600) return target.click();
  await target.evaluate((el) => {
    el.scrollIntoView({ block: "nearest", inline: "center", behavior: "instant" });
    const canvas = document.querySelector("main section.sticky");
    const below = canvas ? canvas.getBoundingClientRect().bottom : 0;
    window.scrollBy({ top: el.getBoundingClientRect().top - below - 24, behavior: "instant" });
  });
  await page.waitForTimeout(400);
  const box = (await target.boundingBox())!;
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
}

type Step = { n: number; name: string; ok: boolean; ms: number; interactions: number; how: string };

class Journey {
  steps: Step[] = [];
  interactions = 0;
  constructor(readonly device: string) {}
  async step(n: number, name: string, fn: () => Promise<string>): Promise<boolean> {
    const before = this.interactions;
    const started = Date.now();
    let ok = true;
    let how = "";
    try {
      how = await fn();
    } catch (err) {
      ok = false;
      how = (err instanceof Error ? err.message : String(err)).split("\n")[0].slice(0, 220);
    }
    this.steps.push({ n, name, ok, ms: Date.now() - started, interactions: this.interactions - before, how });
    return ok;
  }
  /** Counted user actions. */
  async click(l: Locator) {
    this.interactions++;
    await l.click();
  }
  async fill(l: Locator, v: string) {
    this.interactions++;
    await l.fill(v);
  }
  async press(page: Page, key: string) {
    this.interactions++;
    await page.keyboard.press(key);
  }
}

/** The first of several candidate locators that is visible within the timeout (null if none). */
async function firstVisible(candidates: Locator[], timeout = 4000): Promise<Locator | null> {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    for (const c of candidates) if (await c.first().isVisible().catch(() => false)) return c.first();
    await new Promise((r) => setTimeout(r, 150));
  }
  return null;
}

async function signInIfAsked(page: Page, j: Journey, handle = DESIGNER) {
  if (!/\/signin/.test(page.url())) return false;
  if (freshDesigner) {
    j.interactions += 3; // email, password, Sign in
    await signInWithForm(page, freshDesigner);
    return true;
  }
  const card = await firstVisible([page.getByRole("button", { name: /^Enter as Nilufar/ }), page.getByRole("button", { name: new RegExp(`Enter as .*${handle}`, "i") })], 8000);
  if (!card) throw new Error("sign-in page without a demo card for the designer");
  await j.click(card);
  await page.waitForURL((u) => !/\/signin/.test(u.pathname), { timeout: 30_000 });
  return true;
}

async function viewportReady(page: Page) {
  const viewport = page.getByRole("region", { name: "3D viewport" });
  await expect(viewport.locator("canvas")).toBeVisible({ timeout: 60_000 });
  await expect(viewport.getByRole("status")).toHaveCount(0, { timeout: 60_000 });
  return viewport;
}

async function versionsOf(designId: string): Promise<VersionSummary[]> {
  const api = await designerApi();
  const list = await json<VersionSummary[] | { versions: VersionSummary[] }>(await api.get(`/api/designs/${designId}/versions`));
  await api.dispose();
  return Array.isArray(list) ? list : list.versions;
}

/** Choose a part and a colour in the studio, desktop or phone; returns the colour chosen. */
async function changeColour(page: Page, j: Journey, part: string, avoid: string[]): Promise<string> {
  // the part: the desktop Parts list, or (phones) the bottom bar's Edit sheet
  const grid = page.getByRole("grid", { name: "Parts" });
  if (await grid.isVisible().catch(() => false)) {
    await j.click(grid.getByRole("row", { name: part }));
    const editTab = page.getByRole("tab", { name: "Edit", exact: true });
    if ((await editTab.isVisible().catch(() => false)) && (await editTab.getAttribute("aria-selected")) !== "true") await j.click(editTab);
  } else {
    const edit = await firstVisible([page.getByRole("navigation", { name: "Studio tools" }).getByRole("button", { name: "Edit", exact: true })], 3000);
    if (!edit) throw new Error(`no way to select the ${part} part on this screen`);
    await j.click(edit);
    const chip = await firstVisible([page.getByRole("dialog").getByRole("group", { name: "Parts" }).getByRole("button", { name: part, exact: true })], 5000);
    if (!chip) throw new Error(`the Edit sheet does not offer the ${part} part`);
    await j.click(chip);
  }
  // UX v3: the Colour rail (a listbox of named colours)
  const rail = page.getByRole("listbox", { name: "Colour", exact: true }).last();
  if (await rail.isVisible().catch(() => false)) {
    const options = await rail.getByRole("option").evaluateAll((els) => els.map((e) => ({ name: (e.getAttribute("aria-label") || e.textContent || "").trim(), selected: e.getAttribute("aria-selected") === "true" })));
    const pick = options.find((o) => !o.selected && o.name && !avoid.includes(o.name));
    if (!pick) throw new Error("no other colour to choose");
    await j.click(rail.getByRole("option", { name: pick.name, exact: true }));
    const close = page.getByRole("dialog").getByRole("button", { name: "Close" });
    if (await close.isVisible().catch(() => false)) await j.click(close);
    return pick.name;
  }
  // before UX v3: swatch buttons in a "Swatches…" group
  const swatches = page.getByRole("group", { name: /^Swatches/ }).getByRole("button");
  if (!(await firstVisible([swatches]))) throw new Error("no colour choices after selecting the part");
  const names = await swatches.evaluateAll((els) => els.map((e) => ({ name: e.getAttribute("aria-label") || e.textContent?.trim() || "", pressed: e.getAttribute("aria-pressed") === "true" })));
  const pick = names.find((s) => !s.pressed && s.name && !avoid.includes(s.name));
  if (!pick) throw new Error("no other colour to choose");
  await j.click(page.getByRole("group", { name: /^Swatches/ }).getByRole("button", { name: pick.name, exact: true }));
  return pick.name;
}

async function saveVersion(page: Page, j: Journey, note: string): Promise<number> {
  const save = await firstVisible([page.getByRole("button", { name: "Save version", exact: true }), page.getByRole("button", { name: /^Save( version)?$/ })], 8000);
  if (!save) throw new Error("no Save version control on this screen");
  await expect(save, "Save is enabled after a change").toBeEnabled({ timeout: 10_000 });
  await j.click(save);
  // the save dialog by name ("Save V{n} · …"): on phones the Edit sheet may still be closing
  const dialog = page.getByRole("dialog", { name: /^Save V\d+/ });
  await expect(dialog).toBeVisible();
  const noteBox = await firstVisible([dialog.getByLabel("Design note"), dialog.getByRole("textbox").first()], 3000);
  if (noteBox) await j.fill(noteBox, note);
  const confirm = await firstVisible([dialog.getByRole("button", { name: /^Save V\d+$/ }), dialog.getByRole("button", { name: /^Save/ })]);
  if (!confirm) throw new Error("no confirm button in the save dialog");
  const n = Number(/V(\d+)/.exec((await confirm.innerText()) || "")?.[1] ?? 0);
  await j.click(confirm);
  await expect(dialog).toBeHidden({ timeout: 60_000 });
  return n;
}

async function journey(page: Page, context: BrowserContext, browserNew: () => Promise<BrowserContext>, device: string) {
  const j = new Journey(device);
  const pieceName = `QA journey ${device} ${Date.now().toString(36)}`;
  const approvalNote = `Approved (run ${Math.random().toString(36).slice(2, 8)}): reads well from across the room.`;
  const pieceRe = new RegExp(pieceName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  let designId = "";
  let projectId: string = DEMO.project;
  let projectTitle = /Concrete & Clay/;
  let chosen: { part: string; colour: string } | null = null;
  const savedNumbers: number[] = [];
  let reviewId = "";
  const firstCta: string[] = [];

  await installRenderProbe(page);

  await j.step(1, "Open ATELIER 3D", async () => {
    const res = await page.goto("/");
    expect(res?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    return `landing 200, h1 "${(await page.getByRole("heading", { level: 1 }).first().innerText()).replace(/\s+/g, " ").slice(0, 40)}"`;
  });

  await j.step(2, "Understand the product (proxy: a garment-creation entry in the first screen)", async () => {
    await page.waitForLoadState("networkidle");
    const ctas = await page.evaluate(() =>
      [...document.querySelectorAll("a[href], button")]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && r.top < innerHeight && r.bottom > 0 && getComputedStyle(el).visibility !== "hidden";
        })
        .map((el) => (el.getAttribute("aria-label") || el.textContent || "").trim().replace(/\s+/g, " "))
        .filter(Boolean),
    );
    firstCta.push(...ctas);
    const create = ctas.filter((t) => /\bcreate\b|start (a |your )?(garment|piece)|design a garment|new piece/i.test(t));
    if (!create.length) throw new Error(`no garment-creation entry in the first screen; visible: ${ctas.slice(0, 12).join(" · ")}`);
    return `first screen offers: ${create.slice(0, 3).join(" · ")}`;
  });

  let path3 = "";
  await j.step(3, "Start creating a garment", async () => {
    // UX v3: a global Create (header, or the centre of the phone bottom bar) → Garment → /create
    const create = await firstVisible([page.getByRole("button", { name: /^Create$/ }), page.getByRole("link", { name: /^Create$/ }), page.getByRole("link", { name: /create a garment|start (a |your )?garment|design a garment/i })], 2500);
    if (create) {
      await j.click(create);
      const garment = await firstVisible([page.getByRole("menuitem", { name: /^Create a design/ }), page.getByRole("menuitem", { name: /^Garment/ }), page.getByRole("link", { name: /^Garment/ })], 2000);
      if (garment) await j.click(garment);
      await page.waitForURL(/\/create/, { timeout: 30_000 });
      path3 = "builder";
      return `via the visible Create entry → ${new URL(page.url()).pathname}`;
    }
    // The builder exists but nothing visible leads to it: measure the rest of the walk, but this step fails.
    const builder = await page.request.get("/create");
    if (builder.status() === 200) {
      await page.goto("/create");
      path3 = "builder";
      throw new Error("no visible Create entry: /create reached only by typing the URL");
    }
    // before UX v3: Enter Studio → sign in → the project → New piece
    const enter = await firstVisible([page.getByRole("link", { name: /^Enter Studio$/ }), page.getByRole("link", { name: /^Sign in$/ })]);
    if (!enter) throw new Error("no way into the studio from the landing page");
    await j.click(enter);
    await page.waitForLoadState("networkidle");
    if (!(await signInIfAsked(page, j))) {
      // the signed-out studio is a page of its own with a Sign in action
      const signIn = await firstVisible([page.getByRole("main").getByRole("link", { name: /^Sign in/ }), page.getByRole("main").getByRole("button", { name: /^Sign in/ }), page.getByRole("link", { name: /^Sign in$/ })], 5000);
      if (signIn) {
        await j.click(signIn);
        await page.waitForURL(/\/signin/, { timeout: 30_000 });
        await signInIfAsked(page, j);
      }
    }
    if (!/\/studio/.test(page.url())) {
      const studio = await firstVisible([page.getByRole("link", { name: /^(Studio|Projects)$/ })], 3000);
      if (studio) await j.click(studio);
      else await page.goto("/studio");
    }
    const project = await firstVisible([page.getByRole("link", { name: /Concrete & Clay/ })], 10_000);
    if (!project) throw new Error("the studio does not list the project");
    await j.click(project);
    await page.waitForURL(/\/projects\//);
    const newPiece = await firstVisible([page.getByRole("button", { name: "New piece" })], 10_000);
    if (!newPiece) throw new Error("the project page offers no New piece");
    await j.click(newPiece);
    await expect(page.getByRole("dialog", { name: "Start a new piece" })).toBeVisible();
    path3 = "dialog";
    return "no global Create: Enter Studio → sign in → Studio → project → New piece dialog";
  });

  let fabric = "";
  await j.step(4, "Select the garment type", async () => {
    if (path3 === "builder") {
      // FDS (D-023): /create is the design builder: a garment type, then its shape on the flat/3D
      await page.waitForLoadState("networkidle");
      const type = await firstVisible([page.getByRole("button", { name: /^Shirt\b/ })], 8000);
      if (type) {
        path3 = "design";
        await tapIn(page, type);
        j.interactions++;
        const tools = page.getByRole("radiogroup", { name: "Design tools" });
        for (let i = 0; i < 20 && !(await tools.isVisible().catch(() => false)); i++) {
          const next = page.getByRole("button", { name: "Next: Design", exact: true });
          if (await next.isVisible().catch(() => false)) {
            await tapIn(page, next).catch(() => {});
            if (i === 0) j.interactions++;
          }
          await page.waitForTimeout(700);
        }
        await expect(tools).toBeVisible();
        return "design builder: Shirt → Next: Design";
      }
      const card = await firstVisible([page.getByRole("button", { name: /Checked button-down shirt/ })], 15_000);
      if (!card) throw new Error("the builder shows no shirt card");
      await j.click(card);
      await expect(card).toHaveAttribute("aria-pressed", "true");
      const next = await firstVisible([page.getByRole("button", { name: "Next: Style" })], 5000);
      if (!next) throw new Error("no Next: Style");
      await j.click(next);
      return "builder: Checked button-down shirt card → Next: Style";
    }
    if (path3 !== "dialog") throw new Error("blocked: creation was not started");
    const dialog = page.getByRole("dialog", { name: "Start a new piece" });
    await j.fill(dialog.getByRole("textbox", { name: "Name" }), pieceName);
    await j.click(dialog.getByRole("grid", { name: "From the library" }).getByRole("row", { name: /shirt/i }));
    return "New piece dialog: name + library row (a text list, no visual cards)";
  });

  await j.step(5, "Configure supported garment details (a region)", async () => {
    if (path3 === "design") {
      await tapIn(page, page.getByRole("radiogroup", { name: "Parts" }).getByRole("radio", { name: "Sleeves", exact: true }));
      await tapIn(page, page.getByRole("group", { name: "Sleeve length: quick picks" }).getByRole("button", { name: /^Short\b/ }));
      j.interactions += 2;
      return "design builder: Sleeves → Short (22 cm), a real change of shape";
    }
    if (path3 !== "builder") throw new Error("not available: the New piece dialog takes a name, category and garment only");
    const region = page.getByRole("group", { name: "Part" }).getByRole("button", { name: "Collar", exact: true });
    await expect(region).toBeVisible({ timeout: 15_000 });
    await j.click(region);
    await expect(region).toHaveAttribute("aria-pressed", "true");
    return "builder: the Collar region";
  });

  await j.step(6, "Select materials and colours", async () => {
    if (path3 === "design") {
      await tapIn(page, page.getByRole("radiogroup", { name: "Design tools" }).getByRole("radio", { name: "Fabric" }));
      await tapIn(page, page.getByRole("group", { name: "Region" }).getByRole("button", { name: "Whole garment" }));
      await tapIn(page, page.getByRole("listbox", { name: "Fabric" }).getByRole("option", { name: "Light indigo denim" }));
      await tapIn(page, page.getByRole("listbox", { name: "Colour" }).getByRole("option", { name: "Indigo", exact: true }));
      j.interactions += 4;
      fabric = "Light indigo denim";
      chosen = { part: "Body", colour: "Indigo" };
      return "design builder: whole garment → Light indigo denim, Indigo";
    }
    if (path3 !== "builder") throw new Error("not available before the piece exists (fabric and colour live only in the studio)");
    // fabrics and colours: options in listboxes "Fabric" and "Colour" (earlier: buttons in groups)
    const fabricList = (await page.getByRole("listbox", { name: "Fabric" }).count()) ? page.getByRole("listbox", { name: "Fabric" }) : page.getByRole("group", { name: "Fabric" });
    const fabricRole = (await page.getByRole("listbox", { name: "Fabric" }).count()) ? "option" : "button";
    const items = await fabricList.getByRole(fabricRole).evaluateAll((els) =>
      els.map((e) => ({ name: (e.getAttribute("aria-label") || e.textContent || "").trim(), selected: e.getAttribute("aria-selected") === "true" || e.getAttribute("aria-pressed") === "true" })),
    );
    for (const f of items.filter((x) => !x.selected && x.name)) {
      await j.click(fabricList.getByRole(fabricRole, { name: f.name, exact: true }));
      if (await page.getByText("This fabric is printed").isVisible().catch(() => false)) continue;
      fabric = f.name;
      break;
    }
    if (!fabric) throw new Error("no plain fabric to choose");
    const colourList = (await page.getByRole("listbox", { name: "Colour" }).count()) ? page.getByRole("listbox", { name: "Colour" }) : page.getByRole("group", { name: "Colour" });
    const colourRole = (await page.getByRole("listbox", { name: "Colour" }).count()) ? "option" : "button";
    const colours = await colourList.getByRole(colourRole).evaluateAll((els) =>
      els.map((e, i) => ({
        i,
        name: (e.getAttribute("aria-label") || (e as HTMLElement).title || e.textContent || "").trim(),
        selected: e.getAttribute("aria-selected") === "true" || e.getAttribute("aria-pressed") === "true",
        disabled: e.getAttribute("aria-disabled") === "true" || (e as HTMLButtonElement).disabled === true,
      })),
    );
    const pick = colours.find((c) => !c.selected && !c.disabled && c.name !== "Custom colour");
    if (!pick) throw new Error("no colour to choose for this fabric");
    await j.click(colourList.getByRole(colourRole).nth(pick.i));
    chosen = { part: "Collar", colour: pick.name };
    const next = await firstVisible([page.getByRole("button", { name: "Next: Save" })], 5000);
    if (!next) throw new Error("no Next: Save");
    await j.click(next);
    return `builder: Collar → ${fabric}, ${pick.name || "a colour option WITHOUT an accessible name"}`;
  });

  await j.step(7, "Create the 3D garment", async () => {
    if (path3 === "design") {
      await tapIn(page, page.getByRole("button", { name: "Next: Save", exact: true }));
      j.interactions++;
      const signIn = await firstVisible([page.getByRole("link", { name: /^Sign in to save/ })], 2500);
      if (signIn) {
        await j.click(signIn);
        await page.waitForURL(/\/signin/, { timeout: 30_000 });
        await signInIfAsked(page, j);
        await page.waitForURL(/\/create/, { timeout: 30_000 });
        await page.waitForLoadState("networkidle");
        const again = await firstVisible([page.getByRole("button", { name: "Next: Save", exact: true })], 3000);
        if (again) await tapIn(page, again);
      }
      const nameBox = await firstVisible([page.getByRole("textbox", { name: "Name" })], 15_000);
      if (!nameBox) throw new Error("no Name field on the Save stage");
      await j.fill(nameBox, pieceName);
      const projectBtn = await firstVisible([page.getByRole("button", { name: /Project$/ })], 5000);
      if (projectBtn) {
        await tapIn(page, projectBtn);
        j.interactions++;
        if (freshDesigner) {
          await tapIn(page, page.getByRole("option", { name: "New project" }));
          j.interactions++;
          const projectName = await firstVisible([page.getByRole("textbox", { name: "Project name" })], 5000);
          const title = `QA journey project ${Date.now().toString(36)}`;
          if (projectName) await j.fill(projectName, title);
          projectTitle = new RegExp(title);
        } else {
          await tapIn(page, page.getByRole("option", { name: /Concrete & Clay/ }));
          j.interactions++;
        }
      }
      await tapIn(page, page.getByRole("button", { name: "Create 3D garment", exact: true }));
      j.interactions++;
    } else if (path3 === "builder") {
      const signIn = await firstVisible([page.getByRole("link", { name: "Sign in to save" })], 2500);
      if (signIn) {
        await j.click(signIn);
        await page.waitForURL(/\/signin/, { timeout: 30_000 });
        await signInIfAsked(page, j);
        await page.waitForURL(/\/create/, { timeout: 30_000 });
        const toSave = await firstVisible([page.getByRole("button", { name: "Next: Save" })], 3000);
        if (toSave) await j.click(toSave);
      }
      const nameBox = await firstVisible([page.getByRole("textbox", { name: "Name" })], 15_000);
      if (!nameBox) throw new Error("no Name field on the Save stage");
      await j.fill(nameBox, pieceName);
      const project = await firstVisible([page.getByRole("button", { name: /Project/ })], 5000);
      if (project) {
        await j.click(project);
        const option = await firstVisible([page.getByRole("option", { name: /Concrete & Clay/ })], 5000);
        if (!option) throw new Error("the story project is not offered on the Save stage");
        await j.click(option);
      }
      const createBtn = await firstVisible([page.getByRole("button", { name: "Create the 3D piece" })], 5000);
      if (!createBtn) throw new Error("no Create the 3D piece button");
      await j.click(createBtn);
    } else if (path3 === "dialog") {
      await j.click(page.getByRole("dialog", { name: "Start a new piece" }).getByRole("button", { name: "Create piece" }));
    } else {
      throw new Error("blocked: creation was not started");
    }
    await page.waitForURL(/\/atelier\//, { timeout: 60_000 }).catch(() => {});
    if (!/\/atelier\//.test(page.url())) throw new Error(`created, but did not open the piece (now at ${new URL(page.url()).pathname})`);
    const m = /\/projects\/([^/]+)\/atelier\/([^/?#]+)/.exec(new URL(page.url()).pathname)!;
    projectId = m[1];
    designId = m[2];
    return `${path3}: created ${designId} in ${projectId}`;
  });

  await j.step(8, "Open the same garment in the studio", async () => {
    if (!designId) throw new Error("blocked: no piece was created");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(pieceName, { timeout: 30_000 });
    const phoneNote = await page.getByText(/built for larger screens/i).isVisible().catch(() => false);
    if (phoneNote) return "opens, but view-only on this screen (\"built for larger screens\")";
    await viewportReady(page);
    if (path3 === "design") {
      const api = await designerApi();
      const versions = await versionsOf(designId);
      if (versions.length !== 1) throw new Error(`expected exactly V1 after creation, found ${versions.length}`);
      const v1 = await json<VersionDetail>(await api.get(`/api/versions/${versions[0].id}`));
      await api.dispose();
      const spec = (v1.state as { garment?: { type: string; sleeve: { length: number } } }).garment;
      const denim = Object.entries(v1.state.parts).filter(([id, o]) => /-(body|sleeves)$/.test(id) && o.material === "denim" && o.color === "#253455").length;
      if (spec?.type !== "shirt" || spec.sleeve.length !== 22 || denim < 2) throw new Error(`V1 is not what was designed: ${JSON.stringify(spec)?.slice(0, 120)}, ${denim} regions in denim`);
      return `opens in the studio; V1 = the designed shirt (sleeve 22 cm, body + sleeves in denim · indigo)`;
    }
    if (chosen && fabric) {
      // V1 is what was built: the studio's own parts list shows the collar's fabric and colour
      const collarRow = page.getByRole("grid", { name: "Parts" }).getByRole("row", { name: "Collar" });
      if (await collarRow.isVisible().catch(() => false)) {
        await expect(collarRow).toContainText(fabric);
        if (chosen.colour) await expect(collarRow).toContainText(chosen.colour);
        return `opens in the studio; V1 collar = ${fabric}${chosen.colour ? ` · ${chosen.colour}` : " (colour unnamed in the builder, not compared)"}, exactly as built`;
      }
      const versions = await versionsOf(designId);
      if (versions.length !== 1) throw new Error(`expected exactly V1 after creation, found ${versions.length} versions`);
      return `opens in the studio (V1 only; collar checked via the API is not shown on this screen)`;
    }
    return "the piece opens in the studio with the 3D garment";
  });

  await j.step(9, "Interact with the garment", async () => {
    if (!designId) throw new Error("blocked: no piece");
    const viewport = page.getByRole("region", { name: "3D viewport" });
    if (!(await viewport.locator("canvas").isVisible().catch(() => false))) throw new Error("no 3D viewport on this screen");
    const box = (await viewport.locator("canvas").boundingBox())!;
    const before = await page.evaluate(() => window.__qaDraws ?? 0);
    j.interactions++;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    for (let i = 0; i < 10; i++) await page.mouse.move(box.x + box.width / 2 + i * 12, box.y + box.height / 2, { steps: 2 });
    await page.mouse.up();
    const after = await page.evaluate(() => window.__qaDraws ?? 0);
    if (after <= before) throw new Error("the garment did not respond to an orbit drag");
    return `orbit drag rendered ${after - before} draw calls`;
  });

  await j.step(10, "Modify a supported property", async () => {
    if (!designId) throw new Error("blocked: no piece");
    const colour = await changeColour(page, j, "Body", chosen ? [chosen.colour] : []);
    chosen = { part: "Body", colour };
    return `Body → ${colour}`;
  });

  await j.step(11, "Save the design", async () => {
    if (!designId) throw new Error("blocked: no piece");
    const before = (await versionsOf(designId)).length;
    const n = await saveVersion(page, j, "QA journey: body colour.");
    await expect.poll(async () => (await versionsOf(designId)).length, { timeout: 20_000 }).toBe(before + 1);
    savedNumbers.push(n);
    return `saved V${n}`;
  });

  await j.step(12, "Reopen the saved design after refreshing", async () => {
    if (!savedNumbers.length) throw new Error("blocked: nothing saved");
    await page.reload();
    const state = page.getByText(new RegExp(`(Saved as|Up to date with) V${savedNumbers.at(-1)}\\b`)).first();
    await expect(state).toBeVisible({ timeout: 60_000 });
    return `after reload: "${(await state.innerText()).trim()}"`;
  });

  await j.step(13, "Create a new version", async () => {
    if (!savedNumbers.length) throw new Error("blocked: nothing saved");
    if (!(await page.getByRole("region", { name: "3D viewport" }).locator("canvas").isVisible().catch(() => false))) await viewportReady(page);
    const colour = await changeColour(page, j, "Body", chosen ? [chosen.colour] : []);
    const n = await saveVersion(page, j, `QA journey: body to ${colour}.`);
    savedNumbers.push(n);
    return `Body → ${colour}, saved V${n}`;
  });

  await j.step(14, "Request professional review", async () => {
    if (freshDesigner && freshDirector && projectId) await inviteAndAccept(freshDesigner, freshDirector, projectId); // setup: the art director joins
    if (!savedNumbers.length) throw new Error("blocked: no version");
    let request = await firstVisible([page.getByRole("button", { name: /^Request (sign-off|review)$/ })], 6000);
    if (!request) {
      // phones: the top bar's More menu
      const more = await firstVisible([page.getByRole("button", { name: "More", exact: true })], 2000);
      if (more) {
        await j.click(more);
        request = await firstVisible([page.getByRole("menuitem", { name: /^Request (sign-off|review)$/ })], 3000);
      }
    }
    if (!request) throw new Error("no Request review control on this screen");
    await j.click(request);
    // the request dialog by name ("Request review of V{n}"): on phones a closing sheet or menu may still be in the page
    const dialog = page.getByRole("dialog", { name: /^Request (review|sign-off)/ });
    await expect(dialog).toBeVisible();
    const reviewerName = freshDirector ? new RegExp(freshDirector.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")) : /Akmal/;
    const reviewer = await firstVisible([dialog.getByRole("checkbox", { name: reviewerName }), dialog.getByRole("radio", { name: reviewerName }), dialog.getByRole("option", { name: reviewerName })], 3000);
    if (reviewer && !(await reviewer.isChecked().catch(() => false))) await j.click(reviewer);
    const submit = await firstVisible([dialog.getByRole("button", { name: /^Request (sign-off|review)$/ })]);
    if (!submit) throw new Error("no submit in the request dialog");
    await j.click(submit);
    await expect(dialog).toBeHidden({ timeout: 30_000 });
    const api = await designerApi();
    const reviews = await json<{ id: string; status: string }[] | { reviews: { id: string; status: string }[] }>(await api.get(`/api/designs/${designId}/reviews`));
    await api.dispose();
    const list = Array.isArray(reviews) ? reviews : reviews.reviews;
    const open = list.find((r) => r.status === "open" || r.status === "requested");
    if (!open) throw new Error("no open sign-off after the request");
    reviewId = open.id;
    return `sign-off ${reviewId} requested from the art director`;
  });

  await j.step(15, "Approve through an authorised account", async () => {
    if (!reviewId) throw new Error("blocked: no sign-off");
    const adContext = await browserNew();
    if (!freshDirector) await adContext.request.post(`${BASE_URL}/api/auth/demo`, { data: { handle: AD }, headers: ORIGIN_HEADERS });
    const ad = await adContext.newPage();
    if (freshDirector) {
      j.interactions += 3; // email, password, Sign in
      await ad.goto("/signin");
      await signInWithForm(ad, freshDirector);
    }
    // the reviewer finds it in the studio (Needs your attention), else by the review link
    await ad.goto("/studio");
    const link = await firstVisible([ad.getByRole("link", { name: pieceRe })], 6000);
    let how = "via the studio's attention list";
    if (link) {
      j.interactions++;
      await link.click();
    } else {
      how = "by direct link (not listed in the art director's studio)";
      await ad.goto(`/projects/${projectId}/reviews/${reviewId}`);
    }
    await ad.waitForURL(/\/reviews\//, { timeout: 30_000 });
    // wait for the sign-off form itself (the page streams in and hydrates after the navigation)
    await ad.waitForLoadState("networkidle");
    // phones: the decision sits behind a sticky "Approve or ask for changes" bar
    const decide = await firstVisible([ad.getByRole("button", { name: /^Approve or ask for changes/ })], 4000);
    if (decide && !(await ad.getByRole("button", { name: "Approve", exact: true }).isVisible().catch(() => false))) {
      j.interactions++;
      await decide.click();
    }
    await expect(ad.getByRole("button", { name: "Approve", exact: true })).toBeVisible({ timeout: 30_000 });
    await expect(ad.getByRole("textbox", { name: "Summary" })).toBeEditable({ timeout: 30_000 });
    const scores = ad.getByRole("radiogroup", { name: /^Score for / });
    const count = await scores.count();
    for (let i = 0; i < count; i++) {
      // focus + Space: works the same on desktop and inside the phone's decision sheet (the input itself is hidden)
      j.interactions++;
      const four = scores.nth(i).getByRole("radio", { name: "4 of 5" });
      await four.focus();
      await ad.keyboard.press("Space");
      await expect(four).toBeChecked();
    }
    const summary = await firstVisible([ad.getByRole("textbox", { name: "Summary" })], 3000);
    if (summary) {
      j.interactions++;
      await summary.fill(approvalNote);
    }
    j.interactions++;
    const decision = ad.waitForResponse((r) => /\/api\/reviews\/[^/]+\/decisions$/.test(r.url()) && r.request().method() === "POST", { timeout: 15_000 }).catch(() => null);
    await ad.getByRole("button", { name: "Approve", exact: true }).click();
    const posted = await decision;
    const api = await directorApi();
    let status = "";
    for (let i = 0; i < 20 && status !== "approved"; i++) {
      status = (await json<{ review: { status: string } }>(await api.get(`/api/reviews/${reviewId}`))).review.status;
      if (status !== "approved") await new Promise((r) => setTimeout(r, 500));
    }
    await api.dispose();
    if (status !== "approved")
      throw new Error(`not approved (status "${status}"; decision POST ${posted ? `${posted.status()} ${posted.url().split("/api/")[1]}` : "never sent"}; page ${new URL(ad.url()).pathname}; ${count} score groups)`);
    await adContext.close();
    return `approved at 4/5 on ${count} criteria, ${how}`;
  });

  await j.step(16, "View the resulting portfolio evidence", async () => {
    if (!reviewId) throw new Error("blocked: nothing approved");
    // the studio has its own top bar: leave it the way a person would (back to the project), then Profile
    let profile = await firstVisible([page.getByRole("link", { name: /^(Profile|Folio|View your Folio)$/ })], 1500);
    if (!profile) {
      const back = await firstVisible([page.getByRole("link", { name: /^Back to / }), page.getByRole("banner").getByRole("link", { name: projectTitle })], 2000);
      if (back) {
        await j.click(back);
        await page.waitForLoadState("networkidle");
        profile = await firstVisible([page.getByRole("link", { name: /^(Profile|Folio|View your Folio)$/ })], 4000);
      }
    }
    if (profile) await j.click(profile);
    else await page.goto(`/u/${freshDesigner ? freshDesigner.handle : DESIGNER}`);
    await page.waitForLoadState("networkidle");
    // the evidence row quotes the art director's decision; it names the project and version (not the piece)
    const row = page.getByText(approvalNote).first();
    await expect(row, "the approval is evidence on the Folio").toBeVisible({ timeout: 30_000 });
    const piecesNamed = await page.getByText(pieceRe).count();
    return `the Folio shows the approval as evidence${piecesNamed ? " with the piece's name" : " (the row names the project and V-number, not the piece)"}${profile ? "" : " · reached by URL: no Profile link in view"}`;
  });

  // results
  mkdirSync(path.dirname(OUT), { recursive: true });
  const passed = j.steps.filter((s) => s.ok).length;
  const toStudio = j.steps.filter((s) => s.n >= 3 && s.n <= 8).reduce((n, s) => n + s.interactions, 0);
  const createMs = j.steps.filter((s) => s.n >= 3 && s.n <= 7).reduce((n, s) => n + s.ms, 0);
  appendFileSync(OUT, JSON.stringify({ device, base: BASE_URL, at: new Date().toISOString(), passed, total: 16, interactionsToStudio: toStudio, createMs, steps: j.steps, firstScreen: firstCta.slice(0, 15) }) + "\n");
  test.info().annotations.push({ type: "journey", description: `${device}: ${passed}/16 steps; ${toStudio} interactions from "start creating" to the garment open in the studio; ${(createMs / 1000).toFixed(1)} s to create` });
  for (const s of j.steps) test.info().annotations.push({ type: `${s.ok ? "✓" : "✗"} ${s.n}. ${s.name}`, description: `${s.how} · ${s.interactions} interactions · ${(s.ms / 1000).toFixed(1)} s` });
  expect(j.steps.filter((s) => !s.ok).map((s) => `${s.n}. ${s.name}: ${s.how}`), `${device} journey`).toEqual([]);
}

test.describe("MVP journey (brief §17)", () => {
  test.beforeEach(() => {
    needs("workspace", "engine", "review", "folio");
    if (!FRESH) needs("demoLogin");
    requiresMutations();
  });

  test("desktop: from the landing page to portfolio evidence", async ({ page, context, browser, pageErrors }) => {
    test.setTimeout(600_000);
    pageErrors.allow(/status of 4\d\d/);
    if (FRESH) {
      freshDesigner = await signUp("designer", "designer desktop");
      freshDirector = await signUp("art_director", "director desktop");
    }
    await journey(page, context, () => browser.newContext({ baseURL: BASE_URL, viewport: { width: 1440, height: 900 } }), "desktop");
  });

  test("phone: from the landing page to portfolio evidence @mobile", async ({ page, context, browser, pageErrors }) => {
    test.setTimeout(600_000);
    pageErrors.allow(/status of 4\d\d/);
    if (FRESH) {
      freshDesigner = await signUp("designer", "designer phone");
      freshDirector = await signUp("art_director", "director phone");
    }
    await journey(page, context, () => browser.newContext({ baseURL: BASE_URL, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), "phone");
  });
});
