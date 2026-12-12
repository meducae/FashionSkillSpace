/**
 * Counts WebGL draw calls and animation frames so a spec can prove the 3D viewport does not keep rendering
 * when nothing changes (brief §17: no continuous animation in the workspace without a purpose).
 * OWNER: atelier-qa.
 */
import type { Page } from "@playwright/test";

declare global {
  interface Window {
    __qaDraws?: number;
    __qaFrames?: number;
  }
}

/** Must be called before page.goto(): wraps draw calls on every WebGL context the page creates. */
export async function installRenderProbe(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.__qaDraws = 0;
    window.__qaFrames = 0;
    const fns = ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced", "drawRangeElements"];
    for (const ctor of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
      if (!ctor) continue;
      const proto = ctor.prototype as unknown as Record<string, unknown>;
      for (const name of fns) {
        const original = proto[name];
        if (typeof original !== "function") continue;
        proto[name] = function (this: unknown, ...args: unknown[]) {
          window.__qaDraws = (window.__qaDraws ?? 0) + 1;
          return (original as (...a: unknown[]) => unknown).apply(this, args);
        };
      }
    }
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (cb: FrameRequestCallback) =>
      raf((t) => {
        window.__qaFrames = (window.__qaFrames ?? 0) + 1;
        cb(t);
      });
  });
}

export interface RenderSample {
  draws: number;
  frames: number;
  ms: number;
}

/** Draw calls and animation-frame callbacks during `ms` of no user input. */
export async function sampleIdle(page: Page, ms = 3000): Promise<RenderSample> {
  const before = await page.evaluate(() => ({ d: window.__qaDraws ?? 0, f: window.__qaFrames ?? 0 }));
  await page.waitForTimeout(ms);
  const after = await page.evaluate(() => ({ d: window.__qaDraws ?? 0, f: window.__qaFrames ?? 0 }));
  return { draws: after.d - before.d, frames: after.f - before.f, ms };
}
