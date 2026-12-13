/**
 * 3D colour calibration regression (design-system §11, identity sign-off 13 Dec). codex-engine's lab renders the
 * reference swatch (#7A2E2A) front-on in each lighting preset and logs `ATELIER calibration {rgb, deltaE00, pass}` from
 * the centre pixel (src/app/internal/3d-lab/measure.ts). Budgets: atelier and studio ΔE00 ≤ 5 (the working light must
 * show the true colour); daylight and evening ≤ 10 (look presets).
 * The lab is a dev-only board (404 in production), so this runs against the dev server's engine suite.
 */
import { test, expect } from "./support/test";
import { needs } from "./support/features";

const BUDGETS = { atelier: 5, studio: 5, daylight: 10, evening: 10 } as const;

test.describe("3D colour calibration", () => {
  test.skip(process.env.QA_SERVER === "prod", "the 3D lab is dev-only (404 in production)");

  for (const [preset, budget] of Object.entries(BUDGETS)) {
    test(`reference swatch in "${preset}" light stays within ΔE00 ${budget}`, async ({ page, pageErrors }) => {
      needs("engine");
      // The lab's own check throws above ΔE00 5; for the look presets the agreed budget is 10.
      if (budget > 5) pageErrors.allow(/Swatch exceeds ΔE00 5/);
      const line = page.waitForEvent("console", { predicate: (m) => m.text().startsWith("ATELIER calibration"), timeout: 60_000 });
      await page.goto(`/internal/3d-lab?fixture=swatch&action=swatch&view=front&env=${preset}`);
      const text = (await line).text();
      const result = JSON.parse(text.slice(text.indexOf("{"))) as { rgb: [number, number, number]; deltaE00: number };
      test.info().annotations.push({ type: `ΔE00 ${preset}`, description: `${result.deltaE00} (rgb ${result.rgb.join(", ")}; budget ${budget})` });
      expect(result.deltaE00, `ΔE00 against #7A2E2A in ${preset} light`).toBeLessThanOrEqual(budget);
    });
  }
});
