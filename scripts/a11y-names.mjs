// Lists accessible names of listbox options on a page (debug aid for UI tests). Usage: node scripts/a11y-names.mjs <url>
import { chromium } from "@playwright/test";
const browser = await chromium.launch({ channel: "chrome" });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
await page.context().addCookies([{ name: "ATELIER_LOCALE", value: "en", url: process.argv[2] }]);
await page.goto(process.argv[2], { waitUntil: "domcontentloaded" });
await page.waitForTimeout(4000);
for (const lb of await page.getByRole("listbox").all()) {
  const name = await lb.getAttribute("aria-label");
  const opts = await lb.getByRole("option").evaluateAll((els) => els.slice(0, 4).map((e) => `${e.getAttribute("aria-label") ?? ""}|${e.textContent?.trim().slice(0, 30)}`));
  console.log(name, "→", JSON.stringify(opts));
}
await browser.close();
