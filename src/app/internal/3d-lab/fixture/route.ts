import { readFile } from "node:fs/promises";
import path from "node:path";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Document, NodeIO, Accessor } from "@gltf-transform/core";

const nameSchema=z.enum(["Corset","MaterialsVariantsShoe","swatch","benchmark","no-uv"]);
function calibrationAsset(name:"swatch"|"benchmark"|"no-uv") {
  const doc=new Document(), buffer=doc.createBuffer(), scene=doc.createScene(), material=doc.createMaterial("Shell")
    .setBaseColorFactor([0.19461783,0.02732089,0.02315337,1]).setMetallicFactor(0).setRoughnessFactor(.62).setDoubleSided(true);
  const pos:number[]=[], normal:number[]=[], uv:number[]=[], index:number[]=[];
  const rings=name==="benchmark"?300:1, cols=name==="benchmark"?500:1;
  for(let y=0;y<=rings;y++) for(let x=0;x<=cols;x++) {
    const v=y/rings,u=x/cols,a=2*Math.PI*u;
    if(name==="benchmark") {
      const waist=.13*Math.exp(-Math.pow((v-.56)/.12,2));
      const r=.32+.23*(1-v)**2-waist+(.012+.036*(1-v)**2)*Math.cos(32*a);
      const dr=-32*(.012+.036*(1-v)**2)*Math.sin(32*a);
      const dy=-.46*(1-v)+waist*2*(v-.56)/(.12*.12)-.072*(1-v)*Math.cos(32*a);
      pos.push(r*Math.sin(a),v*1.5,r*Math.cos(a)*.76);
      const n=[.76*(r*Math.sin(a)-dr*Math.cos(a)), -.76*r*dy/1.5, r*Math.cos(a)+dr*Math.sin(a)];
      const len=Math.hypot(...n);normal.push(...n.map(i=>i/len));
    } else { pos.push(u-.5,v-.5,0); normal.push(0,0,1); }
    uv.push(u,v);
    if(x<cols && y<rings){const i=y*(cols+1)+x;index.push(i,i+1,i+cols+1,i+1,i+cols+2,i+cols+1);}
  }
  const acc=(array: Float32Array<ArrayBuffer>|Uint32Array<ArrayBuffer>,type: "VEC2"|"VEC3"|"SCALAR")=>doc.createAccessor().setBuffer(buffer).setType(Accessor.Type[type]).setArray(array);
  const primitive=doc.createPrimitive().setAttribute("POSITION",acc(new Float32Array(pos),"VEC3"))
    .setAttribute("NORMAL",acc(new Float32Array(normal),"VEC3")).setIndices(acc(new Uint32Array(index),"SCALAR")).setMaterial(material);
  if(name!=="no-uv") primitive.setAttribute("TEXCOORD_0",acc(new Float32Array(uv),"VEC2"));
  scene.addChild(doc.createNode().setMesh(doc.createMesh().addPrimitive(primitive)));
  return new NodeIO().writeBinary(doc);
}
export async function GET(req:Request) {
  if(process.env.NODE_ENV==="production" && process.env.ATELIER_INTERNAL_ROUTES!=="1") notFound();
  const parsed=nameSchema.safeParse(new URL(req.url).searchParams.get("name"));
  if(!parsed.success) notFound();
  const name=parsed.data;
  const bytes=name==="Corset" || name==="MaterialsVariantsShoe" ? await readFile(path.join(process.cwd(),"assets-lab","engine",name+".glb")).catch(()=>null) : await calibrationAsset(name);
  if(!bytes) notFound();
  return new Response(new Uint8Array(bytes),{headers:{"Content-Type":"model/gltf-binary","Content-Length":String(bytes.byteLength),"Cache-Control":"private, max-age=3600"}});
}
