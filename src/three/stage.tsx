"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Component, useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { NeutralToneMapping, PerspectiveCamera, SRGBColorSpace } from "three";
import type { ViewportError } from "@/contracts/viewport";
import { Engine, type StageProps } from "./engine";
import { useEngineLabels } from "./labels";
import { clampUnit } from "./math";
import css from "./stage.module.css";

type Status = "loading" | "ready" | "empty" | ViewportError["code"];
class WebGLBoundary extends Component<{children: ReactNode; fail: (error: ViewportError) => void},{failed:boolean}> {
  state = {failed:false};
  static getDerivedStateFromError() { return {failed:true}; }
  componentDidCatch(error: unknown) {
    console.error("ATELIER viewport", error);
    const detail = error instanceof Error ? error.message : String(error);
    const probe = document.createElement("canvas").getContext("webgl2");
    const code = probe ? "unknown" : "webgl_unavailable";
    probe?.getExtension("WEBGL_lose_context")?.loseContext();
    this.props.fail({code, message: probe ? "Viewport failed" : "WebGL2 renderer unavailable", detail});
  }
  render() { return this.state.failed ? null : this.props.children; }
}
function Driver({props,pins,notify,restored,label}:{props:StageProps; pins:RefObject<HTMLDivElement|null>; notify:(s:Status)=>void; restored:()=>void; label:string}) {
  const { gl, camera, invalidate, setDpr } = useThree();
  const engine=useRef<Engine|null>(null);
  useEffect(()=>{
    if (!pins.current || !(camera instanceof PerspectiveCamera)) return;
    const e=new Engine(gl,camera,{pins:pins.current, frame:invalidate, setDpr, notify}); engine.current=e;
    const canvas=gl.domElement;
    const lost=(event:Event)=>{ event.preventDefault(); notify("context_lost"); e.props?.onError?.({code:"context_lost",message:"WebGL context lost"}); };
    canvas.addEventListener("webglcontextlost",lost); canvas.addEventListener("webglcontextrestored",restored);
    return ()=>{ canvas.removeEventListener("webglcontextlost",lost); canvas.removeEventListener("webglcontextrestored",restored); engine.current=null; e.dispose(); };
  },[gl,camera,invalidate,setDpr,pins,notify,restored]);
  useEffect(()=>{ gl.domElement.setAttribute("tabindex",props.interactive===false ? "-1" : "0"); gl.domElement.setAttribute("aria-label",label); engine.current?.update(props); },[props,gl,label]);
  useFrame((s,dt)=>engine.current?.draw(dt,s.size.width,s.size.height),1);
  return null;
}
const pinStyle = (color?:string) => {
  const style: Record<string,string>={};
  if(color) {
    style["--pin-color"]=color;
    if(/^#[a-f\d]{6}$/i.test(color)) {
      const [r,g,b]=[1,3,5].map(i=>Number.parseInt(color.slice(i,i+2),16));
      style["--pin-ink"]=(r*.299+g*.587+b*.114)>145 ? "#121212" : "#ffffff";
    }
  }
  return style as CSSProperties;
};
export function Stage(props:StageProps) {
  const pins=useRef<HTMLDivElement>(null);
  const [hasPatternLayout,setHasPatternLayout]=useState<boolean>();
  const [status,setStatus]=useState<Status>("loading"), [epoch,setEpoch]=useState(0);
  const restored=useCallback(()=>{setStatus("loading");setEpoch(n=>n+1);},[]);
  const t=useEngineLabels();
  const fail=(error: ViewportError)=>{ setStatus(error.code); props.onError?.(error); };
  const split=props.compare?.mode==="split" && !props.preview ? clampUnit(props.compare.split ?? .5) : null;
  const background=(props.preview?.state ?? (props.compare?.mode==="toggle" && props.compare.showing==="before" ? props.compare.before : props.state)).presentation.background;
  const carbon=background.toLowerCase()==="#1e2227" || (props.compare?.mode==="split" && props.compare.before.presentation.background.toLowerCase()==="#1e2227");
  return <div data-surface={carbon ? "atelier" : undefined} className={[css.host,carbon && css.carbon,props.className].filter(Boolean).join(" ")} style={{backgroundColor:carbon ? "var(--a-viewport)" : background}}>
    <WebGLBoundary key={epoch} fail={fail}>
      <Canvas frameloop="demand" dpr={[1,1.75]} gl={{antialias:true,alpha:true,toneMapping:NeutralToneMapping,outputColorSpace:SRGBColorSpace}}
        camera={{fov:32,position:[0,0,3]}}>
        <Driver props={{...props,onReady:a=>{setHasPatternLayout((a as Engine).hasPatternLayout);props.onReady?.(a);}}} pins={pins} label={t("canvas")} notify={setStatus} restored={restored}/>
      </Canvas>
    </WebGLBoundary>
    {split!==null && <div className={css.divider} style={{left:split*100+"%"}}/>}
    <div className={css.overlay} ref={pins}>
      {props.annotations?.map(p=>{
        const attrs={className:css.pin,"data-pin":"note/"+p.id,"data-active":p.id===props.activeAnnotationId,"data-kind":p.kind,"data-status":p.status, style:pinStyle(p.color), "aria-label":t(p.kind,{label:p.label})+", "+t(p.status)};
        return props.onAnnotationClick ? <button type="button" key={p.id} {...attrs} onClick={()=>props.onAnnotationClick?.(p.id)}>{p.label}</button> : <span key={p.id} {...attrs}>{p.label}</span>;
      })}
      {props.presence?.filter(p=>p.anchor).map(p=><span key={p.userId} className={css.pin+" "+css.presence} data-pin={"user/"+p.userId} style={pinStyle(p.color)} aria-label={p.name} title={p.name}/>)}
    </div>
    {status!=="ready" ? <span role="status" className={css.status}>{t(status)}</span>
      : props.mode==="pattern" && hasPatternLayout===false ? <span role="status" className={css.status}>{t("noUV")}</span> : null}
  </div>;
}
