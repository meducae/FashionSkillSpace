import { Color, MeshPhysicalMaterial, Vector3 } from "three";

export function createPatternUniforms() {
  return {
    atelierProgress: { value: 0 }, atelierCentre: { value: new Vector3() },
    atelierSpan: { value: 1 }, atelierRim: { value: 0 }, atelierInk: { value: new Color() },
  };
}

/** The morph runs after morph targets and skinning. Its final plane is parallel to the image plane. */
export function installPatternMorph(material: MeshPhysicalMaterial, uniforms: ReturnType<typeof createPatternUniforms>, pattern: boolean) {
  material.customProgramCacheKey = () => pattern ? "atelier-rim-unfold-v1" : "atelier-rim-v1";
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    if (pattern) {
      shader.vertexShader = `attribute vec2 atelierFlat;
uniform vec3 atelierCentre;
uniform float atelierProgress;
uniform float atelierSpan;
` + shader.vertexShader.replace("#include <project_vertex>", `#include <project_vertex>
vec3 tablePosition = (viewMatrix * vec4(atelierCentre, 1.)).xyz;
tablePosition.xy += atelierFlat * atelierSpan;
mvPosition.xyz = mix(mvPosition.xyz, tablePosition, atelierProgress);
gl_Position = projectionMatrix * mvPosition;`).replace("#include <defaultnormal_vertex>", `#include <defaultnormal_vertex>
transformedNormal = mix(transformedNormal, vec3(0., 0., 1.), atelierProgress);`);
    }
    shader.fragmentShader = "uniform float atelierRim; uniform vec3 atelierInk;\n" + shader.fragmentShader.replace(
      "#include <opaque_fragment>", `float rim = 1. - abs(dot(normalize(vNormal), normalize(vViewPosition)));
#ifdef FLAT_SHADED
rim = 1. - abs(dot(normalize(normal), normalize(vViewPosition)));
#endif
outgoingLight = mix(outgoingLight, atelierInk, atelierRim * (.055 + .87 * smoothstep(.5,.92,rim)));
#include <opaque_fragment>`.replace("normalize(vNormal)", "normalize(normal)"));
  };
  material.needsUpdate = true;
}
