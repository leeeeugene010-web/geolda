// 마무리: 밝은 창의 빛 번짐, 가장자리 어둡게, 톤 처리. 그림 전체를 한 번 거친다.
import * as T from 'three';
const V = 'varying vec2 u; void main() { u = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
export class Post {
  constructor(r) {
    this.r = r; this.cam = new T.Camera(); this.scene = new T.Scene(); this.quad = new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const M = (f, u, o = {}) => new T.ShaderMaterial({ vertexShader: V, fragmentShader: 'precision highp float; varying vec2 u; uniform sampler2D a; uniform vec2 px;\n' + f, uniforms: { a: { value: null }, px: { value: new T.Vector2() }, ...u }, depthTest: false, depthWrite: false, toneMapped: false, ...o });
    this.down = M('uniform float first; void main() { vec3 c = vec3(0.0); for (int i = 0; i < 4; i++) { vec2 o = vec2(float(i & 1) * 2.0 - 1.0, float(i >> 1) * 2.0 - 1.0); vec3 t = texture2D(a, u + o * px).rgb; if (first > 0.5) { float l = max(t.r, max(t.g, t.b)); t *= smoothstep(0.92, 1.5, l) / (1.0 + l * 0.25); } c += t; } gl_FragColor = vec4(c * 0.25, 1.0); }', { first: { value: 0 } });
    this.up = M('void main() { vec3 c = texture2D(a, u).rgb * 4.0; for (int i = 0; i < 4; i++) { vec2 o = vec2(float(i & 1) * 2.0 - 1.0, float(i >> 1) * 2.0 - 1.0); c += texture2D(a, u + o * px).rgb * 1.0 + texture2D(a, u + vec2(o.x * float(1 - (i >> 1)), o.y * float(i >> 1)) * px * 1.4).rgb * 2.0; } gl_FragColor = vec4(c / 16.0, 1.0); }', {}, { blending: T.AdditiveBlending, transparent: true });
    this.out = M('uniform sampler2D b; uniform float k; void main() { vec3 c = texture2D(a, u).rgb + texture2D(b, u).rgb * k; vec2 q = u - 0.5; c *= 1.0 - dot(q, q) * 0.22; gl_FragColor = vec4(c, 1.0);\n #include <tonemapping_fragment>\n #include <colorspace_fragment>\n gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0; }', { b: { value: null }, k: { value: 0.16 } }, { toneMapped: true });
  }
  size(w, h) { this.free(); const o = { type: T.HalfFloatType, depthBuffer: false }; this.main = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples: 4 }); this.mip = Array.from({ length: 6 }, (_, i) => new T.WebGLRenderTarget(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1)), o)); }
  free() { this.main?.dispose(); this.mip?.forEach((m) => m.dispose()); this.main = null; }
  pass(m, src, dst, f = 1) { m.uniforms.a.value = src.texture; m.uniforms.px.value.set(f / src.width, f / src.height); this.quad.material = m; this.r.setRenderTarget(dst); this.r.render(this.scene, this.cam); }
  render(scene, cam) { const r = this.r, ac = r.autoClear; r.setRenderTarget(this.main); r.clear(); r.render(scene, cam); this.down.uniforms.first.value = 1; let s = this.main; for (const m of this.mip) { this.pass(this.down, s, m, 0.5); this.down.uniforms.first.value = 0; s = m; } r.autoClear = false; for (let i = this.mip.length - 1; i > 0; i--) this.pass(this.up, this.mip[i], this.mip[i - 1], 1); r.autoClear = ac; this.out.uniforms.b.value = this.mip[0].texture; this.pass(this.out, this.main, null); }
}
