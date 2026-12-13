import { Color, DoubleSide, Mesh, MeshBasicMaterial, ShaderMaterial, Vector2, WebGLRenderTarget, type PerspectiveCamera, type WebGLRenderer } from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import type { Look } from "./look";

/** Depth-tested ID mask, followed by a two-CSS-pixel edge drawn in display space. */
export class SelectionOutline {
  private mask = new WebGLRenderTarget(1, 1);
  private ids = [0x000000, 0xff0000, 0x00ff00].map(color => new MeshBasicMaterial({ color, toneMapped: false, side: DoubleSide }));
  private shader = new ShaderMaterial({
    transparent:true, depthTest:false, depthWrite:false, toneMapped:false,
    uniforms: { mask:{value:this.mask.texture}, stepUV:{value:new Vector2()}, ink:{value:new Color()}, proposal:{value:new Color()} },
    vertexShader: "varying vec2 uv0; void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader: `varying vec2 uv0; uniform sampler2D mask; uniform vec2 stepUV; uniform vec3 ink,proposal;
    void main(){vec2 c=texture2D(mask,uv0).rg;vec2 diff=vec2(0.);
    for(int i=0;i<8;i++){float a=float(i)*.785398;diff=max(diff,texture2D(mask,uv0+stepUV*vec2(cos(a),sin(a))).rg-c);}
    float alpha=max(diff.x,diff.y);gl_FragColor=vec4(diff.x>=diff.y?ink:proposal,alpha);
    #include <colorspace_fragment>
    }`,
  });
  private quad = new FullScreenQuad(this.shader);
  render(gl:WebGLRenderer, look:Look, cam:PerspectiveCamera, selected:string|null, hover:string|null, changed:readonly string[], ink:Color, proposal:Color) {
    if ((!selected && !hover && !changed.length) || look.progress > 0) return;
    const size = gl.getDrawingBufferSize(new Vector2());
    this.mask.setSize(size.x,size.y);
    const old = new Map<Mesh, Mesh["material"]>();
    const bg = look.scene.background, visible = look.shadow.mesh.visible, clear = gl.autoClear;
    try {
      look.content.traverse(o => {
        if (!(o instanceof Mesh)) return;
        const hit = look.hits.get(o), id = hit && !hit.accessoryId ? hit.part.id : null;
        old.set(o,o.material);
        o.material = this.ids[id && (id===selected || id===hover) ? 1 : id && changed.includes(id) ? 2 : 0];
      });
      look.scene.background = this.ids[0].color; look.shadow.mesh.visible = false;
      gl.setRenderTarget(this.mask); gl.render(look.scene,cam); gl.setRenderTarget(null);
      this.shader.uniforms.stepUV.value.set(2*gl.getPixelRatio()/size.x,2*gl.getPixelRatio()/size.y);
      this.shader.uniforms.ink.value.copy(ink); this.shader.uniforms.proposal.value.copy(proposal);
      gl.autoClear = false; this.quad.render(gl);
    } finally {
      gl.autoClear = clear; gl.setRenderTarget(null); look.scene.background = bg; look.shadow.mesh.visible = visible;
      old.forEach((m,o) => { o.material = m; });
    }
  }
  dispose() { this.ids.forEach(m => m.dispose()); this.mask.dispose(); this.shader.dispose(); this.quad.dispose(); }
}
