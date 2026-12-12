import { Box3, Matrix3, Matrix4, Vector3 } from "three";
import type { CameraPose, StandardView, Vec3 } from "@/contracts/design-state";

const directions: Record<StandardView, Vec3> = {
  front: [0, 0, 1], back: [0, 0, -1], left: [-1, 0, 0], right: [1, 0, 0],
  three_quarter: [0.64, 0.17, 1], detail: [0.32, 0.09, 1],
};

/** Fit the eight authored bounds corners against the actual perspective frustum. */
export function frameView(bounds: Box3, view: StandardView, aspect = 1, fov = 32): CameraPose {
  const box = bounds.isEmpty() ? new Box3(new Vector3(-0.5, 0, -0.5), new Vector3(0.5, 1, 0.5)) : bounds;
  const target = box.getCenter(new Vector3());
  const back = new Vector3(...directions[view]).normalize();
  const right = new Vector3(0, 1, 0).cross(back).normalize();
  const up = back.clone().cross(right);
  const slope = Math.tan(fov * Math.PI / 360);
  let distance = 0.001;
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
    const p = new Vector3(x, y, z).sub(target);
    const halfHeight = Math.max(Math.abs(p.dot(right)) / Math.max(aspect, 0.01), Math.abs(p.dot(up)));
    distance = Math.max(distance, p.dot(back) + halfHeight / (0.83 * slope));
  }
  if (view === "detail") {
    target.y += (box.max.y - box.min.y) * 0.14;
    distance *= 0.64;
  }
  return { target: target.toArray(), position: back.multiplyScalar(distance).add(target).toArray(), fov };
}

export function anchorToLocal(rootWorld: Matrix4, point: Vector3, worldNormal: Vector3) {
  const inverse = rootWorld.clone().invert();
  return {
    position: point.clone().applyMatrix4(inverse).toArray(),
    normal: worldNormal.clone().applyNormalMatrix(new Matrix3().getNormalMatrix(inverse)).toArray(),
  };
}
export const clampUnit = (n: number) => Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0;
export const ease = (n: number) => n * n * (3 - 2 * n);
