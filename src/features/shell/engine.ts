/**
 * True once "@/three/viewer" (codex-engine) replaces the dev stub. While false, pages show a rendered preview image
 * (or no stage at all) instead of an empty 3D panel — never a placeholder posing as the product.
 * Plain module (not "use client") so server components can read the real value.
 */
// Off until codex-engine's Stage stops reporting webgl_unavailable on every render (R3F Canvas fallback mounting
// inside <canvas>; fix with the lead). Flip back to true once the engine renders in a real browser.
export const VIEWER_READY = false;
