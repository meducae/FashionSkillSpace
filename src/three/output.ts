import {
  Color, HalfFloatType, Mesh, PerspectiveCamera, Vector3, Vector4, WebGLRenderTarget, type WebGLRenderer,
} from "three";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { type CapturedView, type ViewportApi } from "@/contracts/viewport";
import type { StandardView } from "@/contracts/design-state";
import { frameView } from "./math";
import type { Look } from "./look";

export const lookbookViews: StandardView[] = ["front", "back", "three_quarter"];
export async function captureLook(gl: WebGLRenderer, look: Look, opts: Parameters<ViewportApi["captureViews"]>[0] = {}) {
  if (!look.ready) throw new Error("Garment is still loading");
  const size = opts.size ?? 1024;
  if (!Number.isInteger(size) || size < 1 || size > Math.min(4096, gl.capabilities.maxTextureSize)) throw new RangeError("Invalid capture size");
  const linear = new WebGLRenderTarget(size, size, { type: HalfFloatType, samples: Math.min(4, gl.capabilities.maxSamples) });
  const encoded = new WebGLRenderTarget(size, size);
  const output = new OutputPass();
  const camera = new PerspectiveCamera(32, 1);
  const extent = Math.max(0.001, look.bounds.getSize(new Vector3()).length());
  camera.near = extent * 0.0005; camera.far = extent * 100; camera.updateProjectionMatrix();
  const results: Promise<CapturedView>[] = [];
  const prev = { target: gl.getRenderTarget(), bg: look.scene.background, viewport: gl.getViewport(new Vector4()),
    scissor: gl.getScissor(new Vector4()), test: gl.getScissorTest(), color: gl.getClearColor(new Color()),
    alpha: gl.getClearAlpha(), exposure: gl.toneMappingExposure, shadow: look.shadow.mesh.visible,
    progress: look.progress, environment: look.scene.environment };
  const rims = [...look.hits.values()].map(({part}) => [part.uniforms.atelierRim, part.uniforms.atelierRim.value] as const);
  try {
    look.pattern(0); look.tick(1, camera);
    look.scene.background = null; gl.setClearColor(0, 0); gl.setScissorTest(false);
    look.studioLight(); gl.toneMappingExposure = 1;
    rims.forEach(([u]) => { u.value = 0; });
    look.shadow.mesh.visible = opts.background !== "transparent";
    for (const view of opts.views ?? lookbookViews) {
      const pose = frameView(look.bounds, view);
      camera.position.fromArray(pose.position); camera.lookAt(...pose.target); camera.updateMatrixWorld();
      gl.setRenderTarget(linear); gl.clear(); gl.render(look.scene, camera);
      output.render(gl, encoded, linear, 0, false);
      const data = new Uint8Array(size * size * 4);
      gl.readRenderTargetPixels(encoded, 0, 0, size, size, data);
      const canvas = document.createElement("canvas"); canvas.width = canvas.height = size;
      const ctx = canvas.getContext("2d")!;
      const img = ctx.createImageData(size, size);
      for (let y = 0; y < size; y++) img.data.set(data.subarray(y*size*4,(y+1)*size*4), (size-1-y)*size*4);
      ctx.putImageData(img, 0, 0);
      if (opts.background !== "transparent") {
        ctx.globalCompositeOperation = "destination-over"; ctx.fillStyle = "#e3e0d9"; ctx.fillRect(0,0,size,size);
      }
      results.push(new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve({ view, blob, width:size, height:size }) : reject(new Error("PNG encoding failed")), "image/png")));
    }
  } finally {
    look.restoreLight(prev.environment); look.scene.background = prev.bg; look.pattern(prev.progress);
    look.shadow.mesh.visible = prev.shadow; rims.forEach(([u,v]) => { u.value = v; });
    gl.setRenderTarget(prev.target); gl.setViewport(prev.viewport); gl.setScissor(prev.scissor); gl.setScissorTest(prev.test);
    gl.setClearColor(prev.color, prev.alpha); gl.toneMappingExposure = prev.exposure;
    linear.dispose(); encoded.dispose(); output.dispose();
  }
  return Promise.all(results);
}

export async function exportLook(gl: WebGLRenderer, look: Look) {
  const [{ GLTFExporter }, utils, skeleton] = await Promise.all([
    import("three/addons/exporters/GLTFExporter.js"), import("three/addons/utils/WebGLTextureUtils.js"), import("three/addons/utils/SkeletonUtils.js"),
  ]);
  if (!look.ready) throw new Error("Garment is still loading");
  const group = skeleton.clone(look.content);
  const geometries = [], materials = [];
  for (const child of group.children) child.visible = true;
  const meshes: Mesh[] = [];
  group.traverse(o => { if (o instanceof Mesh) meshes.push(o); });
  for (const mesh of meshes) {
    const geometry = mesh.geometry.clone(); geometry.deleteAttribute("atelierFlat");
    mesh.geometry = geometry; geometries.push(geometry);
    const cloned = [mesh.material].flat().map(m => m.clone());
    mesh.material = Array.isArray(mesh.material) ? cloned : cloned[0]; materials.push(...cloned);
  }
  try {
    const exporter = new GLTFExporter().setTextureUtils({decompress: (t,size) => utils.decompress(t,size,gl)});
    const result = await exporter.parseAsync(group, { binary: true, onlyVisible: true });
    if (!(result instanceof ArrayBuffer)) throw new Error("Expected a binary glTF");
    return new Blob([result], { type: "model/gltf-binary" });
  } finally { geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose()); }
}
