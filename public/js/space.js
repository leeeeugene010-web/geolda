// 조립한 미술관(Kit)을 three.js 장면으로 만든다. 재질 셰이더도 여기 있다.
import * as T from 'three';
import { buildMuseum } from './museums/index.js';
import { BASE, LIGHT } from './env.js';

const texCache = new Map(), loader = new T.TextureLoader();
export const loadTex = (url) => { if (!texCache.has(url)) texCache.set(url, loader.loadAsync(url)); return texCache.get(url); };
// 모든 재질이 함께 쓰는 값: 바닥 반사, 주변 반사
export const mirror = { tex: { value: null }, mat: { value: new T.Matrix4() }, on: { value: 0 }, px: { value: new T.Vector2(1, 1) } };

const VERT = `
attribute vec2 uv1; attribute vec3 ve; varying vec2 vU, vL; varying vec3 vE, vN, vW; varying vec4 vM; uniform mat4 mMat; uniform float vmax;
void main() { vU = uv; vL = uv1; vE = ve * ve * vmax; vN = normal; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vM = mMat * w; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FRAG = `
precision highp float;
varying vec2 vU, vL; varying vec3 vE, vN, vW; varying vec4 vM;
uniform vec3 tint, pc; uniform sampler2D map, lm, mTex; uniform samplerCube env; uniform vec4 pa, pb; uniform vec2 ts, rot, lmSize, mPx; uniform float lmax, envOn, mOn, mK, shine, metal, rough;
vec3 bump(vec3 P, vec3 N, float h) { vec3 a = dFdx(P), b = dFdy(P), r1 = cross(b, N), r2 = cross(N, a); float d = dot(a, r1); return normalize(abs(d) * N - sign(d) * (dFdx(h) * r1 + dFdy(h) * r2)); }
float h1(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec3 lmTex(vec2 u) {
#ifdef HQ
  vec2 p = u * lmSize - 0.5, f = fract(p); p -= f; vec2 a = f * f, b = a * f; vec2 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0, w1 = 2.0 / 3.0 - a + 0.5 * b, w3 = b / 6.0, w2 = 1.0 - w0 - w1 - w3, s0 = w0 + w1, s1 = w2 + w3, t0 = (p - 0.5 + w1 / s0 + 0.0) / lmSize, t1 = (p + 1.5 + w3 / s1) / lmSize;
  return (texture2D(lm, vec2(t0.x, t0.y)).rgb * s0.x + texture2D(lm, vec2(t1.x, t0.y)).rgb * s1.x) * s0.y + (texture2D(lm, vec2(t0.x, t1.y)).rgb * s0.x + texture2D(lm, vec2(t1.x, t1.y)).rgb * s1.x) * s1.y;
#else
  return texture2D(lm, u).rgb;
#endif
}
void main() {
  vec2 q = vU, off = vec2(0.0); vec3 alb = tint; float joint = 0.0, tone = 1.0, px = max(length(dFdx(q)), length(dFdy(q))) * 0.75 + 1e-5; vec3 N = dot(vN, vN) > 1e-8 ? normalize(vN) : vec3(0.0, 1.0, 0.0); if (!gl_FrontFacing) N = -N;
#if PAT == 1  /* 줄눈: 칸 크기 pa.xy, 엇갈림 pa.z, 줄 폭 pa.w */
  { vec2 g = q / pa.xy; float r = floor(g.y); g.x += r * pa.z; vec2 id = vec2(floor(g.x), r), f = fract(g), d = min(f, 1.0 - f) * pa.xy; float e = min(d.x, d.y), w = pa.w * 0.5; joint = (1.0 - smoothstep(w - px * 0.5, w + px, e)) * clamp(pa.w / (px * 1.3), 0.0, 1.0); float h = h1(id + 7.0); tone = 1.0 + (h - 0.5) * pb.x; off = vec2(h, h1(id + 31.0)) * pb.y; float hl = smoothstep(w + pb.z + px, w, d.y) * step(f.y, 0.5) * step(w, d.y); tone += hl * 0.10 * clamp(pb.z / px, 0.0, 1.0); }
#elif PAT == 2  /* 거푸집 자국과 콘 구멍 */
  { vec2 g = q / pa.xy; vec2 id = floor(g), f = fract(g), d = min(f, 1.0 - f) * pa.xy; float e = min(d.x, d.y); joint = (1.0 - smoothstep(0.0012, 0.0024 + px, e)) * clamp(0.004 / (px * 1.2), 0.0, 1.0) * 0.62; tone = 1.0 + (h1(id + 3.0) - 0.5) * pb.x + 0.02 * smoothstep(0.02, 0.0, e); vec2 c = vec2((floor(f.x * 3.0) + 0.5) / 3.0, (floor(f.y * 2.0) + 0.5) / 2.0) * pa.xy, p = f * pa.xy - c; float r = length(p), R = 0.0165, k = (1.0 - smoothstep(R - px * 0.6, R + px, r)) * clamp(R * 2.2 / px, 0.0, 1.0); tone *= mix(1.0, 0.36 + 0.34 * clamp(0.5 - p.y / R * 0.6, 0.0, 1.0), k); tone *= 1.0 + 0.05 * smoothstep(0.008, 0.0, abs(r - R - 0.004)) * clamp(0.01 / px, 0.0, 1.0); }
#elif PAT == 3  /* 바닥에 박힌 금속 원 */
  { vec2 f = fract(q / pa.x) * pa.x - pa.x * 0.5; float r = abs(length(f) - pa.y); joint = (1.0 - smoothstep(pa.w * 0.5 - px * 0.5, pa.w * 0.5 + px, r)) * clamp(pa.w / (px * 1.2), 0.0, 1.0); }
#endif
#if PAT == 4  /* 금박 액자에 새긴 잎 무늬: 길이 q.x, 단면 q.y */
  { float k = clamp(0.012 / px, 0.0, 1.0), a = q.x * 39.0, y = q.y * 7.0, m = smoothstep(0.30, 0.42, q.y) * smoothstep(0.62, 0.52, q.y), b = smoothstep(0.80, 0.84, q.y) * smoothstep(0.95, 0.91, q.y); float h = (abs(sin(a + sin(y * 3.0))) * 0.0060 * m + sqrt(max(0.0, 1.0 - pow(fract(q.x * 40.0) * 2.0 - 1.0, 2.0))) * 0.0050 * b) * k; N = bump(vW, N, h); tone = 1.0 - 0.45 * k * m * (1.0 - abs(sin(a + sin(y * 3.0)))) - 0.35 * k * b * step(0.8, abs(fract(q.x * 40.0) * 2.0 - 1.0)); }
#endif
#ifdef TEX
  { vec2 u = vec2(q.x * rot.x - q.y * rot.y, q.x * rot.y + q.y * rot.x) / ts; alb *= textureGrad(map, u + off, dFdx(u), dFdy(u)).rgb; }
#endif
  alb *= tone; alb = mix(alb, alb * pc, joint);
#ifdef LM
  vec3 E = lmTex(vL) * lmax;
#else
  vec3 E = vE;
#endif
  vec3 col = alb * E, V = normalize(cameraPosition - vW); float nv = clamp(dot(N, V), 0.0, 1.0), lit = clamp(dot(E, vec3(0.34)) * 1.15, 0.10, 1.4);
#ifdef SPEC
  if (envOn > 0.5) { vec3 F0 = mix(vec3(0.04), alb, metal), F = F0 + (max(vec3(1.0 - rough), F0) - F0) * pow(1.0 - nv, 5.0); vec3 R = reflect(-V, N); col = col * (1.0 - metal * 0.85) + textureLod(env, R, rough * 5.5).rgb * F * shine * lit * mix(1.0, 0.25, joint); }
#endif
#ifdef GLOSS
  if (mOn > 0.5) {
    vec2 u = vM.xy / vM.w; float dist = length(cameraPosition - vW), c = clamp((cameraPosition.y - vW.y) / dist, 0.0, 1.0), n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831; vec3 r = vec3(0.0); vec2 sp = mPx * (4.0 + 30.0 * rough / (1.0 + dist * 0.3)); u += (h1(floor(vU * 3.0)) - 0.5) * 0.0;
    for (int i = 0; i < TAPS; i++) { float t = (float(i) + 0.5) / float(TAPS), a = n + float(i) * 2.39996; r += textureLod(mTex, u + vec2(cos(a), sin(a) * 2.4) * sqrt(t) * sp, 1.0 + rough * 1.6).rgb; }
    r = min(r / float(TAPS), vec3(1.8)); float f = mK * (0.09 + 0.91 * pow(1.0 - c, 3.0)) * mix(1.0, 0.35, joint); col = col * (1.0 - f * 0.5) + r * f;
  }
#endif
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
// 밝은 곳만 부드럽게 눌러 주는 톤 처리(어두운 색은 그대로 둔다)
T.ShaderChunk.tonemapping_pars_fragment = T.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `vec3 CustomToneMapping( vec3 c ) { c *= toneMappingExposure; float p = max(c.r, max(c.g, c.b)); if (p < 0.74) return c; float n = 1.0 - 0.0676 / (p - 0.48), g = 1.0 - 1.0 / (0.16 * (p - n) + 1.0); return mix(c * n / p, vec3(n), g); }`);
const white = () => { const t = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.needsUpdate = true; return t; }; let W1;
export function surface(m, map, ctx, lm) { // m: 재질 정의, lm: 라이트맵을 쓰는 면인지
  W1 ||= white(); const p = m.pat || {}, type = { block: 1, ando: 2, circles: 3, carve: 4 }[p.type] || 0, ts = Array.isArray(m.ts) ? m.ts : [m.ts || 2, m.ts || 2], base = m.color ? m.color.map((v, i) => v * m.tint[i]) : m.tint || [1, 1, 1], useTex = !!map && !(m.color && !m.tex);
  const D = { PAT: type }; if (useTex) D.TEX = 1; if (lm) D.LM = 1; if (m.shine || m.metal) D.SPEC = 1; if (m.kind === 'floor') D.GLOSS = 1; D.TAPS = ctx.hq ? 14 : 6; if (ctx.hq) D.HQ = 1;
  return new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, defines: D, side: m.twoSided ? T.DoubleSide : T.FrontSide, uniforms: {
    tint: { value: new T.Vector3(...base) }, pc: { value: new T.Vector3(...(p.color || [0.5, 0.49, 0.47])) }, map: { value: map || W1 }, ts: { value: new T.Vector2(...ts) }, rot: { value: new T.Vector2(Math.cos(m.rot || 0), Math.sin(m.rot || 0)) }, pa: { value: new T.Vector4(p.w || 1, p.h || 1, p.stagger || 0, p.joint ?? 0.005) }, pb: { value: new T.Vector4(p.vary ?? 0.05, p.shift ?? 1, p.bevel ?? 0, 0) },
    lm: { value: ctx.light || W1 }, lmax: { value: ctx.lmax || 1 }, lmSize: { value: new T.Vector2(ctx.W || 1, ctx.H || 1) }, vmax: { value: ctx.vmax || 1 }, env: ctx.env, envOn: ctx.envOn, shine: { value: m.shine ?? 1 }, metal: { value: m.metal || 0 }, rough: { value: m.rough ?? 0.4 }, mTex: mirror.tex, mMat: mirror.mat, mOn: mirror.on, mPx: mirror.px, mK: { value: m.reflect ?? 0.5 },
  } });
}
const GLASS = `varying vec3 vN, vW; uniform vec3 tint; uniform float op, envOn; uniform samplerCube env; void main() { vec3 N = normalize(vN), V = normalize(cameraPosition - vW); if (dot(N, V) < 0.0) N = -N; float f = 0.04 + 0.96 * pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 5.0); vec3 r = envOn > 0.5 ? textureLod(env, reflect(-V, N), 0.8).rgb : vec3(0.0); gl_FragColor = vec4(mix(tint, r, clamp(f * 1.4, 0.0, 1.0)), clamp(op + f * 0.75, 0.0, 0.9));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
function special(m, map, ctx) {
  const c = new T.Color(...(m.color || [1, 1, 1]).map((v, i) => v * m.tint[i]));
  if (m.kind === 'glass') return new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: GLASS, transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { tint: { value: c }, op: { value: m.opacity ?? 0.05 }, env: ctx.env, envOn: ctx.envOn, mMat: mirror.mat, vmax: { value: 1 } } });
  return new T.MeshBasicMaterial({ map: map || null, color: c.multiplyScalar(m.glow ?? (m.kind === 'emit' ? 1.2 : 1)), side: m.kind === 'backdrop' ? T.DoubleSide : T.FrontSide, transparent: !!m.cut, alphaTest: m.cut ? 0.5 : 0 });
}

export async function loadSpace(id, { aniso = 8, hq = true, onProgress = () => {}, kit = null } = {}) {
  kit ||= await buildMuseum(id); onProgress(0.2); const U = `${BASE}museums/${id}`, meta = await fetch(`${U}.json`).then((r) => r.json());
  const [light, vbin] = await Promise.all([new T.TextureLoader().loadAsync(`${U}.webp`), meta.nv ? (LIGHT === 'json' ? fetch(`${U}.light.json`).then((r) => r.json()).then((j) => Uint8Array.from(atob(j.b64), (c) => c.charCodeAt(0))) : fetch(`${U}.bin`).then((r) => r.arrayBuffer()).then((b) => new Uint8Array(b))) : null]); onProgress(0.55);
  Object.assign(light, { colorSpace: T.SRGBColorSpace, flipY: false, generateMipmaps: false, minFilter: T.LinearFilter }); light.needsUpdate = true;
  const names = [...new Set(Object.values(kit.mats).map((m) => m.tex).filter(Boolean))], tex = {}; await Promise.all(names.map(async (n) => { const t = (await loadTex(`${BASE}tex/${n}.webp`)).clone(); const mr = Object.values(kit.mats).some((m) => m.tex === n && m.mirrorTex) ? T.MirroredRepeatWrapping : T.RepeatWrapping; Object.assign(t, { colorSpace: T.SRGBColorSpace, wrapS: mr, wrapT: T.RepeatWrapping, anisotropy: aniso }); t.needsUpdate = true; tex[n] = t; })); onProgress(0.85);
  const ctx = { light, lmax: meta.max, vmax: meta.vmax || 1, W: meta.W, H: meta.H, hq, env: { value: null }, envOn: { value: 0 } }, group = new T.Group(), sets = new Map(); let vo = 0;
  let ri = 0; kit.patches.forEach((p) => { const m = kit.mats[p.mat]; if (m.bake !== false && !p.fine) { p.r = meta.r.slice(ri, ri + 4); ri += 4; } if (m.kind === 'none' || m.hidden) return; if (p.fine) { p.vo = vo; vo += p.P.length / 3; } const k = p.mat + (p.fine ? ':f' : '') + (p.spin ? '@' + p.spin.name : ''); (sets.get(k) || sets.set(k, []).get(k)).push(p); });
  const floors = [], solid = [], spins = [];
  for (const [key, ps] of sets) {
    const m = kit.mats[ps[0].mat], fine = !!ps[0].fine, nv = ps.reduce((a, p) => a + p.P.length / 3, 0), ni = ps.reduce((a, p) => a + p.I.length, 0), pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), g = new T.BufferGeometry(), idx = new (nv > 65535 ? Uint32Array : Uint16Array)(ni), basic = m.kind === 'emit' || m.kind === 'backdrop', uv1 = !fine && m.bake !== false ? new Float32Array(nv * 2) : null, ve = fine ? new Uint8Array(nv * 3) : null; let o = 0, q = 0;
    const [sx, sy] = Array.isArray(m.ts) ? m.ts : [m.ts, m.ts];
    for (const p of ps) {
      const n = p.P.length / 3; pos.set(p.P, o * 3); if (p.N) nor.set(p.N, o * 3); else if (p.type === 1) for (let i = 0; i < n; i++) nor.set(p.n, (o + i) * 3); else nor.set(gridNormals(p), o * 3);
      for (let i = 0; i < n; i++) { uv[(o + i) * 2] = basic ? p.T[i * 2] / sx : p.T[i * 2]; uv[(o + i) * 2 + 1] = basic ? p.T[i * 2 + 1] / sy : p.T[i * 2 + 1]; if (uv1 && p.r) { uv1[(o + i) * 2] = (p.r[0] + 0.5 + (p.M[i * 2] / p.lu) * (p.r[2] - 1)) / meta.W; uv1[(o + i) * 2 + 1] = (p.r[1] + 0.5 + (p.M[i * 2 + 1] / p.lv) * (p.r[3] - 1)) / meta.H; } }
      if (ve) ve.set(vbin.subarray(p.vo * 3, (p.vo + n) * 3), o * 3); for (let i = 0; i < p.I.length; i++) idx[q++] = p.I[i] + o; o += n;
    }
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); if (uv1) g.setAttribute('uv1', new T.BufferAttribute(uv1, 2)); if (ve) g.setAttribute('ve', new T.BufferAttribute(ve, 3, true)); g.setIndex(new T.BufferAttribute(idx, 1));
    const lit = m.bake !== false, mesh = new T.Mesh(g, lit ? surface(m, tex[m.tex], ctx, !fine) : special(m, tex[m.tex], ctx)); mesh.name = key; mesh.userData.kind = m.kind || 'matte'; mesh.matrixAutoUpdate = false; group.add(mesh); if (ps[0].spin) spins.push({ mesh, ...ps[0].spin });
    if (m.kind === 'floor' && !fine) floors.push(mesh); if (m.kind === 'glass') { mesh.renderOrder = 5; mesh.layers.set(1); } else if (!fine) solid.push(mesh); if (fine && nv < 4000 && m.tiny) mesh.layers.set(1);
  }
  const px = lightSampler(light.image, meta); onProgress(1);
  return { id, kit, group, floors, solid, spins, meta, ctx, tex, lightAt: (run, s, y) => { const q = run.lm?.(s, y); if (!q) return 1; const p = kit.patches[q.p]; return p.r ? px(p.r[0] + (q.u / p.lu) * (p.r[2] - 1), p.r[1] + (q.v / p.lv) * (p.r[3] - 1)) : 1; }, dispose() { group.traverse((m) => { m.geometry?.dispose(); m.material?.dispose(); }); light.dispose(); for (const n in tex) tex[n].dispose(); } };
}
function gridNormals(p) { const N = new Float32Array(p.P.length), P = p.P; for (let t = 0; t < p.I.length; t += 3) { const [a, b, c] = [p.I[t] * 3, p.I[t + 1] * 3, p.I[t + 2] * 3], ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; for (const i of [a, b, c]) for (let k = 0; k < 3; k++) N[i + k] += n[k]; } for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; } return N; }
function lightSampler(img, meta) {
  const c = document.createElement('canvas'); c.width = meta.W >> 1; c.height = meta.H >> 1; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, c.width, c.height); const d = g.getImageData(0, 0, c.width, c.height).data, f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return (x, y) => { const i = 4 * (Math.min(c.height - 1, Math.max(0, y >> 1)) * c.width + Math.min(c.width - 1, Math.max(0, x >> 1))); return (0.2126 * f(d[i]) + 0.7152 * f(d[i + 1]) + 0.0722 * f(d[i + 2])) * meta.max; };
}
