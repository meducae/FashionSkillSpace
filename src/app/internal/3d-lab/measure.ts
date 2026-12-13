import { Vector3 } from "three";
import type { Engine } from "@/three/engine";
import { deltaE00,srgbToLab } from "./colour";
const frame=()=>new Promise<number>(r=>requestAnimationFrame(r));
export async function measure(kind:"swatch"|"bench"|"interaction"|"recovery",e:Engine) {
  if(kind==="swatch"){
    e.setView("front",{animate:false}); e.gl.render(e.after.scene,e.camera);
    const ctx=e.gl.getContext(),pixel=new Uint8Array(4);
    ctx.readPixels(ctx.drawingBufferWidth>>1,ctx.drawingBufferHeight>>1,1,1,ctx.RGBA,ctx.UNSIGNED_BYTE,pixel);
    const rgb:[number,number,number]=[pixel[0],pixel[1],pixel[2]];
    const delta=deltaE00(srgbToLab([122,46,42]),srgbToLab(rgb));
    const result={rgb,deltaE00:+delta.toFixed(3),pass:delta<=5}; console.info("ATELIER calibration",JSON.stringify(result));
    if(!result.pass)throw new Error("Swatch exceeds ΔE00 5: "+JSON.stringify(result));
    return result;
  }
  if(kind==="recovery"){
    if(sessionStorage.getItem("atelier-lab-loss")==="pending"){
      sessionStorage.removeItem("atelier-lab-loss");delete window.__ATELIER_ERROR__;return {restored:true,triangles:e.triangles};
    }
    sessionStorage.setItem("atelier-lab-loss","pending");e.gl.forceContextLoss();
    setTimeout(()=>e.gl.forceContextRestore(),150);
    return {restoring:true};
  }
  if(kind==="interaction"){
    const pose=JSON.stringify(e.getCameraPose()), [image]=await e.captureViews({views:["back"],size:128,background:"transparent"});
    const restored=JSON.stringify(e.getCameraPose())===pose;
    if(!restored || !image.blob.size)throw new Error("Capture changed camera or returned empty PNG");
    const c=e.gl.domElement, b=c.getBoundingClientRect();
    for(const type of ["pointerdown","pointerup"])c.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerType:"mouse",clientX:b.x+b.width/2,clientY:b.y+b.height/2,button:0}));
    c.dispatchEvent(new KeyboardEvent("keydown",{bubbles:true,key:"2"}));for(let i=0;i<70;i++)await frame();
    return {captureBytes:image.blob.size,cameraPreserved:restored,pins:document.querySelectorAll("[data-pin]").length,cameraMoved:JSON.stringify(e.getCameraPose())!==pose};
  }
  const pose=e.getCameraPose(),target=new Vector3(...pose.target),offset=new Vector3(...pose.position).sub(target);
  const times:number[]=[], start=e.rendered;
  let last=await frame();
  for(let i=0;i<145;i++){
    const position=offset.clone().applyAxisAngle(new Vector3(0,1,0),i*.009).add(target).toArray();
    e.setView({...pose,position},{animate:false});
    const now=await frame();if(i>=25)times.push(now-last);last=now;
  }
  const draws=e.rendered-start;
  for(let i=0;i<10;i++)await frame();
  const idle=e.rendered;
  for(let i=0;i<60;i++)await frame();
  times.sort((a,b)=>a-b);
  return {triangles:e.triangles,draws,css:[e.gl.domElement.clientWidth,e.gl.domElement.clientHeight],dpr:e.gl.getPixelRatio(),frames:times.length,
    fps:+(1000*times.length/times.reduce((s,n)=>s+n,0)).toFixed(2),p95Ms:+times[Math.floor(times.length*.95)].toFixed(2),idleDraws:e.rendered-idle};
}
