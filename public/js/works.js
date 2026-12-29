// 벽에 걸린 작품: 그림, 액자, 그림자, 조명, 이름표
import { say } from './i18n.js';
import * as T from 'three';
import { FRAMES, itemSize } from './layout.js';
import { surface } from './space.js';

// 사각형들을 하나의 메시로 모은다(그리기 호출을 줄이려고).
class Batch {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.e = []; this.i = []; }
  quad(a, b, c, d, uv = [0, 0, 1, 0, 1, 1, 0, 1], col = null) {
    const o = this.p.length / 3, e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    let n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; const l = Math.hypot(...n) || 1; n = n.map((v) => v / l);
    this.p.push(...a, ...b, ...c, ...d); this.u.push(...uv); for (let k = 0; k < 4; k++) { this.n.push(...n); if (col) this.c.push(...col); if (this.lum) this.e.push(this.lum, this.lum, this.lum); } this.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  geometry() {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2));
    if (this.e.length) g.setAttribute('ve', new T.Float32BufferAttribute(this.e, 3)); if (this.c.length) g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); return g;
  }
}
const PROFILE = {
  thin: [[0, 0], [0, 0.035], [0.016, 0.035], [0.016, 0.018]], oak: [[0, 0], [0, 0.04], [0.03, 0.04], [0.03, 0.018]], white: [[0, 0], [0, 0.04], [0.025, 0.04], [0.025, 0.018]],
  gilt: [[0, 0], [0, 0.045], [0.012, 0.062], [0.03, 0.058], [0.046, 0.08], [0.066, 0.084], [0.082, 0.066], [0.104, 0.05], [0.118, 0.054], [0.126, 0.042], [0.14, 0.03], [0.14, 0.016]],
};
const FRAME_MAT = { thin: { tint: [0.012, 0.012, 0.012], shine: 1, rough: 0.35 }, oak: { tint: [0.44, 0.26, 0.11], shine: 0.8, rough: 0.5 }, white: { tint: [0.86, 0.85, 0.82], shine: 0.8, rough: 0.45 }, gilt: { tint: [0.80, 0.50, 0.16], metal: 0.55, shine: 1.2, rough: 0.28, pat: { type: 'carve' } } };

function softBox() { // 가장자리가 흐려지는 사각형(9칸 늘이기용)
  const n = 64, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), d = g.createImageData(n, n), s = (t) => t * t * (3 - 2 * t);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const e = (v) => s(Math.min(1, Math.min(v + 0.5, n - v - 0.5) / 28)); d.data[(y * n + x) * 4 + 3] = 255 * e(x) * e(y); }
  g.putImageData(d, 0, 0); const t = new T.CanvasTexture(c); return t;
}
function glowTex() { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 58, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,.85)'); r.addColorStop(0.45, 'rgba(255,255,255,.42)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); }

export class Works {
  constructor(space, { url, low, high, onChange = () => {} }) {
    Object.assign(this, { space, url, low, high, onChange }); this.hang = space.kit.hang; this.runs = Object.fromEntries(space.kit.runs.map((r) => [r.id, r]));
    this.group = new T.Group(); this.items = new Map(); this.byId = {}; this.layout = {}; this.near = [];
    this.soft = softBox(); this.glow = glowTex(); const B = (o) => new T.MeshBasicMaterial({ toneMapped: false, ...o });
    this.mats = {
      shadow: B({ map: this.soft, color: 0x000000, transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
      glow: B({ map: this.glow, transparent: true, vertexColors: true, blending: T.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
      board: B({ vertexColors: true }), label: B({ transparent: false }),
    };
    for (const k in FRAME_MAT) this.mats[k] = surface(FRAME_MAT[k], null, { ...space.ctx, vmax: 1.3, light: null }, false);
    this.mesh = {}; for (const k in this.mats) { const m = new T.Mesh(new T.BufferGeometry(), this.mats[k]); m.frustumCulled = false; m.name = 'w-' + k; if (k === 'glow') m.renderOrder = 1; if (k === 'shadow') m.renderOrder = 2; if (k === 'label') m.layers.set(1); if (k === 'glow' || k === 'shadow') m.layers.set(1); this.mesh[k] = m; this.group.add(m); }
  }

  setWorks(works) {
    const keep = new Set(works.map((w) => w.id)); for (const [id, it] of this.items) if (!keep.has(id)) { this.drop(it); this.items.delete(id); }
    this.byId = Object.fromEntries(works.map((w) => [w.id, w])); this.works = works;
    for (const w of works) if (!this.items.has(w.id)) { const m = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ color: w.color || '#cfcac2', toneMapped: false })); m.userData.id = w.id; m.visible = false; this.group.add(m); this.items.set(w.id, { w, m, lod: 0, want: 0 }); }
    this.labels(); this.queue = works.map((w) => w.id); this.pump();
  }
  drop(it) { this.group.remove(it.m); it.m.geometry.dispose(); it.m.material.map?.dispose(); it.m.material.dispose(); }
  // 낮은 해상도를 먼저 모두 받고, 가까이 가면 선명한 그림으로 바꾼다.
  async pump() {
    if (this.busy) return; this.busy = true;
    const one = async () => { while (this.queue.length) { const it = this.items.get(this.queue.shift()); if (it && !it.lod) await this.load(it, this.low, 1); } };
    await Promise.all([one(), one(), one(), one()]); this.busy = false; this.ready = true; this.onChange();
  }
  async load(it, size, lod) {
    it.want = lod; let img; try { img = await loadImage(this.url(it.w, size)); } catch { it.fail = (it.fail || 0) + 1; it.want = it.lod; if (lod === 1) it.lod = 0.5; return; }
    if (!this.items.has(it.w.id) || it.want < lod) return; const t = new T.Texture(img); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; const old = it.m.material.map; it.m.material.map = t; it.m.material.color.setScalar(it.lum ?? 1); it.m.material.needsUpdate = true; old?.dispose(); it.lod = lod; it.tint = true; this.onChange();
  }
  focus(pos) { // 가까운 작품만 고해상도
    if (!this.ready) return; const d = [...this.items.values()].filter((i) => i.m.visible).map((i) => [i.c.distanceTo(pos) / Math.max(1, i.size?.h || 1), i]).sort((a, b) => a[0] - b[0]);
    d.slice(0, 6).forEach(([q, i]) => { if (q < 4.5 && i.lod === 1 && i.want === 1) this.load(i, this.high, 2); });
    for (const [, i] of d.slice(14)) if (i.lod === 2) { i.lod = 1; i.want = 1; this.load(i, this.low, 1); }
  }

  // 벽 위의 점 → 3D 좌표. x 오른쪽, y 위, d 벽에서 떨어진 거리
  static point(run, s, y, d) { const p = run.at(s); return [p.x + p.nx * d, run.floorY(s) + y, p.z + p.nz * d]; }

  setLayout(layout) {
    this.layout = layout; const B = {}; for (const k in this.mesh) B[k] = new Batch(); const cols = this.cols || 8, hang = this.hang, dark = hang.level < 0.5;
    let li = 0;
    for (const [id, it] of this.items) {
      const L = layout[id], run = L && this.runs[L.r]; it.m.visible = !!run; if (!run) { li++; continue; }
      const fr = L.f || hang.frame, F = FRAMES[fr] || FRAMES.none, z = (it.size = itemSize(it.w, L, hang)), c = run.at(L.s), fy = run.floorY(L.s), bend = run.curved && fr === 'none';
      // 벽 기준 (오른쪽 x, 위 y, 앞 d) → 세계 좌표
      const R = [c.nz, -c.nx], at = bend ? (x, y, d) => { const p = run.at(Math.max(0, Math.min(run.L, L.s + x))); return [p.x + p.nx * d, fy + L.y + y, p.z + p.nz * d]; } : (x, y, d) => [c.x + R[0] * x + c.nx * d, fy + L.y + y, c.z + R[1] * x + c.nz * d];
      const { w, h, W, H } = z, d = F.d, e = [0, 0.25, 0.5, 0.75, 1].reduce((a, t) => a + this.space.lightAt(run, Math.max(0, Math.min(run.L, L.s + (t - 0.5) * W)), L.y), 0) / 5;
      it.lum = Math.min(1.04, Math.max(0.5, 0.45 * Math.min(1.15, e) + 0.55)) * (hang.light || 1); if (it.lod) it.m.material.color.setScalar(it.lum);
      it.c = new T.Vector3(...at(0, 0, d)); it.n = new T.Vector3(c.nx, 0, c.nz);
      // 그림
      const dep = fr === 'none' ? d : 0.017, n = bend ? Math.max(2, Math.ceil(w * 5)) : 1, pg = new Batch(); for (let i = 0; i < n; i++) { const a = -w / 2 + (w * i) / n, b = a + w / n; pg.quad(at(a, -h / 2, dep), at(b, -h / 2, dep), at(b, h / 2, dep), at(a, h / 2, dep), [i / n, 0, (i + 1) / n, 0, (i + 1) / n, 1, i / n, 1]); }
      it.m.geometry.dispose(); it.m.geometry = pg.geometry(); it.m.geometry.computeBoundingSphere();
      const ring = (x0, y0, d0, x1, y1, d1, b, col, v0 = 0, v1 = 1) => { const o = (x, y, q) => at(x, y, q), P = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (let i = 0; i < 4; i++) { const a = P[i], c2 = P[(i + 1) % 4], e0 = i % 2 ? y0 : x0, e1 = i % 2 ? y1 : x1; b.quad(o(a[0] * x0, a[1] * y0, d0), o(c2[0] * x0, c2[1] * y0, d0), o(c2[0] * x1, c2[1] * y1, d1), o(a[0] * x1, a[1] * y1, d1), [-e0, v0, e0, v0, e1, v1, -e1, v1], col); } };
      const lum = it.lum; for (const k in FRAME_MAT) B[k].lum = Math.sqrt(Math.min(1, Math.max(0.35, Math.min(1.2, e)) / 1.3));
      if (fr === 'none') { const g = new T.Color(it.w.color || '#cfcac2').multiplyScalar(0.62 * lum), q = [g.r, g.g, g.b]; for (let i = 0; i < n; i++) { const a = -w / 2 + (w * i) / n, b = a + w / n; B.board.quad(at(a, h / 2, d), at(b, h / 2, d), at(b, h / 2, 0), at(a, h / 2, 0), undefined, q.map((v) => v * 1.3)); B.board.quad(at(b, -h / 2, d), at(a, -h / 2, d), at(a, -h / 2, 0), at(b, -h / 2, 0), undefined, q.map((v) => v * 0.6)); } B.board.quad(at(-w / 2, -h / 2, 0), at(-w / 2, -h / 2, d), at(-w / 2, h / 2, d), at(-w / 2, h / 2, 0), undefined, q); B.board.quad(at(w / 2, -h / 2, d), at(w / 2, -h / 2, 0), at(w / 2, h / 2, 0), at(w / 2, h / 2, d), undefined, q); }
      else {
        const pr = PROFILE[fr]; for (let i = 1; i < pr.length; i++) ring(W / 2 - pr[i - 1][0], H / 2 - pr[i - 1][0], pr[i - 1][1], W / 2 - pr[i][0], H / 2 - pr[i][0], pr[i][1], B[fr], undefined, (i - 1) / (pr.length - 1), i / (pr.length - 1));
        if (F.mat) { ring(w / 2 + F.mat, h / 2 + F.mat, 0.018, w / 2 + 0.004, h / 2 + 0.004, 0.018, B.board, [0.93 * lum, 0.92 * lum, 0.9 * lum]); ring(w / 2 + 0.004, h / 2 + 0.004, 0.018, w / 2, h / 2, 0.0165, B.board, [0.7 * lum, 0.69 * lum, 0.67 * lum]); }
      }
      // 그림자(9칸)와 벽에 번지는 조명
      const g = fr === 'gilt' ? 0.34 : 0.2, dy = fr === 'gilt' ? -0.09 : -0.045, xs = [-W / 2 - g * 0.55, -W / 2 + g * 0.45, W / 2 - g * 0.45, W / 2 + g * 0.55], ys = [-H / 2 - g * 0.7 + dy, -H / 2 + g * 0.3 + dy, H / 2 - g * 0.6 + dy, H / 2 + g * 0.35 + dy], us = [0, 0.45, 0.55, 1];
      for (let i = 0; i < 3; i++) { const m = bend && i === 1 ? 10 : 1; for (let a = 0; a < m; a++) { const x0 = xs[i] + ((xs[i + 1] - xs[i]) * a) / m, x1 = xs[i] + ((xs[i + 1] - xs[i]) * (a + 1)) / m, u0 = us[i] + ((us[i + 1] - us[i]) * a) / m, u1 = us[i] + ((us[i + 1] - us[i]) * (a + 1)) / m; for (let j = 0; j < 3; j++) B.shadow.quad(at(x0, ys[j], 0.004), at(x1, ys[j], 0.004), at(x1, ys[j + 1], 0.004), at(x0, ys[j + 1], 0.004), [u0, us[j], u1, us[j], u1, us[j + 1], u0, us[j + 1]]); } }
      const q = hang.pool ?? 0.1; if (q) { const gw = W / 2 + 0.75, gh = H / 2 + 0.85, hi = Math.min(gh, run.y1 - L.y - 0.02), lo = Math.min(gh, L.y - run.y0 - 0.02 + (run.y0 ? 0 : 0)), m = bend ? 8 : 1, k = hang.poolTint || [1, 0.94, 0.84]; const x0 = Math.max(-gw, -L.s), x1 = Math.min(gw, run.L - L.s); for (let i = 0; i < m; i++) { const a = x0 + ((x1 - x0) * i) / m, b = x0 + ((x1 - x0) * (i + 1)) / m, U = (x) => (x / gw + 1) / 2, V = (y) => (y / gh + 1) / 2; B.glow.quad(at(a, -lo, 0.003), at(b, -lo, 0.003), at(b, hi, 0.003), at(a, hi, 0.003), [U(a), V(-lo), U(b), V(-lo), U(b), V(hi), U(a), V(hi)], k.map((v) => v * q)); } }
      // 이름표: 오른쪽 아래, 자리가 없으면 왼쪽
      if (this.labelMat) {
        const lw = 0.23, lh = lw * 0.62, right = L.s + W / 2 + 0.1 + lw < run.L, lx = right ? W / 2 + 0.1 : -W / 2 - 0.1 - lw, ly = Math.max(-L.y + run.y0 + 0.3, Math.min(-H / 2 + 0.02, 1.3 - L.y)), u = (li % cols) / cols, v = 1 - (Math.floor(li / cols) + 1) / this.rows, s = 0.006;
        const blocked = Object.keys(layout).some((o) => o !== id && layout[o].r === L.r && this.byId[o] && Math.abs(layout[o].s - (L.s + lx + lw / 2)) < itemSize(this.byId[o], layout[o], hang).W / 2 + lw / 2 && Math.abs(layout[o].y - (L.y + ly + lh / 2)) < itemSize(this.byId[o], layout[o], hang).H / 2 + lh / 2);
        if (!blocked) B.label.quad(at(lx, ly, s), at(lx + lw, ly, s), at(lx + lw, ly + lh, s), at(lx, ly + lh, s), [u, v, u + 1 / cols, v, u + 1 / cols, v + 1 / this.rows, u, v + 1 / this.rows]);
      }
      li++;
    }
    for (const k in this.mesh) { this.mesh[k].geometry.dispose(); this.mesh[k].geometry = B[k].geometry(); this.mesh[k].visible = B[k].i.length > 0; }
    this.onChange();
  }

  labels() { // 이름표를 그림 한 장에 모아 그린다
    const cols = (this.cols = 8), rows = (this.rows = Math.max(1, Math.ceil(this.works.length / cols))), cw = 256, ch = 158, c = document.createElement('canvas'); c.width = cols * cw; c.height = rows * ch; const g = c.getContext('2d'); g.fillStyle = '#fbfaf7'; g.fillRect(0, 0, c.width, c.height);
    this.works.forEach((w, i) => {
      const x = (i % cols) * cw + 18, y = Math.floor(i / cols) * ch, max = cw - 36; g.fillStyle = '#1b1b1b'; g.font = '600 23px "Pretendard Variable", Pretendard, sans-serif'; const L = wrap(g, w.title || say('제목 없음'), max, 2); L.forEach((t, k) => g.fillText(t, x, y + 38 + k * 28));
      g.fillStyle = '#6b6862'; g.font = '400 17px "Pretendard Variable", Pretendard, sans-serif'; wrap(g, w.note || w.from || '', max, 2).forEach((t, k) => g.fillText(t, x, y + 42 + L.length * 28 + k * 22)); g.strokeStyle = '#e4e1da'; g.lineWidth = 2; g.strokeRect((i % cols) * cw + 1, y + 1, cw - 2, ch - 2);
    });
    this.labelMat?.dispose(); this.labelMat = new T.CanvasTexture(c); this.labelMat.colorSpace = T.SRGBColorSpace; this.labelMat.anisotropy = 8; this.mats.label.map = this.labelMat; this.mats.label.color.setScalar(0.9); this.mats.label.needsUpdate = true;
  }
  dispose() { for (const it of this.items.values()) this.drop(it); for (const k in this.mesh) { this.mesh[k].geometry.dispose(); this.mats[k].dispose(); } this.soft.dispose(); this.glow.dispose(); this.labelMat?.dispose(); }
}
export function wrap(g, text, max, lines) {
  const out = []; let cur = ''; for (const ch of String(text).replace(/\s+/g, ' ').trim()) { if (g.measureText(cur + ch).width > max) { if (out.length === lines - 1) { while (cur && g.measureText(cur + '…').width > max) cur = cur.slice(0, -1); out.push(cur + '…'); return out; } const sp = cur.lastIndexOf(' '); if (sp > cur.length * 0.5 && ch !== ' ') { out.push(cur.slice(0, sp)); cur = cur.slice(sp + 1) + ch; } else { out.push(cur); cur = ch === ' ' ? '' : ch; } } else cur += ch; }
  if (cur) out.push(cur); return out;
}
export function loadImage(url) { if (Array.isArray(url)) return url.slice(1).reduce((p, u) => p.catch(() => loadImage(u)), loadImage(url[0])); return new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.decoding = 'async'; i.onload = () => (i.decode ? i.decode().catch(() => {}) : Promise.resolve()).then(() => ok(i)); i.onerror = () => no(new Error('image')); i.src = url; }); }
