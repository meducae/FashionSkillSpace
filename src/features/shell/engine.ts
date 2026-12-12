/**
 * True once "@/three/viewer" (codex-engine) replaces the dev stub. While false, pages show a rendered preview image
 * (or no stage at all) instead of an empty 3D panel — never a placeholder posing as the product.
 * Plain module (not "use client") so server components can read the real value.
 */
export const VIEWER_READY = false;
