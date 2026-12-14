// /create (design builder) at narrow widths in uz/ru/en: page width = viewport on every stage, nothing off-screen left.
// Usage: node scripts/design-narrow-check.mjs <baseUrl> <outDir>
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
const [base, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
let bad = 0;
for (const [w, h] of [[320, 640], [390, 844]]) {
  for (const locale of ["uz", "ru", "en"]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
    await ctx.addCookies([{ name: "ATELIER_LOCALE", value: locale, url: base }]);
    const page = await ctx.newPage();
    await page.goto(`${base}/create`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(4500);
    for (let stage = 1; stage <= 3; stage++) {
      const m = await page.evaluate(() => {
        const doc = document.documentElement.scrollWidth;
        const left = [...document.querySelectorAll("button, a, [role=radio], [role=option]")].filter((e) => {
          const r = e.getBoundingClientRect();
          return r.width > 0 && (r.left < -1 || r.right > window.innerWidth + 1) && !e.closest("[data-rail], [role=listbox], [role=radiogroup]");
        }).map((e) => (e.textContent || e.getAttribute("aria-label") || "").trim().slice(0, 24));
        // On phones the layout viewport grows to fit overflowing content, so compare with the device width, not innerWidth.
        return { doc, win: Math.min(window.innerWidth, screen.width), off: left.slice(0, 4) };
      });
      const ok = m.doc <= m.win && m.off.length === 0;
      if (!ok) bad++;
      console.log(`${w} ${locale} stage ${stage}: width ${m.doc}/${m.win}${m.off.length ? " off-screen: " + JSON.stringify(m.off) : ""} ${ok ? "ok" : "FAIL"}`);
      await page.screenshot({ path: `${out}/${w}-${locale}-${stage}.png` });
      if (stage < 3) {
        const next = page.locator("main footer button, main [class*=sticky] button").filter({ hasNotText: /^(Back|Назад|Orqaga)$/ }).last();
        await next.click({ timeout: 5000 }).catch(() => undefined);
        await page.waitForTimeout(2000);
      }
    }
    await ctx.close();
  }
}
await browser.close();
console.log(bad ? `FAIL: ${bad} stage views overflow` : "PASS: no overflow");
