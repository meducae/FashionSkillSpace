import { Box3, Matrix4, Triangle, Vector3 } from "three";
import type { Asset } from "./asset";

export interface FormFit { scale: number; position: Vector3 }

function surfaces(asset: Asset) {
  asset.root.updateWorldMatrix(true, true);
  const inverse = asset.root.matrixWorld.clone().invert();
  return asset.parts.map(({mesh, id}) => {
    const matrix = new Matrix4().multiplyMatrices(inverse, mesh.matrixWorld);
    const vertices = Array.from({length:mesh.geometry.attributes.position.count}, (_, i) =>
      mesh.getVertexPosition(i, new Vector3()).applyMatrix4(matrix));
    return { id, name: mesh.name, vertices, index: mesh.geometry.index };
  });
}
type Surface = ReturnType<typeof surfaces>[number];

function upperCentre(parts: Surface[], bounds: Box3, band: number) {
  const top = new Box3();
  for (const part of parts) for (const v of part.vertices)
    if (v.y >= bounds.max.y - band) top.expandByPoint(v);
  return top.getCenter(new Vector3());
}

/** Voxelise the garment surface. A shared occupied cell rejects the transform conservatively,
 * including rear panels, sleeves, trim and the form's hardware. Work runs once per pair. */
function garmentGrid(parts: Surface[], bounds: Box3) {
  const dim = bounds.getSize(new Vector3());
  const step = Math.max(dim.x,dim.y,dim.z) / 96;
  const origin = bounds.min.clone().addScalar(-step);
  const nx = Math.ceil(dim.x/step)+3, ny = Math.ceil(dim.y/step)+3, nz = Math.ceil(dim.z/step)+3;
  const occupied = new Uint8Array(nx*ny*nz);
  const cell = new Box3(), triangle = new Triangle(), verticesBox = new Box3(), lo = new Vector3(), hi = new Vector3();
  const unit = new Vector3(step,step,step);
  const coord = (v: Vector3, out: Vector3) => out.copy(v).sub(origin).divideScalar(step).floor();
  function scan(parts: Surface[], transform?: FormFit) {
    for (const { vertices,index } of parts) {
      const points = transform ? vertices.map(v=>v.clone().multiplyScalar(transform.scale).add(transform.position)) : vertices;
      for (let i=0, n=index?.count ?? points.length; i+2<n; i+=3) {
        triangle.set(points[index?.getX(i) ?? i],points[index?.getX(i+1) ?? i+1],points[index?.getX(i+2) ?? i+2]);
        verticesBox.makeEmpty().expandByPoint(triangle.a).expandByPoint(triangle.b).expandByPoint(triangle.c);
        // Reserve a physical clearance around the cloth, even across neighbouring voxel faces.
        const inset = transform ? 0 : step*.25;
        verticesBox.expandByScalar(inset);
        coord(verticesBox.min,lo); coord(verticesBox.max,hi);
        for (let z=Math.max(0,lo.z);z<=Math.min(hi.z,nz-1);z++)
          for (let y=Math.max(0,lo.y);y<=Math.min(hi.y,ny-1);y++)
            for (let x=Math.max(0,lo.x);x<=Math.min(hi.x,nx-1);x++) {
              const k=(z*ny+y)*nx+x;
              if (Boolean(occupied[k]) !== Boolean(transform)) continue;
              cell.min.set(x,y,z).multiplyScalar(step).add(origin);cell.max.copy(cell.min).add(unit); cell.expandByScalar(inset);
              if (!cell.intersectsTriangle(triangle)) continue;
              if (transform) return true;
              occupied[k]=1;
            }
      }
    }
    return false;
  }
  scan(parts);
  function enclosed(point: Vector3) {
    const {x,y,z}=coord(point,lo);
    if(x<0 || x>=nx || y<0 || y>=ny || z<0 || z>=nz) return false;
    let front=false,back=false;
    for(let k=0;k<nz;k++) if(occupied[(k*ny+y)*nx+x]) {
      if(k<z-1) back=true;
      if(k>z+1) front=true;
    }
    return front && back;
  }
  function midDepth(xWorld:number,yWorld:number) {
    const x=Math.floor((xWorld-origin.x)/step), y=Math.floor((yWorld-origin.y)/step);
    if(x<0 || x>=nx || y<0 || y>=ny) return undefined;
    let near=nz, far=-1;
    for(let z=0;z<nz;z++) if(occupied[(z*ny+y)*nx+x]) {near=Math.min(near,z);far=z;}
    return far-near>3 ? origin.z+(near+far+1)*step/2 : undefined;
  }
  return {scan,enclosed,midDepth};
}

export function supportsTorsoForm(category?: string) {
  return /^(shirt|blouse|top|dress|jacket|coat|outerwear|knitwear|sweater|vest|bodice)$/i.test(category ?? "");
}

export function fitMannequin(base:Asset, form:Asset, category?:string): FormFit | null {
  if (!supportsTorsoForm(category) && !base.parts.some(p => /collar|neckline/i.test(p.id))) return null;
  const garment=surfaces(base);
  const collar=garment.filter(p=>/collar|neckline/i.test(p.id));
  const body=surfaces(form);
  const torso=body.filter(p=>/torso|linen/i.test(p.id+" "+p.name));
  if(!torso.length) return null;
  const bounds=base.bounds, dimensions=bounds.getSize(new Vector3());
  const torsoBounds=new Box3();
  for(const p of torso) for(const v of p.vertices) torsoBounds.expandByPoint(v);
  const torsoSize=torsoBounds.getSize(new Vector3());
  if(Math.min(dimensions.x,dimensions.y,dimensions.z,torsoSize.x,torsoSize.y,torsoSize.z)<=0) return null;
  const neckBounds=new Box3();
  const neckParts=collar.length?collar:garment;
  for(const p of neckParts) for(const v of p.vertices) neckBounds.expandByPoint(v);
  const neck=collar.length ? neckBounds.getCenter(new Vector3()) : upperCentre(neckParts,neckBounds,dimensions.y*.045);
  const formNeck=upperCentre(torso,torsoBounds,torsoSize.y*.04);
  // Set the linen neck just below the opening. The finial extends above it.
  neck.y=collar.length ? neckBounds.min.y+(neckBounds.max.y-neckBounds.min.y)*.38 : neckBounds.max.y-dimensions.y*.075;
  formNeck.y=torsoBounds.max.y;
  const initial=Math.min(dimensions.x/torsoSize.x,dimensions.z/torsoSize.z,dimensions.y/torsoSize.y)*.96;
  const grid=garmentGrid(garment,bounds);
  const middle=torsoBounds.getCenter(new Vector3());
  // Shoulder seams sit above the front neckline. Search the depth of the opening and
  // collar drop before reducing the torso further, prioritising the largest clean fit.
  for(let i=0;i<=8;i++) {
    const scale=initial*(1-i*.055);
    for(const drop of [0,.035,.07]) for(const depth of [0,.045,-.045,.09,-.09]) {
      const position=neck.clone().addScaledVector(formNeck,-scale);
      position.y-=dimensions.y*drop;
      const chestY=position.y+(torsoBounds.min.y+torsoSize.y*.67)*scale;
      const centreZ=grid.midDepth(position.x+middle.x*scale,chestY);
      if(centreZ!==undefined) position.z=centreZ-middle.z*scale;
      position.z+=dimensions.z*depth;
      const fit={scale,position};
      const inside=[.34,.57,.75].every(f=>{
        const p=middle.clone();p.y=torsoBounds.min.y+torsoSize.y*f;
        return grid.enclosed(p.multiplyScalar(scale).add(position));
      });
      if(inside && !grid.scan(body,fit)) return fit;
    }
  }
  return null;
}
