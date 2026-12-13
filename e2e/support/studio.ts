/**
 * The studio's basic edit, shared by the specs (UX v3: part → colour is the basic path; exposure is advanced and lives
 * in the collapsed "Scene" section). Works on desktop (Parts list → Edit tab → Colour) and on phones (Edit sheet → part →
 * Colour). Labels come from the messages so copy changes do not break the specs. OWNER: atelier-qa.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, type Page } from "@playwright/test";

type Messages = Record<string, Record<string, string>>;
export const WS = JSON.parse(readFileSync(path.join(__dirname, "../../messages/en/workspace.json"), "utf8")) as Messages;

/** "Saved as V{number}" (the save state once a version is saved and nothing changed since). */
export const savedAs = (n: number | string) => WS.saveState.clean.replace("{number}", String(n));

/** Select a part and choose a colour that is not its current one; returns the colour's name. */
export async function changePartColour(page: Page, part = "Body", avoid: string[] = []): Promise<string> {
  const grid = page.getByRole("grid", { name: WS.parts.title });
  if (await grid.isVisible().catch(() => false)) {
    await grid.getByRole("row", { name: part }).click();
    const editTab = page.getByRole("tab", { name: WS.tabs.inspector, exact: true });
    if ((await editTab.isVisible().catch(() => false)) && (await editTab.getAttribute("aria-selected")) !== "true") await editTab.click();
  } else {
    // phones: the bottom bar's Edit opens a sheet with the parts, then the part's fabric and colour
    await page.getByRole("navigation", { name: WS.mobile.tools }).getByRole("button", { name: WS.mobile.edit, exact: true }).click();
    await page.getByRole("dialog").getByRole("group", { name: WS.parts.title }).getByRole("button", { name: part, exact: true }).click();
  }
  const colours = page.getByRole("listbox", { name: WS.inspector.colour, exact: true }).last();
  await expect(colours).toBeVisible();
  const options = await colours.getByRole("option").evaluateAll((els) =>
    els.map((e) => ({ name: (e.getAttribute("aria-label") || e.textContent || "").trim(), selected: e.getAttribute("aria-selected") === "true" })),
  );
  const pick = options.find((o) => !o.selected && o.name && !avoid.includes(o.name));
  if (!pick) throw new Error(`no other colour for ${part}`);
  await colours.getByRole("option", { name: pick.name, exact: true }).click();
  await expect(colours.getByRole("option", { name: pick.name, exact: true })).toHaveAttribute("aria-selected", "true");
  // phones: close the sheet so the top bar (Save version, More) is reachable again
  const close = page.getByRole("dialog").getByRole("button", { name: "Close" });
  if (await close.isVisible().catch(() => false)) await close.click();
  return pick.name;
}
