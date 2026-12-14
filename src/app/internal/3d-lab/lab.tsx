"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { AnnotationAnchor, ViewportAnnotation, ViewportApi } from "@/contracts/viewport";
import { applyPatch, changedPartIds } from "@/lib/design-state";
import { AtelierViewport } from "@/three/viewport";
import { useEngineLabels } from "@/three/labels";
import type { Engine } from "@/three/engine";
import { labInput, type LabInput } from "./inputs";

declare global { interface Window {
  __ATELIER_READY__?:boolean; __ATELIER_ERROR__?:string; __ATELIER_API__?:ViewportApi;
  __ATELIER_RESULT__?:Record<string,unknown>;
} }
const nextFrame=()=>new Promise<void>(r=>requestAnimationFrame(()=>r()));
function fail(e:unknown) {
  window.__ATELIER_ERROR__=e instanceof Error?e.message:String(e);
  console.error("ATELIER lab",window.__ATELIER_ERROR__);
}
export default function Lab({renderOnly}:{renderOnly:boolean}) {
  const [input,setInput]=useState<LabInput|null>(null), [error,setError]=useState("");
  useEffect(()=>{let live=true;window.__ATELIER_READY__=false;delete window.__ATELIER_ERROR__;
    void labInput(location.search).then(i=>{if(live)setInput(i);},e=>{if(live){fail(e);setError(String(e));}});
    return ()=>{live=false;delete window.__ATELIER_API__;};
  },[]);
  return error?<output role="alert">{error}</output>:input?<Harness input={input} renderOnly={renderOnly}/>:null;
}
function Harness({input,renderOnly}:{input:LabInput;renderOnly:boolean}) {
  const {q,state,partId}=input,t=useEngineLabels();
  const [mode,setMode]=useState(q.mode),[progress,setProgress]=useState(q.pattern ?? (q.mode==="pattern"?1:0));
  const [compare,setCompare]=useState(q.compare),[preview,setPreview]=useState(!!q.preview);
  const [selected,setSelected]=useState(q.selected==="1"?partId:q.selected),[notes,setNotes]=useState<ViewportAnnotation[]>([]);
  const [active,setActive]=useState<string|null>(null),[result,setResult]=useState<string>(""),[error,setError]=useState("");
  const [output,setOutput]=useState<string>(), api=useRef<Engine|null>(null), job=useRef(0);
  const studio=useRef<HTMLDivElement>(null);
  const urls=useRef(new Set<string>());
  const makeURL=(blob:Blob)=>{const url=URL.createObjectURL(blob);urls.current.add(url);return url;};
  const report=useCallback((e:unknown)=>{fail(e);setError(String(e));},[]);
  useEffect(()=>{const created=urls.current;return ()=>{job.current++;created.forEach(s=>URL.revokeObjectURL(s));};},[]);
  const before=applyPatch(state,[{op:"set_part",partId,set:{color:"#8194af",roughness:.34}}]);
  const proposed=applyPatch(state,[{op:"set_part",partId,set:{color:"#ab544f",roughness:.62,sheen:.55}}]);
  const pin=(anchor:AnnotationAnchor)=>setNotes(n=>[...n,{id:"n"+n.length,kind:n.length%2?"fit":"note",status:"open",label:String(n.length+1),anchor,color:n.length%2?"#ab725f":"#7d95ff"}]);
  const save=async(kind:"capture"|"export")=>{
    const a=api.current;if(!a)return;
    const blob=kind==="export"?await a.exportGLB():(await a.captureViews({views:[q.view],size:q.size}))[0].blob;
    const link=document.createElement("a");link.href=makeURL(blob);link.download=state.base.assetId+(kind==="export"?".glb":".png");link.click();
  };
  const ready=async(a:ViewportApi)=>{
    const e=a as Engine, id=++job.current;api.current=e;window.__ATELIER_API__=a;
    a.setView(q.view,{animate:false});
    if(q.pins || q.action==="interaction") {
      const {Raycaster,Vector2}=await import("three");
      const hits=e.after.base?.parts.map(p=>p.mesh) ?? [];
      const pins:ViewportAnnotation[]=[];
      for(const [x,y] of [[.035,.18],[-.05,-.28],[.08,.42]]) {
        const r=new Raycaster();r.setFromCamera(new Vector2(x,y),e.camera);const hit=r.intersectObjects(hits,false)[0];
        if(hit) pins.push({id:"n"+pins.length,label:String(pins.length+1),kind:(["note","fit","ai"] as const)[pins.length],status:pins.length===2?"resolved":"open",
          color:["#7d95ff","#b38a68","#819b88"][pins.length],anchor:{position:hit.point.toArray(),normal:hit.face?.normal.toArray() ?? [0,0,1],partId,view:a.getCameraPose()}});
      }
      setNotes(pins);setActive(pins[0]?.id ?? null);
    }
    for(let i=0;i<150;i++){await nextFrame();if(id!==job.current)return;if(i>2 && e.settled)break;}
    if((renderOnly && !q.batch) || q.action==="capture") {
      const [image]=await a.captureViews({views:[q.view],size:q.size,background:q.background});
      const url=makeURL(image.blob);const img=new Image();img.src=url;await img.decode();if(id!==job.current)return;setOutput(url);
    } else if(q.action==="export" || q.action==="roundtrip") {
      const b=await a.exportGLB();
      const {GLTFLoader}=await import("three/addons/loaders/GLTFLoader.js");
      const read=await new GLTFLoader().parseAsync(await b.arrayBuffer(),"");
      setResult(b.size+" B");window.__ATELIER_RESULT__={bytes:b.size,children:read.scene.children.length};
    } else if(q.action==="swatch" || q.action==="bench" || q.action==="interaction" || q.action==="recovery") {
      const {measure}=await import("./measure"); window.__ATELIER_RESULT__=await measure(q.action,e);
    }
    await nextFrame();await nextFrame();
    if(id===job.current){console.info("ATELIER result",JSON.stringify(window.__ATELIER_RESULT__ ?? {triangles:e.triangles,hasFittedMannequin:e.hasFittedMannequin}));window.__ATELIER_READY__=true;}
  };
  const actions=!renderOnly && !q.clean;
  return <main ref={studio} data-surface="atelier" style={{position:"fixed",inset:0,background:"var(--a-viewport)"}}>
    <div style={{position:"absolute",inset:0,visibility:renderOnly && output ? "hidden" : "visible"}}><AtelierViewport state={state} resolveBlobUrl={input.resolve} mode={mode} patternProgress={progress} selectedPartId={selected}
      onSelectPart={p=>setSelected(p ?? undefined)} annotations={notes} activeAnnotationId={active} onAnnotationClick={setActive} onPlaceAnnotation={pin}
      presence={notes[1]?[{userId:"lab",name:"Atelier",anchor:{...notes[1].anchor,position:[notes[1].anchor.position[0]*1.25,notes[1].anchor.position[1]*1.02,notes[1].anchor.position[2]]},color:"#b38a68"}]:[]}
      compare={compare?{before,mode:compare==="split"?"split":"toggle",split:q.split,showing:compare==="before"?"before":"after"}:null}
      preview={preview?{state:proposed,changedPartIds:changedPartIds(state,proposed)}:null}
      onReady={a=>{void ready(a).catch(report);}} onError={e=>report(e.code+" "+e.message)}/></div>
    {output && <img alt={t("capture")} src={output} width={q.size} height={q.size} style={{position:"absolute",inset:0,margin:"auto",maxWidth:"100%",maxHeight:"100%",objectFit:"contain"}}/>}
    {error && <output role="alert" style={{position:"absolute",top:0,background:"var(--a-surface)",color:"var(--a-ink)"}}>{error}</output>}
    {actions && <div aria-label={t("lab")} style={{position:"absolute",bottom:16,left:"50%",transform:"translateX(-50%)",display:"flex",gap:12,alignItems:"center",borderRadius:"var(--radius-toolbar)",padding:"8px 14px",background:"var(--a-surface)",color:"var(--a-ink)"}}>
      <button onClick={()=>setSelected(selected?undefined:partId)}>{t("select")}</button>
      <button aria-pressed={mode==="annotate"} onClick={()=>setMode(mode==="annotate"?"navigate":"annotate")}>{t("annotate")}</button>
      <button aria-pressed={!!compare} onClick={()=>setCompare(compare?undefined:"split")}>{t("compare")}</button>
      <button aria-pressed={preview} onClick={()=>setPreview(v=>!v)}>{t("preview")}</button>
      <label>{t("pattern")} <input type="range" min="0" max="1" step=".01" value={progress} onChange={ev=>{setMode("pattern");setProgress(+ev.target.value);}}/></label>
      <button onClick={()=>void save("capture").catch(report)}>{t("capture")}</button><button onClick={()=>void save("export").catch(report)}>{t("export")}</button>{result && <output>{result}</output>}
    </div>}
  </main>;
}
