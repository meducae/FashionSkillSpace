import { BufferAttribute, type BufferGeometry, Mesh, Vector2 } from "three";

export interface PieceRect { w: number; h: number }

/** Deterministic largest-first shelf pack. Positions are centres in a unit square. */
export function packPieces(rects: PieceRect[], gutter = 0.026) {
  if (!rects.length) return [];
  const largest = Math.max(...rects.map(r => Math.max(r.w, r.h)), 1e-6);
  const gap = largest * gutter;
  const order = rects.map(({ w, h }, i) => ({ w, h, i })).sort((a, b) => b.h - a.h || b.w - a.w || a.i - b.i);
  const width = Math.max(largest, Math.sqrt(order.reduce((s, r) => s + (r.w + gap) * (r.h + gap), 0)) * 1.15);
  let x = 0, y = 0, row = 0, used = 0;
  const positions = Array<{x: number; y: number; scale: number}>(rects.length);
  for (const r of order) {
    if (x && x + r.w > width) { x = 0; y += row + gap; row = 0; }
    positions[r.i] = { x: x + r.w / 2, y: y + r.h / 2, scale: 1 };
    used = Math.max(used, x + r.w);
    x += r.w + gap;
    row = Math.max(row, r.h);
  }
  const height = y + row;
  const size = Math.max(height, used, 1e-6);
  return positions.map(p => ({ x: (p.x - used / 2) / size, y: (height / 2 - p.y) / size, scale: 1 / size }));
}

function islands(g: BufferGeometry) {
  const uv = g.attributes.uv, pos = g.attributes.position;
  const parent = Int32Array.from({ length: uv.count }, (_, i) => i);
  const root = (i: number) => {
    while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; }
    return i;
  };
  // glTF permits unindexed triangles and vertices split for hard normals.
  const shared = new Map<string, number>();
  for (let i = 0; i < uv.count; i++) {
    const key = [pos.getX(i), pos.getY(i), pos.getZ(i), uv.getX(i), uv.getY(i)].join("/");
    const other = shared.get(key);
    if (other === undefined) shared.set(key, i);
    else parent[i] = other;
  }
  const idx = g.index;
  for (let i = 0, end = idx?.count ?? uv.count; i + 2 < end; i += 3) {
    const a = root(idx?.getX(i) ?? i);
    parent[root(idx?.getX(i + 1) ?? i + 1)] = a;
    parent[root(idx?.getX(i + 2) ?? i + 2)] = a;
  }
  const parts = new Map<number, {verts: number[]; min: Vector2; max: Vector2}>();
  for (let i = 0; i < uv.count; i++) {
    const id = root(i);
    let p = parts.get(id);
    if (!p) { p = { verts: [], min: new Vector2(Infinity, Infinity), max: new Vector2(-Infinity, -Infinity) }; parts.set(id, p); }
    const u = uv.getX(i), v = uv.getY(i);
    p.min.x = Math.min(p.min.x, u); p.min.y = Math.min(p.min.y, v);
    p.max.x = Math.max(p.max.x, u); p.max.y = Math.max(p.max.y, v);
    p.verts.push(i);
  }
  return [...parts.values()];
}

/** Build once on first unfold. Shared geometry receives one chart per instance. */
export function preparePattern(meshes: Mesh[], disposeWithAsset: (geometry: BufferGeometry) => void) {
  const pieces = [];
  for (const mesh of meshes) {
    if (!mesh.geometry.attributes.uv) continue;
    const g = mesh.geometry.clone();
    mesh.geometry = g;
    disposeWithAsset(g);
    const uv = g.attributes.uv;
    const flat = new BufferAttribute(new Float32Array(uv.count * 2), 2);
    g.setAttribute("atelierFlat", flat);
    for (const p of islands(g)) {
      const w = p.max.x - p.min.x, h = p.max.y - p.min.y;
      if (w <= 1e-8 || h <= 1e-8) continue;
      pieces.push({ ...p, w, h, uv, flat });
    }
  }
  const packed = packPieces(pieces);
  pieces.forEach((p, i) => {
    const { x, y, scale } = packed[i];
    for (const j of p.verts) p.flat.setXY(j,
      x + (p.uv.getX(j) - p.min.x - p.w / 2) * scale,
      y + (p.uv.getY(j) - p.min.y - p.h / 2) * scale);
  });
  return pieces.length > 0;
}
