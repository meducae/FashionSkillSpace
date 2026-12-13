import {
  Box3, Color, DirectionalLight, DoubleSide, EquirectangularReflectionMapping, HalfFloatType,
  HemisphereLight, Mesh, MeshBasicMaterial, OrthographicCamera, PlaneGeometry, PMREMGenerator,
  Scene, ShaderMaterial, Texture, Vector3, WebGLRenderer, WebGLRenderTarget, type Object3D,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import type { EnvironmentPreset } from "@/contracts/design-state";
import { loadCatalog } from "./catalog";

export const scenePresets = {
  atelier:  { key: 0.98, fill: 0.34, env: 0.53, azimuth: -0.55, tint: 0xffffff, outdoor: false },
  studio:   { key: 1.35, fill: 0.60, env: 0.88, azimuth: 0.18, tint: 0xffffff, outdoor: false },
  daylight: { key: 1.05, fill: 0.288, env: 0.51, azimuth: -1.10, tint: 0xf6faff, outdoor: true },
  evening:  { key: 1.25, fill: 0.31, env: 0.53, azimuth: 0.96, tint: 0xffcd9e, outdoor: true },
} as const;

export class Environments {
  private generator: PMREMGenerator;
  private room: WebGLRenderTarget;
  private files = new Map<string, Promise<WebGLRenderTarget>>();
  private closed = false;
  constructor(private gl: WebGLRenderer) {
    this.generator = new PMREMGenerator(gl);
    const room = new RoomEnvironment();
    this.room = this.generator.fromScene(room, 0.035);
    room.dispose();
  }
  get fallback() { return this.room.texture; }
  async get(id: EnvironmentPreset): Promise<Texture> {
    if (id === "atelier") return this.fallback;
    const catalog = await loadCatalog().catch(() => null);
    const list = catalog?.environments ?? [];
    const outdoor = scenePresets[id].outdoor;
    const item = list.find(e => e.id === id) ?? list.find(e => outdoor
      ? /day|outdoor|garden|courtyard|sky|field/i.test(e.id)
      : /studio|softbox|interior/i.test(e.id)) ?? list[outdoor && list.length > 1 ? 1 : 0];
    if (!item || this.closed) return this.fallback;
    if (!this.files.has(item.file)) {
      const load = async () => {
        const loader = /\.exr$/i.test(item.file)
          ? new (await import("three/addons/loaders/EXRLoader.js")).EXRLoader()
          : new (await import("three/addons/loaders/HDRLoader.js")).HDRLoader();
        const texture = await loader.setDataType(HalfFloatType).loadAsync(item.file);
        try {
          if (this.closed) throw new Error("Viewport disposed");
          texture.mapping = EquirectangularReflectionMapping;
          return this.generator.fromEquirectangular(texture);
        } finally { texture.dispose(); }
      };
      this.files.set(item.file, load().catch(e => { this.files.delete(item.file); throw e; }));
    }
    return (await this.files.get(item.file)!).texture;
  }
  dispose() {
    this.closed = true; this.room.dispose(); this.generator.dispose();
    this.files.forEach(file => { void file.then(t => t.dispose(), () => {}); });
  }
}

export class LightRig {
  private key = new DirectionalLight(0xffffff);
  private fill = new HemisphereLight(0xffffff, 0xd5d5d5);
  private edge = new DirectionalLight(0xffffff, 0.65);
  constructor(private scene: Scene) {
    scene.add(this.key, this.fill, this.edge); this.edge.position.set(2, 2, -3);
  }
  apply(id: EnvironmentPreset) {
    const p = scenePresets[id];
    this.key.position.set(Math.sin(p.azimuth)*3, 3.5, 2.8);
    this.key.intensity = p.key; this.key.color.setHex(p.tint); this.fill.intensity = p.fill;
    this.edge.intensity = id === "daylight" ? 0.39 : 0.65;
    this.scene.environmentIntensity = p.env; this.scene.environmentRotation.y = p.azimuth;
  }
}

/** Bake the underside silhouette once per geometry/visibility change. Filter the small mask on the ground. */
export class ContactShadow {
  private target = new WebGLRenderTarget(256, 256);
  private mask = new MeshBasicMaterial({ color: 0xffffff, side: DoubleSide, toneMapped: false });
  private material = new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { mask: { value: this.target.texture }, strength: { value: 1 } },
    vertexShader: "varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `uniform sampler2D mask; uniform float strength; varying vec2 vUv;
    void main(){float sum=0.;float weight=0.;
    for(int x=-3;x<=3;x++){for(int y=-3;y<=3;y++){
      vec2 p=vec2(float(x),float(y));float w=exp(-dot(p,p)*.24);
      sum+=texture2D(mask,vUv+p*.019).a*w;weight+=w;}}
    gl_FragColor=vec4(0.,0.,0.,.19*strength*sum/weight);}`,
  });
  readonly mesh = new Mesh(new PlaneGeometry(), this.material);
  constructor() { this.mesh.rotation.x = -Math.PI / 2; this.mesh.renderOrder = -1; }
  bake(gl: WebGLRenderer, scene: Scene, object: Object3D, bounds: Box3) {
    if (bounds.isEmpty()) return;
    const c = bounds.getCenter(new Vector3()), d = bounds.getSize(new Vector3());
    const span = Math.max(d.x, d.z, d.y * 0.15, 0.001) * 1.6;
    const cam = new OrthographicCamera(-span/2, span/2, span/2, -span/2, 0.00001, Math.max(d.y * 0.22, span * 0.06) + span * 0.02);
    cam.position.set(c.x, bounds.min.y - span * 0.015, c.z);
    cam.up.set(0, 0, 1); cam.lookAt(c.x, bounds.min.y, c.z);
    this.mesh.position.set(c.x, bounds.min.y - span * 0.008, c.z); this.mesh.scale.setScalar(span);
    const background = scene.background, target = gl.getRenderTarget(), alpha = gl.getClearAlpha(), color = gl.getClearColor(new Color());
    const visible = scene.children.map(o => o.visible);
    const scissor = gl.getScissorTest();
    try {
      scene.children.forEach(o => { o.visible = o === object; });
      scene.background = null; scene.overrideMaterial = this.mask;
      gl.setRenderTarget(this.target); gl.setScissorTest(false); gl.setClearColor(0, 0); gl.clear(); gl.render(scene, cam);
    } finally {
      gl.setRenderTarget(target); gl.setScissorTest(scissor); gl.setClearColor(color, alpha); scene.overrideMaterial = null; scene.background = background;
      scene.children.forEach((o, i) => { o.visible = visible[i]; });
    }
  }
  setProgress(t: number) { this.material.uniforms.strength.value = 1 - t; this.mesh.visible = t < 0.99; }
  dispose() { this.target.dispose(); this.material.dispose(); this.mask.dispose(); this.mesh.geometry.dispose(); }
}

export function cuttingTable() {
  const m = new ShaderMaterial({
    depthWrite: false, transparent: true, uniforms: { opacity: { value: 0 } },
    vertexShader: "varying vec2 p; void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec2 p; uniform float opacity;
    float grid(vec2 uv){vec2 d=abs(fract(uv-.5)-.5)/max(fwidth(uv),vec2(.0001));return 1.-min(min(d.x,d.y),1.);}
    void main(){gl_FragColor=vec4(.24,.25,.24,opacity*(.13*grid(p*180.)+.14*grid(p*36.)));}`,
  });
  const mesh = new Mesh(new PlaneGeometry(), m); mesh.renderOrder = -2; mesh.visible = false;
  return mesh;
}
