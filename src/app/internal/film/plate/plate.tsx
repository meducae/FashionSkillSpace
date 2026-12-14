"use client";
/**
 * Engine plates for the launch film (atelier-film, D-film-1). Renders a SAVED design state (spec + per-region fabrics,
 * exported from the capture run by scripts/film-export-designs.mjs) in the real viewport (AtelierViewport). The GLB is
 * buildGarmentGlb(spec), the same deterministic bytes the server stores for that spec (D-garment-6), and the camera is
 * set exactly per frame, with no animation. The background is the carbon token, which the engine renders as no scene
 * background; this page makes the stage transparent, so scripts/film-plates.mjs can screenshot alpha plates.
 *
 *   window.__plateLoad(state)  → resolves once the garment has rendered; returns region boxes (metres) for registration.
 *   window.__platePose(pose)   → sets {position, target, fov} and resolves after the frame is drawn.
 *   window.__plateProject(pts) → CSS px of world points under the current pose (used to register the flat on the 3D).
 */
import { useEffect, useRef, useState } from "react";
import { PerspectiveCamera, Vector3 } from "three";
import type { CameraPose, DesignState } from "@/contracts/design-state";
import type { ViewportApi } from "@/contracts/viewport";
import { buildGarment, buildGarmentGlb } from "@/garment";
import { AtelierViewport } from "@/three/viewport";

type Box = { min: [number, number, number]; max: [number, number, number] };
declare global {
  interface Window {
    __plateLoad?: (state: DesignState) => Promise<{ regions: Record<string, Box>; bounds: Box }>;
    __platePose?: (pose: CameraPose) => Promise<void>;
    __plateProject?: (points: [number, number, number][]) => [number, number][];
  }
}

const raf = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

async function sha256(bytes: Uint8Array) {
  const digest = await crypto.subtle.digest("SHA-256", bytes.slice().buffer);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function boxOf(positions: Float32Array): Box {
  const min: [number, number, number] = [Infinity, Infinity, Infinity], max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3) {
    for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], positions[i + k]); max[k] = Math.max(max[k], positions[i + k]); }
  }
  return { min, max };
}

export default function Plate() {
  const [scene, setScene] = useState<{ state: DesignState; url: string } | null>(null);
  const api = useRef<ViewportApi | null>(null);
  const ready = useRef<(() => void) | null>(null);
  const pose = useRef<CameraPose | null>(null);
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    window.__plateLoad = async (saved) => {
      if (!saved.garment) throw new Error("plate needs a generated garment (state.garment)");
      const bytes = buildGarmentGlb(saved.garment);
      const hash = await sha256(bytes);
      const url = URL.createObjectURL(new Blob([bytes.slice().buffer], { type: "model/gltf-binary" }));
      const mesh = buildGarment(saved.garment);
      const regions = Object.fromEntries(mesh.regions.map((r) => [r.region, boxOf(r.positions)]));
      const done = new Promise<void>((resolve) => { ready.current = resolve; });
      api.current = null;
      setScene((old) => {
        if (old) URL.revokeObjectURL(old.url);
        return {
          url,
          state: {
            ...saved,
            base: { assetId: "film-plate", blobHash: hash },
            accessories: [],
            presentation: { ...saved.presentation, background: "#1e2227", mannequin: false, camera: undefined },
          },
        };
      });
      await done;
      return { regions, bounds: mesh.bounds as Box };
    };
    window.__platePose = async (p) => {
      if (!api.current) throw new Error("plate not ready");
      pose.current = p;
      api.current.setView(p, { animate: false });
      await raf();
      await raf();
    };
    window.__plateProject = (points) => {
      const el = host.current?.querySelector("canvas");
      const p = pose.current;
      if (!el || !p) return [];
      const { width, height } = el.getBoundingClientRect();
      const cam = new PerspectiveCamera(p.fov, width / height, 0.01, 100);
      cam.position.set(...p.position);
      cam.lookAt(new Vector3(...p.target));
      cam.updateMatrixWorld();
      return points.map(([x, y, z]) => {
        const v = new Vector3(x, y, z).project(cam);
        return [((v.x + 1) / 2) * width, ((1 - v.y) / 2) * height];
      });
    };
  }, []);

  const onReady = async (a: ViewportApi) => {
    api.current = a;
    for (let i = 0; i < 240; i++) {
      await raf();
      if (i > 3 && (a as ViewportApi & { settled?: boolean }).settled) break;
    }
    await raf();
    ready.current?.();
  };

  return (
    <main ref={host} data-film-plate style={{ position: "fixed", inset: 0, background: "transparent" }}>
      <style>{`html,body{background:transparent!important} [data-film-plate] [data-surface]{background:transparent!important;background-image:none!important}`}</style>
      {scene ? (
        <AtelierViewport key={scene.url} state={scene.state} resolveBlobUrl={() => scene.url} onReady={(a) => { void onReady(a); }}
          onError={(e) => { console.error("plate", e.code, e.message); }} />
      ) : null}
    </main>
  );
}
