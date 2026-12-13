import { z } from "zod";
import { designStateSchema, STANDARD_VIEWS, type DesignState } from "@/contracts/design-state";
import { createInitialState } from "@/lib/design-state";
import { loadCatalog } from "@/three/catalog";

const options = z.object({
  fixture:z.string().max(100).optional(),state:z.string().max(350000).optional(), view:z.enum(STANDARD_VIEWS).default("three_quarter"),
  size:z.coerce.number().int().min(32).max(4096).default(1024), mode:z.enum(["navigate","annotate","pattern"]).default("navigate"),
  pattern:z.coerce.number().min(0).max(1).optional(),split:z.coerce.number().min(0).max(1).default(.5),
  compare:z.enum(["split","before","after"]).optional(), preview:z.enum(["1"]).optional(), pins:z.enum(["1"]).optional(),
  selected:z.string().optional(), env:z.enum(["atelier","studio","daylight","evening"]).optional(),
  material:z.string().max(64).optional(), action:z.enum(["capture","export","swatch","bench","roundtrip","interaction","recovery"]).optional(),
  batch:z.literal("1").optional(), background:z.enum(["transparent","studio"]).optional(), mannequin:z.enum(["0","1"]).optional(), clean:z.enum(["1"]).optional(),
});
export type LabInput=Awaited<ReturnType<typeof labInput>>;
export async function labInput(search:string) {
  const q=options.parse(Object.fromEntries(new URLSearchParams(search)));
  const blobs=new Map<string,string>();
  let state:DesignState, partId="p0-shell";
  if(q.fixture==="seed-preview") {
    // The local seed CLI serves this fixture only in its own Playwright page.
    const response=await fetch("/internal/render/fixture",{cache:"no-store"});
    if(!response.ok) throw new Error("Seed preview fixture unavailable");
    state=designStateSchema.parse(await response.json());
    partId=Object.keys(state.parts)[0] ?? partId;
  } else if(q.state) {
    const bytes=Uint8Array.from(atob(q.state.replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0));
    state=designStateSchema.parse(JSON.parse(new TextDecoder().decode(bytes)));
    partId=Object.keys(state.parts)[0] ?? partId;
  } else {
    const catalog=await loadCatalog().catch(()=>null);
    const fixture=q.fixture ?? catalog?.garments[0]?.id ?? "Corset";
    const asset=[...(catalog?.garments ?? []),...(catalog?.accessories ?? [])].find(a=>a.id===fixture);
    const hash=fixture==="dress" ? "70d130f7289395ec08ec200c335e2e9e5b6459a4a0264fc64016642803da3ee7" : "0".repeat(64);
    state=createInitialState({assetId:fixture,blobHash:hash});
    state.presentation.mannequin=false;
    if(asset) {blobs.set(hash,asset.file);partId=asset.manifest.parts[0]?.id ?? partId;}
    else if(fixture!=="dress") {
      if(!["Corset","MaterialsVariantsShoe","swatch","no-uv","benchmark"].includes(fixture)) throw new Error("Unknown fixture");
      blobs.set(hash,"/internal/3d-lab/fixture?name="+fixture);
      if(fixture==="Corset") partId="p0-corset-o";
      if(fixture==="MaterialsVariantsShoe") partId="p0-phong1sg";
    }
  }
  if(q.mannequin!==undefined) state.presentation.mannequin=q.mannequin==="1";
  if(q.env) state.presentation.environment=q.env;
  if(q.material) state.parts[partId]={...state.parts[partId],material:q.material};
  return {q,state,partId,resolve:(hash:string)=>blobs.get(hash) ?? "/api/blobs/"+hash};
}
