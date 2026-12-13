"use client";

import { useEffect, useRef } from "react";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import type { FabricMaterial, LibraryAsset } from "@/contracts/asset";

// A 31 × 37 cm hanging cutting with a gently gathered top and a loose bias fold.
async function fabricCutting(fabric: FabricMaterial) {
  const surface = new T.PlaneGeometry(.31, .37, 120, 100);
  const pos = surface.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = surface.attributes.uv.getX(i), v = surface.attributes.uv.getY(i);
    const fold = Math.sin(11*u + 1.4*v + 1.7*v*v);
    const x = pos.getX(i) * (1-.14*v) + .023*v*v;
    const y = pos.getY(i) - .027*Math.sin(Math.PI*u)*(1-.65*v) + .014*(u-.5);
    const z = .026*fold + .008*Math.sin(22*u+1.3*v) + .025*(1-v)*(1-v)*Math.cos(6*u);
    pos.setXYZ(i, x, y, z);
  }
  surface.computeVertexNormals();
  const loader = new T.TextureLoader();
  const maps = Object.fromEntries(await Promise.all(Object.entries(fabric.maps).map(async ([slot, url]) => {
    if (!url) return [slot, null];
    const texture = await loader.loadAsync(url);
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    texture.repeat.set(31/fabric.tileSizeCm, 37/fabric.tileSizeCm * texture.image.width/texture.image.height);
    texture.colorSpace = slot === "baseColor" ? T.SRGBColorSpace : T.NoColorSpace;
    texture.anisotropy = 8;
    return [slot, texture];
  })));
  const material = new T.MeshPhysicalMaterial({
    color: fabric.defaults.color, map: maps.baseColor, normalMap: maps.normal, roughnessMap: maps.roughness,
    aoMap: maps.ao, roughness: fabric.defaults.roughness, metalness: fabric.defaults.metalness,
    sheen: fabric.defaults.sheen, sheenColor: fabric.defaults.sheenColor,
    sheenRoughness: fabric.defaults.sheenRoughness, side: T.DoubleSide,
  });
  return new T.Mesh(surface, material);
}

type PreviewProps = { item: LibraryAsset | FabricMaterial; label: string; environment?: string };
export function Preview({ item, label, environment }: PreviewProps) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = host.current!;
    const status = window as Window & { __ATELIER_READY__?: boolean };
    status.__ATELIER_READY__ = false;
    let active = true;
    const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    const width = element.clientWidth, height = element.clientHeight;
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = T.NeutralToneMapping;
    renderer.toneMappingExposure = 1;
    element.appendChild(renderer.domElement);
    const scene = new T.Scene();
    scene.background = null;
    async function paint() {
      const [model, hdri] = await Promise.all([
        "file" in item ? new GLTFLoader().loadAsync(item.file).then((gltf) => gltf.scene) : fabricCutting(item),
        environment ? new HDRLoader().loadAsync(environment) : null,
      ]);
      if (!active) return;
      if (hdri) {
        hdri.mapping = T.EquirectangularReflectionMapping;
        scene.environment = hdri;
        scene.environmentIntensity = .72;
      }
      const key = new T.DirectionalLight(0xfffaf4, 2.1);
      key.position.set(-2, 3, 4);
      const rim = new T.DirectionalLight(0xe4f0ff, 1.45);
      rim.position.set(3, 2, -2);
      scene.add(key, rim, model);
      const box = new T.Box3().setFromObject(model, true);
      const centre = box.getCenter(new T.Vector3());
      const size = box.getSize(new T.Vector3());
      const radius = size.length();
      const yaw = item.id === "shoe-leather" ? .32 : .18;
      const view = new T.Vector3(yaw, "file" in item && item.kind === "accessory" ? .25 : .07, 1).normalize();
      const camera = new T.OrthographicCamera(-1, 1, 1, -1, radius*.01, radius*10);
      camera.position.copy(centre).addScaledVector(view, radius*3);
      camera.lookAt(centre);
      camera.updateMatrixWorld();
      const projected = box.clone().applyMatrix4(camera.matrixWorldInverse).getSize(new T.Vector3());
      const half = Math.max(projected.y, projected.x*height/width)*.585;
      camera.top = half; camera.bottom = -half;
      camera.left = -half*width/height; camera.right = -camera.left;
      camera.updateProjectionMatrix();
      await renderer.compileAsync(scene, camera);
      if (!active) return;
      renderer.render(scene, camera);
      await new Promise(requestAnimationFrame);
      if (active) status.__ATELIER_READY__ = true;
    }
    paint().catch((error: unknown) => { if (active) console.error("Library preview", error); });
    return () => {
      active = false;
      scene.environment?.dispose();
      scene.traverse((object) => {
        if (!(object instanceof T.Mesh)) return;
        object.geometry.dispose();
        for (const material of [object.material].flat()) {
          for (const value of Object.values(material)) if (value instanceof T.Texture) value.dispose();
          material.dispose();
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [item, environment]);
  return <div ref={host} role="img" aria-label={label} style={{ position: "fixed", inset: 0, zIndex: 20 }}>
    <style>{'html, body { background: transparent } nextjs-portal { display: none !important }'}</style>
  </div>;
}
