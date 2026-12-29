// 미술관 JS → 조명 계산기 입력
import { openSync, writeSync, closeSync, writeFileSync } from 'node:fs';
import { buildMuseum } from '../public/js/museums/index.js';
const id = process.argv[2], out = process.argv[3], k = await buildMuseum(id), lm = k.pack(), ids = Object.keys(k.mats);
const use = k.patches.filter((p) => k.mats[p.mat].block !== false), nt = use.reduce((a, p) => a + p.I.length / 3, 0), ch = k.patches.filter((p) => p.r), fine = k.patches.filter((p) => p.vo != null);
let buf = new Float32Array(1 << 20), n = 0; const push = (...a) => { for (const v of a) { if (n === buf.length) { const b = new Float32Array(n * 2); b.set(buf); buf = b; } buf[n++] = v; } };
push(lm.W, lm.H, ids.length, nt, ch.length, k.spots.length, ...k.sky, ...(k.sun?.dir || [0, 1, 0]), ...(k.sun?.e || [0, 0, 0]), k.sun?.ang ?? 0.01);
for (const i of ids) { const m = k.mats[i]; push(...m.albedo, ...(m.emit || [0, 0, 0]), (m.sunPass ? 1 : 0) + (m.twoSided ? 2 : 0)); }
for (const p of use) { const m = ids.indexOf(p.mat); for (let i = 0; i < p.I.length; i += 3) { for (let j = 0; j < 3; j++) { const v = p.I[i + j] * 3; push(p.P[v], p.P[v + 1], p.P[v + 2]); } push(m); if (p.vo != null) push(2, p.vo + p.I[i], 0, p.vo + p.I[i + 1], 0, p.vo + p.I[i + 2], 0); else if (p.r) { push(1); for (let j = 0; j < 3; j++) { const v = p.I[i + j] * 2; push(p.r[0] + (p.M[v] / p.lu) * (p.r[2] - 1), p.r[1] + (p.M[v + 1] / p.lv) * (p.r[3] - 1)); } } else push(0, 0, 0, 0, 0, 0, 0); } }
for (const p of ch) { push(p.type, ...p.r, p.lu, p.lv); if (p.type === 0) { push(p.nu, p.nv); for (const v of p.P) push(v); } else { push(...p.O, ...p.U, ...p.V, ...p.n, p.loops.length, ...p.loops.map((l) => l.length)); for (const l of p.loops) for (const q of l) push(q[0], q[1]); } }
for (const s of k.spots) push(...s.p, ...s.d, ...s.I, s.ci, s.co);
push(lm.nv); const E = [], VN = new Float32Array(lm.nv * 3);
for (const p of fine) { // 모서리 안쪽으로 살짝 옮겨서 빛을 잰다
  const c = p.P.length / 3, s = new Float32Array(c * 4); for (let i = 0; i < p.I.length; i += 3) { const [a, b, d] = [p.I[i], p.I[i + 1], p.I[i + 2]]; for (const v of [a, b, d]) { for (let q = 0; q < 3; q++) s[v * 4 + q] += (p.P[a * 3 + q] + p.P[b * 3 + q] + p.P[d * 3 + q]) / 3; s[v * 4 + 3]++; } E.push(p.vo + a, p.vo + b, p.vo + b, p.vo + d, p.vo + d, p.vo + a); }
  for (let i = 0; i < c; i++) { const w = s[i * 4 + 3] || 1, d = [0, 1, 2].map((q) => s[i * 4 + q] / w - p.P[i * 3 + q]), l = Math.hypot(...d) || 1, t = Math.min(0.015, l * 0.3) / l; push(...[0, 1, 2].map((q) => p.P[i * 3 + q] + d[q] * t), p.N[i * 3], p.N[i * 3 + 1], p.N[i * 3 + 2]); VN.set(p.N.slice(i * 3, i * 3 + 3), (p.vo + i) * 3); }
}
const f = openSync(out + '.scene', 'w'); writeSync(f, Buffer.from(buf.buffer, 0, n * 4)); closeSync(f); writeFileSync(out + '.edges', Buffer.from(Int32Array.from(E).buffer)); writeFileSync(out + '.vn', Buffer.from(VN.buffer));
writeFileSync(out + '.meta.json', JSON.stringify({ W: lm.W, H: lm.H, nv: lm.nv, den: lm.den, level: k.level ?? 0.8, wb: k.wb ?? 0.75, tone: k.tone, top: k.top, rects: k.patches.map((p) => p.r || 0), zones: k.patches.filter((p) => p.r && p.zone).map((p) => [p.zone, p.r]), hang: k.patches.filter((p) => p.r && p.hang).map((p) => p.r) }));
const tx = ch.reduce((a, p) => a + p.r[2] * p.r[3], 0); console.log(id, '| patches', k.patches.length, '| tris', nt, '| atlas', lm.W + 'x' + lm.H, 'texels', (tx / 1e6).toFixed(2) + 'M', 'den', lm.den.toFixed(1), '| fine verts', lm.nv, '| runs', k.runs.length, k.runs.reduce((a, r) => a + r.L, 0).toFixed(0) + 'm');
