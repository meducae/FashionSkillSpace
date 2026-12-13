import * as THREE from "three";
import CameraControls from "camera-controls";
import { STANDARD_VIEWS, type CameraPose, type DesignState, type StandardView } from "@/contracts/design-state";
import type { AnnotationAnchor, AtelierViewportProps, ViewportApi, ViewportError } from "@/contracts/viewport";
import { TextureFailure } from "./asset";
import { Look } from "./look";
import { anchorToLocal, clampUnit, frameView } from "./math";
import { SelectionOutline } from "./outline";
import { Environments } from "./studio";

CameraControls.install({ THREE });
export interface StageProps extends AtelierViewportProps {
  interactive?: boolean; autoRotate?: boolean; initialView?: StandardView; readOnly?: boolean;
}
interface Host {
  notify: (stage: "loading" | "ready" | "empty" | ViewportError["code"]) => void;
  frame: () => void;
  pins: HTMLElement;
  setDpr: (v: number) => void;
}
const empty: string[] = [];
export class Engine implements ViewportApi {
  private controls: CameraControls;
  private env: Environments;
  readonly after: Look;
  private before?: Look;
  private keys = new Map<Look,string>();
  private initialHash?: string;
  private poseKey?: string;
  private outline?: SelectionOutline;
  private ray = new THREE.Raycaster();
  private hover: string | null = null;
  private start?: [number, number];
  private observers = new AbortController();
  private io: IntersectionObserver;
  private visible = true;
  private held = false;
  private resumeAt = 0;
  private mq = matchMedia("(prefers-reduced-motion: reduce)");
  private selection = new THREE.Color("#7d95ff");
  private proposal = new THREE.Color("#9da894");
  private notified = false;
  private dead = false;
  private lastProgress?: number;
  private targetProgress = 0;
  private currentProgress = 0;
  private slow = 0;
  private fast = 0;
  private transitions = 0;
  rendered = 0;
  triangles = 0;
  props!: StageProps;
  constructor(readonly gl: THREE.WebGLRenderer, readonly camera: THREE.PerspectiveCamera, private host: Host) {
    gl.setClearColor(0, 0);
    gl.toneMapping = THREE.NeutralToneMapping; gl.outputColorSpace = THREE.SRGBColorSpace;
    this.controls = new CameraControls(camera, gl.domElement); this.controls.smoothTime = 0.22;
    this.controls.draggingSmoothTime = 0.08; this.controls.restThreshold = 0.001;
    for (const event of ["control","transitionstart","wake"] as const) this.controls.addEventListener(event, host.frame);
    this.controls.addEventListener("controlstart", () => { this.held = true; host.frame(); });
    this.controls.addEventListener("controlend", () => { this.held = false; this.resumeAt = performance.now()+1800; host.frame(); });
    this.env = new Environments(gl); this.after = new Look(gl,this.env,host.frame);
    const css = getComputedStyle(host.pins);
    const selection = css.getPropertyValue("--a-selection").trim(), ai = css.getPropertyValue("--a-ai").trim();
    if (selection) this.selection.set(selection); if (ai) this.proposal.set(ai);
    const canvas = gl.domElement, opts = {signal:this.observers.signal};
    canvas.addEventListener("pointerdown",e => { this.start=[e.clientX,e.clientY]; canvas.focus({preventScroll:true}); },opts);
    canvas.addEventListener("pointercancel",() => { this.start=undefined; },opts);
    canvas.addEventListener("pointermove",e => {
      if (this.props.readOnly || e.buttons || this.currentProgress > .001) return;
      const hit = this.pick(e); const id = hit?.item.accessoryId ? null : hit?.item.part.id ?? null;
      if (id !== this.hover) { this.hover = id; this.props.onHoverPart?.(id); host.frame(); }
    },opts);
    canvas.addEventListener("pointerleave",() => { if (this.hover) { this.hover=null; this.props.onHoverPart?.(null); host.frame(); } },opts);
    canvas.addEventListener("pointerup",e => {
      const start = this.start; this.start=undefined;
      if (e.button !== 0 || !start || Math.hypot(e.clientX-start[0],e.clientY-start[1])>4 || this.props.readOnly || this.currentProgress>.001) return;
      const hit = this.pick(e);
      if (this.props.mode==="annotate" && hit && hit.look.base) {
        const normal = (hit.hit.face?.normal.clone() ?? new THREE.Vector3(0,1,0)).applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(hit.hit.object.matrixWorld));
        this.props.onPlaceAnnotation?.({ ...anchorToLocal(hit.look.base.root.matrixWorld,hit.hit.point,normal),
          partId:hit.item.accessoryId ? null : hit.item.part.id, accessoryId:hit.item.accessoryId, view:this.getCameraPose() });
      } else this.props.onSelectPart?.(hit?.item.accessoryId ? null : hit?.item.part.id ?? null);
    },opts);
    canvas.addEventListener("keydown",e => this.key(e),opts);
    document.addEventListener("visibilitychange",host.frame,opts); this.mq.addEventListener("change",host.frame,opts);
    this.io=new IntersectionObserver(entries => { this.visible=entries[0].isIntersecting; host.frame(); });
    this.io.observe(canvas);
  }
  get hasFittedMannequin() { return this.after.hasFittedMannequin; }
  get hasPatternLayout() { return this.after.base?.hasUVs ?? false; }
  get settled() { return this.after.ready && (!this.before || this.before.ready) && this.transitions === 0; }
  get display() { return this.props.compare?.mode==="toggle" && this.props.compare.showing==="before" && this.before ? this.before : this.after; }
  private load(look: Look,state:DesignState) {
    const resolve=this.props.resolveBlobUrl;
    const key=JSON.stringify([state,resolve(state.base.blobHash),...state.accessories.filter(a=>a.visible).map(a=>resolve(a.blobHash))]);
    if (this.keys.get(look)===key) return;
    this.keys.set(look,key);
    const active=()=>!this.dead && this.keys.get(look)===key;
    const first=!look.base || look.state?.base.blobHash !== state.base.blobHash;
    if (first && look===this.after) { this.notified=false; this.host.notify("loading"); this.props.onProgress?.(0); }
    const report=(error:ViewportError)=>{ if(active()) this.props.onError?.(error); };
    void look.update(state,resolve,first || this.mq.matches,p => { if(active() && look===this.after) this.props.onProgress?.(p); },report).then(()=>{
      if (!active()) return;
      if (look === this.after) {
        const size=Math.max(.001,look.bounds.getSize(new THREE.Vector3()).length());
        this.camera.near=size*.0005; this.camera.far=size*150; this.camera.updateProjectionMatrix();
        this.controls.minDistance=size*.025; this.controls.maxDistance=size*35;
        const poseKey=JSON.stringify(this.props.state.presentation.camera);
        if (this.initialHash!==this.props.state.base.blobHash || this.poseKey!==poseKey) {
          this.initialHash=this.props.state.base.blobHash; this.poseKey=poseKey;
          this.setView(this.props.state.presentation.camera ?? this.props.initialView ?? "three_quarter",{animate:false});
        }
        this.props.onProgress?.(1);
      }
      look.pattern(this.currentProgress);
      this.host.frame();
    }).catch(error => {
      if (!active()) return;
      const code=error instanceof TextureFailure ? "texture_load_failed" : "asset_load_failed";
      this.host.notify(code); report({code,message:String(error.message ?? error)});
    });
  }
  update(props:StageProps) {
    this.props=props;
    this.controls.enabled=props.interactive!==false;
    this.load(this.after,props.preview?.state ?? props.state);
    if (props.compare && !props.preview) {
      this.before ??= new Look(this.gl,this.env,this.host.frame);
      this.load(this.before,props.compare.before);
    } else if (this.before) { this.keys.delete(this.before); this.before.dispose(); this.before=undefined; }
    const progress=props.mode==="pattern" ? props.patternProgress ?? 1 : props.patternProgress ?? 0;
    if (progress!==this.lastProgress) { this.lastProgress=progress; this.setPatternProgress(progress); }
    this.host.frame();
  }
  setPatternProgress(t:number) { this.targetProgress=clampUnit(t); this.host.frame(); }
  getCameraPose():CameraPose {
    return {position:this.controls.getPosition(new THREE.Vector3(),false).toArray(),target:this.controls.getTarget(new THREE.Vector3(),false).toArray(),fov:this.camera.fov};
  }
  setView(view:StandardView|CameraPose,opts?:{animate?:boolean}) {
    const pose=typeof view==="string" ? frameView(this.after.bounds,view,this.camera.aspect) : view;
    this.camera.fov=pose.fov; this.camera.updateProjectionMatrix();
    void this.controls.setLookAt(...pose.position,...pose.target,(opts?.animate ?? true) && !this.mq.matches);
    this.controls.update(0); this.host.frame();
  }
  frame(partId?:string|null) {
    const box=new THREE.Box3();
    if(partId) for(const p of this.after.base?.parts ?? []) if(p.id===partId) box.expandByObject(p.mesh,true);
    this.setView(frameView(box.isEmpty()?this.after.bounds:box,"three_quarter",this.camera.aspect));
  }
  async captureViews(opts?:Parameters<ViewportApi["captureViews"]>[0]) { const {captureLook}=await import("./output"); return captureLook(this.gl,this.display,opts); }
  async exportGLB() { const {exportLook}=await import("./output"); return exportLook(this.gl,this.display); }
  private key(e:KeyboardEvent) {
    if (!this.controls.enabled || e.ctrlKey || e.metaKey || e.altKey) return;
    const animate=!this.mq.matches, step=Math.PI/18;
    switch(e.key.toLowerCase()) {
      case "arrowleft": void this.controls.rotate(-step,0,animate); break;
      case "arrowright": void this.controls.rotate(step,0,animate); break;
      case "arrowup": void this.controls.rotate(0,-step,animate); break;
      case "arrowdown": void this.controls.rotate(0,step,animate); break;
      case "+": case "=": void this.controls.dolly(this.controls.distance*.14,animate); break;
      case "-": void this.controls.dolly(-this.controls.distance*.14,animate); break;
      case "f": this.frame(this.props.selectedPartId); break;
      default: if (/^[1-6]$/.test(e.key)) this.setView(STANDARD_VIEWS[Number(e.key)-1]); else return;
    }
    e.preventDefault(); this.host.frame();
  }
  private hitList(look:Look) { return [...look.hits.keys()].filter(m => m.visible && (Array.isArray(m.material) || m.material.visible)); }
  private pick(e:PointerEvent) {
    const rect=this.gl.domElement.getBoundingClientRect(), x=(e.clientX-rect.left)/rect.width;
    const look=this.props.compare?.mode==="split" && this.before && x<clampUnit(this.props.compare.split ?? .5) ? this.before : this.display;
    this.ray.setFromCamera(new THREE.Vector2(x*2-1,1-2*(e.clientY-rect.top)/rect.height),this.camera);
    this.ray.far=Infinity;
    const hit=this.ray.intersectObjects(this.hitList(look),false)[0];
    return hit ? {look,hit,item:look.hits.get(hit.object as THREE.Mesh)!} : null;
  }
  private projectPins(width:number,height:number) {
    const nodes=this.host.pins.children;
    if(!nodes.length) return;
    const look=this.display, root=look.base?.root;
    const anchors = new Map<string,AnnotationAnchor>();
    this.props.annotations?.forEach(p=>anchors.set("note/"+p.id,p.anchor));
    this.props.presence?.forEach(p=>{ if(p.anchor) anchors.set("user/"+p.userId,p.anchor); });
    const hittable=this.hitList(look);
    const tolerance=Math.max(0.00001,look.bounds.getSize(new THREE.Vector3()).length()*.002);
    for (const el of nodes) {
      const node=el as HTMLElement,anchor=anchors.get(node.dataset.pin!);
      node.hidden=!root || !anchor || this.currentProgress>.04;
      if(node.hidden || !root || !anchor) continue;
      const p=new THREE.Vector3(...anchor.position).applyMatrix4(root.matrixWorld);
      const ndc=p.clone().project(this.camera);
      node.hidden=ndc.z < -1 || ndc.z > 1 || Math.abs(ndc.x)>1 || Math.abs(ndc.y)>1;
      if(node.hidden) continue;
      const dir=p.sub(this.camera.position);
      this.ray.set(this.camera.position,dir.clone().normalize()); this.ray.far=Math.max(0,dir.length()-tolerance);
      const blocked = this.ray.intersectObjects(hittable,false).length>0;
      node.style.opacity=blocked?".40":"1";
      node.style.left=(.5+ndc.x/2)*width+"px"; node.style.top=(.5-ndc.y/2)*height+"px";
    }
  }
  draw(delta:number,width:number,height:number) {
    if (!this.props || this.dead || !width || !height) return;
    const dt=Math.min(delta,.05);
    let moving=false;
    if (this.props.autoRotate && this.visible && !document.hidden && !this.mq.matches && !this.held) {
      if(performance.now()>=this.resumeAt) void this.controls.rotate(dt*.13,0,false);
      moving=true;
    }
    moving=this.controls.update(dt) || moving;
    if (this.currentProgress!==this.targetProgress) {
      const distance=this.targetProgress-this.currentProgress;
      this.currentProgress=this.mq.matches || Math.abs(distance)<.002 ? this.targetProgress : this.currentProgress+distance*(1-Math.exp(-dt*27));
      for (const look of [this.after,this.before]) look?.pattern(this.currentProgress);
      moving ||= this.currentProgress!==this.targetProgress;
    }
    const gl=this.gl, spec=this.props.compare;
    const split=spec?.mode==="split" && this.before?.ready ? Math.round(width*clampUnit(spec.split ?? .5)) : 0;
    const render=(look:Look,x:number,w:number)=>{
      if(w<=0) return;
      moving=look.tick(dt,this.camera)||moving;
      gl.setScissor(x,0,w,height); gl.setScissorTest(w!==width);
      gl.toneMappingExposure=look.exposure; gl.render(look.scene,this.camera);
      if(look===this.display) this.triangles=gl.info.render.triangles;
      const changes=this.props.preview?.changedPartIds ?? empty;
      if (!this.props.readOnly && !this.currentProgress && (this.props.selectedPartId || this.hover || changes.length)) {
        this.outline ??= new SelectionOutline();
        this.outline.render(gl,look,this.camera,this.props.selectedPartId ?? null,this.hover,changes,this.selection,this.proposal);
      }
    };
    gl.setViewport(0,0,width,height);
    if(split && this.before) render(this.before,0,split);
    render(this.display,split,width-split); gl.setScissorTest(false);
    this.projectPins(width,height); this.rendered++; this.transitions=moving?1:0;
    if (this.after.ready && (!this.before || this.before.ready) && !this.notified) {
      this.notified=true; this.host.notify(this.after.bounds.isEmpty()?"empty":"ready"); this.props.onReady?.(this);
    }
    if(moving) {
      this.slow=delta>.022 && delta<.15 ? this.slow+1 : 0; this.fast=delta<.018 ? this.fast+1 : 0;
      const dpr=gl.getPixelRatio(), cap=Math.min(devicePixelRatio,1.75);
      if(this.slow>=12 && dpr>.75) { this.host.setDpr(Math.max(.75,dpr-.25)); this.slow=0; }
      if(this.fast>=160 && dpr<cap) { this.host.setDpr(Math.min(cap,dpr+.25)); this.fast=0; }
      this.host.frame();
    }
  }
  dispose() {
    this.dead=true; this.observers.abort(); this.io.disconnect(); this.controls.dispose();
    this.after.dispose(); this.before?.dispose(); this.outline?.dispose(); this.env.dispose();
  }
}
