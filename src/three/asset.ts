import {
  Box3, BufferGeometry, Color, DoubleSide, FileLoader, Group, LoadingManager, Material, MathUtils,
  Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, NoColorSpace, RepeatWrapping,
  SRGBColorSpace, Texture, TextureLoader, Vector3, type WebGLRenderer,
} from "three";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import type { FabricMaterial } from "@/contracts/asset";
import type { PartOverride } from "@/contracts/design-state";
import { makePartId } from "@/lib/design-state";
import { loadCatalog } from "./catalog";
import { ease } from "./math";
import { preparePattern } from "./pattern";
import { createPatternUniforms, installPatternMorph } from "./shader";

const fabricSlots = { baseColor: "map", normal: "normalMap", roughness: "roughnessMap", ao: "aoMap" } as const;
const numericFields = ["roughness", "metalness", "sheen", "sheenRoughness"] as const;
const toPhysical = (source: Material) => {
  if (source instanceof MeshPhysicalMaterial) return source.clone();
  const out = new MeshPhysicalMaterial();
  if (source instanceof MeshStandardMaterial) MeshStandardMaterial.prototype.copy.call(out, source);
  else if (source instanceof MeshBasicMaterial) {
    Material.prototype.copy.call(out, source); out.map = source.map; out.color.copy(source.color);
  }
  return out;
};

function disposeTree(gltf: GLTF) {
  const resources = new Set<Material | Texture | BufferGeometry>();
  const images = new Set<ImageBitmap>();
  const skeletons = new Set<import("three").Skeleton>();
  for (const scene of gltf.scenes) scene.traverse(o => {
    if (!(o instanceof Mesh)) return;
    resources.add(o.geometry);
    if ("skeleton" in o) skeletons.add((o as import("three").SkinnedMesh).skeleton);
    for (const m of [o.material].flat() as Material[]) {
      resources.add(m);
      for (const tex of Object.values(m)) if (tex instanceof Texture) {
        resources.add(tex);
        if (typeof ImageBitmap !== "undefined" && tex.image instanceof ImageBitmap) images.add(tex.image);
      }
    }
  });
  return () => { resources.forEach(r => r.dispose()); images.forEach(i => i.close()); skeletons.forEach(s => s.dispose()); };
}

export class TextureFailure extends Error {}
export async function readAsset(url: string, gl: WebGLRenderer, progress: (p: number) => void, signal: AbortSignal) {
  const manager = new LoadingManager();
  const abort = () => manager.abort();
  signal.throwIfAborted();
  signal.addEventListener("abort", abort, { once: true });
  let textureError = false;
  manager.onError = () => { textureError = true; };
  const clean: (() => void)[] = [];
  try {
    const data = await new FileLoader(manager).setResponseType("arraybuffer").loadAsync(url, e => {
      if (e.lengthComputable && e.total) progress(e.loaded / e.total * 0.9);
    }) as ArrayBuffer;
    const header = new DataView(data);
    if (header.getUint32(0, true) !== 0x46546c67) throw new Error("Expected a self-contained GLB");
    const json = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 20, header.getUint32(12, true))));
    if ([...(json.images ?? []), ...(json.buffers ?? [])].some(r => r.uri && !/^data:/i.test(r.uri)))
      throw new Error("GLB contains external resources");
    const extensions: string[] = json.extensionsUsed ?? [];
    const loader = new GLTFLoader(manager);
    if (extensions.includes("KHR_draco_mesh_compression")) {
      const { DRACOLoader } = await import("three/addons/loaders/DRACOLoader.js");
      const draco = new DRACOLoader(manager).setDecoderPath("/decoders/draco/");
      loader.setDRACOLoader(draco); clean.push(() => draco.dispose());
    }
    if (extensions.some(e => e.endsWith("meshopt_compression"))) {
      const decoderUrl = "/decoders/meshopt_decoder.module.js";
      const { MeshoptDecoder } = await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ decoderUrl);
      loader.setMeshoptDecoder(MeshoptDecoder);
    }
    if (extensions.includes("KHR_texture_basisu")) {
      const { KTX2Loader } = await import("three/addons/loaders/KTX2Loader.js");
      const ktx = new KTX2Loader(manager).setTranscoderPath("/decoders/basis/").detectSupport(gl);
      loader.setKTX2Loader(ktx); clean.push(() => ktx.dispose());
    }
    signal.throwIfAborted();
    const gltf = await loader.parseAsync(data, "");
    if (signal.aborted || textureError) {
      disposeTree(gltf)(); signal.throwIfAborted(); throw new TextureFailure("Embedded texture could not be decoded");
    }
    progress(1);
    return new Asset(gltf);
  } finally { signal.removeEventListener("abort", abort); clean.forEach(fn => fn()); }
}

/** World metres per UV unit from the triangle-area ratio, including authored node scaling. */
function metresPerUV(mesh: Mesh) {
  const g = mesh.geometry, pos = g.attributes.position, uv = g.attributes.uv;
  if (!uv) return 1;
  const a = new Vector3(), b = new Vector3(), c = new Vector3();
  let area = 0, uvArea = 0;
  for (let i = 0, n = g.index?.count ?? pos.count; i + 2 < n; i += 3) {
    const ia = g.index?.getX(i) ?? i, ib = g.index?.getX(i + 1) ?? i + 1, ic = g.index?.getX(i + 2) ?? i + 2;
    a.fromBufferAttribute(pos, ia).applyMatrix4(mesh.matrixWorld);
    b.fromBufferAttribute(pos, ib).applyMatrix4(mesh.matrixWorld).sub(a);
    c.fromBufferAttribute(pos, ic).applyMatrix4(mesh.matrixWorld).sub(a);
    area += b.cross(c).length();
    uvArea += Math.abs((uv.getX(ib)-uv.getX(ia))*(uv.getY(ic)-uv.getY(ia)) - (uv.getY(ib)-uv.getY(ia))*(uv.getX(ic)-uv.getX(ia)));
  }
  return uvArea > 0 ? Math.sqrt(area / uvArea) : 1;
}

export class Part {
  readonly material: MeshPhysicalMaterial;
  readonly uniforms = createPatternUniforms();
  private baseline: MeshPhysicalMaterial;
  private start: MeshPhysicalMaterial;
  private end: MeshPhysicalMaterial;
  private key = "";
  private maps = new Set<Texture>();
  private density?: number;
  private revision = 0;
  private elapsed = 1;
  private flat = false;
  constructor(readonly id: string, readonly mesh: Mesh, source: Material) {
    this.baseline = toPhysical(source);
    this.material = this.baseline.clone(); this.start = this.material.clone(); this.end = this.material.clone();
    installPatternMorph(this.material, this.uniforms, false);
  }
  async update(o: PartOverride, instant: boolean, texture: (path: string) => Promise<Texture>) {
    const revision = ++this.revision;
    const nextKey = JSON.stringify([o.material, o.pattern]);
    let fabric: FabricMaterial | undefined;
    if (o.material) {
      fabric = (await loadCatalog()).materials.find(m => m.id === o.material);
      if (!fabric) throw new TextureFailure("Unknown library material: " + o.material);
    }
    const base = this.baseline;
    if (this.key !== nextKey) {
      const slots = Object.keys(base).filter(k => k === "map" || k.endsWith("Map")) as (keyof typeof base)[];
      const sources = new Map<string, Texture | null>();
      for (const s of slots) if (base[s] instanceof Texture) sources.set(s, base[s] as Texture);
      if (fabric) {
        // A library swatch replaces the authored surface, including packed metallic and sheen maps.
        for (const s of ["metalnessMap", "sheenColorMap", "sheenRoughnessMap"]) sources.set(s, null);
        await Promise.all(Object.entries(fabric.maps).map(async ([slot, path]) => {
          sources.set(fabricSlots[slot as keyof typeof fabricSlots], path ? await texture(path) : null);
        }));
      }
      if (revision !== this.revision) return;
      this.maps.forEach(t => t.dispose()); this.maps.clear();
      for (const s of slots) {
        const source = sources.get(s);
        let map = source ?? null;
        if (source && (o.pattern || fabric)) {
          map = source.clone(); this.maps.add(map);
          if (fabric && Object.values(fabricSlots).includes(s as "map")) {
            this.density ??= metresPerUV(this.mesh);
            map.repeat.setScalar(this.density * 100 / fabric.tileSizeCm);
            map.flipY = false; map.colorSpace = s === "map" ? SRGBColorSpace : NoColorSpace;
          }
          map.wrapS = map.wrapT = RepeatWrapping;
          if (o.pattern) {
            map.repeat.multiplyScalar(1 / o.pattern.scale);
            map.rotation += MathUtils.degToRad(o.pattern.rotation);
            map.offset.x += o.pattern.offset[0]; map.offset.y += o.pattern.offset[1];
          }
          map.needsUpdate = true;
        }
        Object.assign(this.material, { [s]: map });
      }
      this.material.needsUpdate = true; this.key = nextKey;
    }
    if (revision !== this.revision) return;
    this.end.color.set((fabric?.tintable !== false && o.color) || fabric?.defaults.color || base.color);
    this.end.sheenColor.set(o.sheenColor ?? fabric?.defaults.sheenColor ?? (o.sheen && !base.sheen ? 0xffffff : base.sheenColor));
    if (fabric?.tintable && o.color && !o.sheenColor && fabric.defaults.sheenColor.toLowerCase() === "#ffffff") {
      this.end.sheenColor.set(o.color).lerp(new Color(0xffffff), 0.25);
    }
    for (const field of numericFields) this.end[field] = o[field] ?? fabric?.defaults[field] ?? base[field];
    this.mesh.visible = o.visible !== false;
    this.start.copy(this.material);
    this.elapsed = instant ? 1 : 0;
    this.tick(0);
  }
  tick(dt: number) {
    this.elapsed = Math.min(this.elapsed + dt / 0.18, 1);
    const t = ease(this.elapsed);
    this.material.color.lerpColors(this.start.color, this.end.color, t);
    this.material.sheenColor.lerpColors(this.start.sheenColor, this.end.sheenColor, t);
    for (const k of numericFields) this.material[k] = MathUtils.lerp(this.start[k], this.end[k], t);
    return t < 1;
  }
  pattern(on: boolean) {
    if (this.flat === on) return;
    this.flat = on; this.material.side = on ? DoubleSide : this.baseline.side;
    installPatternMorph(this.material, this.uniforms, on);
  }
  highlight(weight: number, ink: Color) { this.uniforms.atelierRim.value = weight; this.uniforms.atelierInk.value.copy(ink); }
  dispose() {
    this.revision++; this.maps.forEach(t => t.dispose());
    for (const m of [this.material, this.baseline, this.start, this.end]) m.dispose();
  }
}

export class Asset {
  readonly root = new Group();
  readonly parts: Part[] = [];
  readonly bounds: Box3;
  private disposeSource: () => void;
  private extraGeometry = new Set<BufferGeometry>();
  private textures = new Map<string, Promise<Texture>>();
  private prepared = false;
  hasUVs: boolean;
  constructor(gltf: GLTF) {
    this.disposeSource = disposeTree(gltf);
    this.root.add(gltf.scene);
    this.root.updateMatrixWorld(true);
    gltf.scene.traverse(o => {
      if (!(o instanceof Mesh)) return;
      // GLTFLoader emits one mesh per triangle primitive (one material slot).
      const source: Material = o.material;
      const assoc = gltf.parser.associations.get(source);
      const primitive = gltf.parser.associations.get(o);
      const index = assoc?.materials ?? gltf.parser.json.meshes?.[primitive?.meshes ?? -1]?.primitives?.[primitive?.primitives ?? 0]?.material;
      const id = index === undefined ? "unassigned" : makePartId(index, gltf.parser.json.materials?.[index]?.name);
      const part = new Part(id, o, source);
      this.parts.push(part); o.material = part.material;
    });
    this.bounds = new Box3().setFromObject(this.root, true);
    this.hasUVs = this.parts.some(p => !!p.mesh.geometry.attributes.uv);
  }
  prepareFlat() {
    if (!this.hasUVs || this.prepared) return;
    this.prepared = true;
    this.hasUVs = preparePattern(this.parts.map(p => p.mesh), g => this.extraGeometry.add(g));
  }
  private values = new Map<Part, string>();
  async apply(parts: Record<string, PartOverride>, instant: boolean) {
    await Promise.all(this.parts.map(async p => {
      const o = parts[p.id] ?? {};
      const key = JSON.stringify(o);
      if (this.values.get(p) === key) return;
      this.values.set(p, key);
      try {
        await p.update(o, instant, url => {
          if (!this.textures.has(url)) this.textures.set(url, new TextureLoader().loadAsync(url).catch(() => {
            this.textures.delete(url); throw new TextureFailure("Failed to load fabric texture");
          }));
          return this.textures.get(url)!;
        });
      } catch (error) { if (this.values.get(p) === key) this.values.delete(p); throw error; }
    }));
  }
  dispose() {
    this.root.removeFromParent(); this.parts.forEach(p => p.dispose()); this.extraGeometry.forEach(g => g.dispose());
    this.textures.forEach(t => { void t.then(map => map.dispose(), () => {}); });
    this.disposeSource();
  }
}
