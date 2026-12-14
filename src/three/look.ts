import { Box3, Color, Group, MathUtils, Mesh, Scene, Vector3, type PerspectiveCamera, type WebGLRenderer } from "three";
import type { DesignState } from "@/contracts/design-state";
import type { ViewportError } from "@/contracts/viewport";
import { Asset, Part, readAsset, TextureFailure } from "./asset";
import { loadCatalog } from "./catalog";
import { fitMannequin, supportsTorsoForm, type FormFit } from "./mannequin";
import { clampUnit, ease } from "./math";
import { ContactShadow, cuttingTable, Environments, LightRig } from "./studio";

interface Slot { url: string; controller: AbortController; promise: Promise<Asset>; asset?: Asset; progress: number }
export class Look {
  readonly scene = new Scene();
  readonly content = new Group();
  readonly shadow = new ContactShadow();
  readonly table = cuttingTable();
  readonly hits = new Map<Mesh, { part: Part; accessoryId: string | null }>();
  readonly bounds = new Box3();
  private rig = new LightRig(this.scene);
  private slots = new Map<string, Slot>();
  private revision = 0;
  private preset?: string;
  private environmentJob?: Promise<void>;
  private shadowKey?: string;
  private shadowDirty = true;
  private centre = new Vector3();
  private dimensions = new Vector3();
  private flat = 0;
  private patternInput = 0;
  private fitted?: {base: Asset; form: Asset; fit: FormFit | null};
  get hasFittedMannequin() { return !!this.fitted?.fit; }
  ready = false;
  exposure = 1;
  state?: DesignState;
  get base() { return this.slots.get("base")?.asset; }
  constructor(private gl: WebGLRenderer, private env: Environments, private invalidate: () => void) {
    this.scene.add(this.content, this.shadow.mesh, this.table); this.scene.environment = env.fallback;

  }
  private remove(key: string, slot: Slot) {
    if (key === "base" || key === "form") {
      this.fitted?.form.root.removeFromParent();
      this.fitted = undefined;
    }
    this.slots.delete(key); slot.controller.abort(); slot.asset?.dispose();
  }
  async update(state: DesignState, resolve: (hash: string) => string, instant: boolean,
    progress: (p: number) => void, report: (e: ViewportError) => void) {
    const rev = ++this.revision;
    const active = () => this.revision === rev;
    this.state = state; this.ready = false;
    const { presentation: p } = state; this.exposure = p.exposure;
    this.scene.background = p.background.toLowerCase() === "#1e2227" ? null : new Color(p.background); this.rig.apply(p.environment);
    if (this.preset !== p.environment) {
      this.preset = p.environment;
      this.environmentJob = this.env.get(p.environment).then(tex => {
        if (this.preset === p.environment) { this.scene.environment = tex; this.invalidate(); }
      }).catch(() => { if (this.preset === p.environment) report({code:"texture_load_failed", message:"Environment could not be loaded"}); });
    }
    const wanted = new Map([["base", resolve(state.base.blobHash)]]);
    for (const a of state.accessories) if (a.visible) wanted.set("acc/" + a.id, resolve(a.blobHash));
    const catalog = await loadCatalog().catch(() => null);
    const garment = catalog?.garments.find(a => a.id === state.base.assetId);
    const category = garment?.category;
    const mannequin = catalog?.mannequins[0];
    if (mannequin && (!category || supportsTorsoForm(category))) wanted.set("form", mannequin.file);
    if (!active()) return;
    for (const [key, slot] of this.slots) if (wanted.get(key) !== slot.url) this.remove(key, slot);
    const loaded = await Promise.all([...wanted].map(async ([key, url]) => {
      let slot = this.slots.get(key);
      if (!slot) {
        const controller = new AbortController();
        const entry: Slot = { url, controller, progress: 0, promise: readAsset(url, this.gl, value => {
          entry.progress = value;
          if (!controller.signal.aborted) progress([...this.slots.values()].reduce((s, i) => s + i.progress, 0) / wanted.size);
        }, controller.signal) };
        slot = entry; this.slots.set(key, entry);
        entry.promise = entry.promise.then(asset => {
          if (controller.signal.aborted) { asset.dispose(); throw new DOMException("Aborted", "AbortError"); }
          entry.asset = asset; if (key !== "form") this.content.add(asset.root); this.shadowDirty = true;
          return asset;
        }).catch(e => { if (this.slots.get(key) === entry) this.remove(key, entry); throw e; });
      }
      try { return [key, await slot.promise] as const; }
      catch (error) { if (key === "form") return null; throw error; }
    }));
    if (!active()) return;
    const assets = loaded.filter(entry => entry !== null);
    this.hits.clear(); const base = this.base!;
    const form = this.slots.get("form")?.asset;
    if (!form) this.fitted = undefined;
    else {
      if (this.fitted?.base !== base || this.fitted.form !== form) {
        this.fitted = {base,form,fit:fitMannequin(base,form,category)};
      }
      const fit = this.fitted.fit;
      if (fit && p.mannequin) {
        form.root.scale.setScalar(fit.scale); form.root.position.copy(fit.position);
        this.content.add(form.root); form.root.updateMatrixWorld(true);
      } else form.root.removeFromParent();
    }
    this.bounds.copy(base.bounds); this.bounds.getCenter(this.centre); this.bounds.getSize(this.dimensions);
    await Promise.all(assets.map(async ([key, asset]) => {
      const accId = key.startsWith("acc/") ? key.slice(4) : null;
      const acc = state.accessories.find(a => a.id === accId);
      if (acc) {
        asset.root.position.fromArray(acc.transform.position);
        asset.root.rotation.set(...acc.transform.rotation.map(MathUtils.degToRad) as [number, number, number]);
        asset.root.scale.setScalar(acc.transform.scale);
      }
      if (key !== "form") for (const part of asset.parts) this.hits.set(part.mesh, { part, accessoryId: accId });
      try { await asset.apply(key === "base" ? state.parts : acc?.parts ?? {}, instant); }
      catch (error) { throw new TextureFailure(error instanceof Error ? error.message : "Fabric load failed"); }
    }));
    await this.environmentJob;
    if (!active()) return;
    const shadowKey = JSON.stringify([state.base.blobHash, p.mannequin, assets.map(([k, a]) => [k, a.parts.map(p => p.mesh.visible)]),
      state.accessories.map(a => [a.id, a.transform])]);
    this.shadowDirty ||= shadowKey !== this.shadowKey; this.shadowKey = shadowKey;
    this.ready = true; this.pattern(this.patternInput); this.invalidate();
  }
  pattern(value: number) {
    this.patternInput = value;
    const base = this.base;
    if (!base || !this.ready) return;
    if (value > 0) base.prepareFlat();
    const t = base.hasUVs ? ease(clampUnit(value)) : 0;
    this.flat = t;
    for (const part of base.parts) {
      const can = !!part.mesh.geometry.attributes.atelierFlat;
      part.pattern(t > 0 && can); part.uniforms.atelierProgress.value = t;
      part.uniforms.atelierCentre.value.copy(this.centre); part.mesh.frustumCulled = t === 0;
      part.material.visible = can || t < 1;
    }
    for (const [key, slot] of this.slots) if (key !== "base" && slot.asset) slot.asset.root.visible = t < 0.5;
    this.table.visible = t > 0; this.table.material.uniforms.opacity.value = t;
    this.shadow.setProgress(t);
  }
  highlight(selected: string | null, hover: string | null, changed: readonly string[], ink: Color, proposal: Color) {
    for (const { part, accessoryId } of this.hits.values()) {
      const preview = !accessoryId && changed.includes(part.id);
      part.highlight(accessoryId ? 0 : part.id === selected ? 1 : part.id === hover ? 0.6 : preview ? 0.85 : 0, preview ? proposal : ink);
    }
  }
  tick(delta: number, camera: PerspectiveCamera) {
    let moving = false;
    if (this.flat && this.base) {
      const span = Math.max(this.dimensions.x, this.dimensions.y, this.dimensions.z) * Math.min(camera.aspect, 1);
      for (const p of this.base.parts) p.uniforms.atelierSpan.value = span;
      this.table.quaternion.copy(camera.quaternion);
      this.table.position.set(0, 0, -0.6 * span).applyQuaternion(camera.quaternion).add(this.centre);
      this.table.scale.setScalar(span * 6);
    }
    for (const slot of this.slots.values()) if (slot.asset) for (const p of slot.asset.parts) moving = p.tick(delta) || moving;
    if (this.ready && this.shadowDirty) {
      this.shadow.bake(this.gl, this.scene, this.content, this.bounds); this.shadowDirty = false;
    }
    return moving;
  }
  get progress() { return this.patternInput; }
  studioLight() { this.rig.apply("atelier"); this.scene.environment = this.env.fallback; }
  restoreLight(texture: Scene["environment"]) { this.rig.apply(this.state!.presentation.environment); this.scene.environment = texture; }
  dispose() {
    this.revision++; this.preset = undefined;
    for (const [key, slot] of this.slots) this.remove(key, slot);
    this.shadow.dispose(); this.table.material.dispose(); this.table.geometry.dispose(); this.scene.clear(); this.hits.clear();
  }
}
