// 미술관을 조립하는 도구. 브라우저와 조명 계산기(Node)가 같은 코드를 쓴다.
// 좌표: x 오른쪽, y 위, z 아래쪽(지도 기준 남쪽). 단위는 미터.
// 넓은 면은 라이트맵, 몰딩·장식 같은 잔 디테일은 꼭짓점마다 조명을 저장한다.
import { ShapeUtils, Vector2 } from 'three';
import AVG from './texavg.js';

export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const mix = (a, b, t) => a + (b - a) * t;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
// '#rrggbb' → 선형 rgb
export const hex = (h) => [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const SIDE = { n: '북쪽 벽', e: '동쪽 벽', s: '남쪽 벽', w: '서쪽 벽' };

export class Kit {
  constructor() {
    this.mats = {}; this.patches = []; this.runs = []; this.segs = []; this.discs = []; this.floors = []; this.marks = []; this.spots = [];
    this.sky = [0, 0, 0]; this.sun = null; this.den = 20; this.atlas = [2048, 2048]; this.eye = 1.6; this.groundY = () => 0; this.xf = null; this.isFine = false;
  }
  // color 단색, tex 그림(없으면 단색), ts 그림 한 장의 실제 크기(m)
  // kind: matte|floor|emit|glass|backdrop|none, shine 0..1 광택, metal 금속, pat 줄눈 무늬
  // emit 조명 계산용 밝기, glow 화면에 보이는 밝기, bake:false 조명 없음, block:false 빛을 막지 않음
  mat(id, def) {
    const c = typeof def.color === 'string' ? hex(def.color) : def.color, t = def.tint ? (typeof def.tint === 'string' ? hex(def.tint) : def.tint) : [1, 1, 1], a = c || AVG[def.tex] || [0.8, 0.8, 0.8], lit = def.kind === 'emit' || def.kind === 'none' || def.kind === 'backdrop' || def.kind === 'glass';
    this.mats[id] = { ts: 2, bake: !lit, block: def.kind !== 'glass' && def.kind !== 'backdrop', ...def, color: c, tint: t, albedo: def.kind === 'emit' || def.kind === 'none' ? [0.5, 0.5, 0.5] : a.map((v, i) => Math.min(0.9, v * t[i])), id }; return id;
  }

  // ---- 좌표 변환과 잔 디테일 ---------------------------------------------------
  with(f, body) { const o = this.xf; this.xf = o ? (p) => o(f(p)) : f; body(this); this.xf = o; return this; }
  place(x, y, z, ry, body, s = 1) { const c = Math.cos(ry) * s, n = Math.sin(ry) * s; return this.with((p) => [x + p[0] * c + p[2] * n, y + p[1] * s, z - p[0] * n + p[2] * c], body); }
  // 옆으로 눕히기: 로컬 y를 dir 방향으로
  aim(from, dir, body) { const v = unit(dir), u = unit(Math.abs(v[1]) > 0.95 ? cross([1, 0, 0], v) : cross([0, 1, 0], v)), w = cross(u, v); return this.with((p) => [0, 1, 2].map((i) => from[i] + u[i] * p[0] + v[i] * p[1] + w[i] * p[2]), body); }
  fine(body) { const o = this.isFine; this.isFine = true; body(this); this.isFine = o; return this; }

  add(p, o) { // 면 하나를 등록
    const m = this.mats[p.mat]; if (!m) throw new Error('재질 없음: ' + p.mat);
    p.fine = (o.v ?? this.isFine) && m.bake; if (this.spinning) p.spin = this.spinning; p.den = o.den ?? 1; p.hang = !!o.isHang; p.zone = o.zone;
    if (p.fine || p.type === 2) p.N = normals(p.P, p.I);
    this.patches.push(p); return this;
  }
  // 이미 만들어진 그물을 그대로 놓는다. P 좌표, I 삼각형, T 그림 위치(m)
  mesh(mat, P, I, T, o = {}) { const f = this.xf, n = P.length / 3, Q = new Array(P.length); for (let i = 0; i < n; i++) { let p = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]; if (f) p = f(p); Q[i * 3] = p[0]; Q[i * 3 + 1] = p[1]; Q[i * 3 + 2] = p[2]; } return this.add({ type: 2, mat, P: Q, T: T || new Array(n * 2).fill(0), M: [], I, lu: 1, lv: 1 }, { v: true, ...o }); }
  // 돌아가는 부품(시곗바늘). at을 중심으로 z축 둘레로 돈다. 12시를 보는 모습으로 만든다.
  spin(name, body) { const o = this.spinning, q = this.xf ? this.xf([0, 0, 0]) : [0, 0, 0]; this.spinning = { name, at: q }; body(this); this.spinning = o; return this; }
  // 평면 다각형. U×V가 보이는 쪽을 향한다. loops[0]이 바깥, 나머지는 구멍.
  planar(mat, O, U, V, loops, o = {}) {
    if (this.xf) { const f = this.xf, q = f(O); U = sub(f([O[0] + U[0], O[1] + U[1], O[2] + U[2]]), q); V = sub(f([O[0] + V[0], O[1] + V[1], O[2] + V[2]]), q); O = q; }
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const [u, v] of loops[0]) { a = Math.min(a, u); c = Math.max(c, u); b = Math.min(b, v); d = Math.max(d, v); }
    const O2 = [0, 1, 2].map((i) => O[i] + U[i] * a + V[i] * b), L = loops.map((l) => l.map(([u, v]) => [u - a, v - b])), outer = L[0].map((p) => new Vector2(...p)), holes = L.slice(1).map((l) => l.map((p) => new Vector2(...p)));
    if (ShapeUtils.isClockWise(outer)) outer.reverse(); for (const h of holes) if (!ShapeUtils.isClockWise(h)) h.reverse();
    const tris = ShapeUtils.triangulateShape(outer, holes), pts = [...outer, ...holes.flat()], ou = dot(O2, U), ov = dot(O2, V), P = [], T = [], M = [];
    for (const p of pts) { for (let i = 0; i < 3; i++) P.push(O2[i] + U[i] * p.x + V[i] * p.y); T.push(ou + p.x + (o.tu || 0), ov + p.y + (o.tv || 0)); M.push(p.x, p.y); }
    return this.add({ type: 1, mat, P, T, M, I: tris.flat(), n: unit(cross(U, V)), lu: c - a, lv: d - b, O: O2, U, V, loops: L }, { ...o, v: o.v ?? false });
  }
  // 휘어진 면. fn(u,v)는 0..1을 받아 좌표를 돌려준다. ∂u×∂v가 보이는 쪽.
  grid(mat, nu, nv, fn, lu, lv, o = {}) {
    const P = [], T = [], M = [], I = [], w = nu + 1, f = this.xf, tu = o.tu || 0, tv = o.tv || 0, U = o.uv ? o.uv[0] : lu, V = o.uv ? o.uv[1] : lv;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv; let p = fn(u, v); if (f) p = f(p); P.push(p[0], p[1], p[2]); T.push(tu + u * U, tv + v * V); M.push(u * lu, v * lv); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i, b = a + 1, c = a + w, d = c + 1; I.push(a, b, d, a, d, c); }
    return this.add({ type: 0, mat, P, T, M, I, nu, nv, lu, lv }, o);
  }
  quad(mat, a, b, c, d, o = {}) { // a→b 오른쪽, a→d 위
    const lu = len(a, b), lv = len(a, d), s = o.v ?? this.isFine ? 0.8 : 1e9, nu = Math.min(60, Math.max(1, Math.ceil(lu / s))), nv = Math.min(20, Math.max(1, Math.ceil(lv / s)));
    return this.grid(mat, nu, nv, (u, v) => [0, 1, 2].map((i) => mix(mix(a[i], b[i], u), mix(d[i], c[i], u), v)), lu, lv, o);
  }
  // 단면을 길을 따라 밀어낸다(몰딩). curves: 부드럽게 이어지는 단면 조각들 [[밖,위],...]
  // frames: {p, o(밖 방향), u(위 방향)}. 길은 벽을 바라볼 때 왼쪽에서 오른쪽으로.
  sweep(mat, curves, frames, o = {}) {
    const S = [0]; for (let i = 1; i < frames.length; i++) S.push(S[i - 1] + len(frames[i].p, frames[i - 1].p)); const L = S[S.length - 1] || 1, w = frames.length, f = this.xf;
    for (const c of typeof curves[0][0] === 'number' ? [curves] : curves) {
      const P = [], T = [], M = [], I = []; let q = 0;
      c.forEach(([a, b], j) => { if (j) q += Math.hypot(a - c[j - 1][0], b - c[j - 1][1]); frames.forEach((g, i) => { let p = [0, 1, 2].map((k) => g.p[k] + g.o[k] * a + g.u[k] * b); if (f) p = f(p); P.push(...p); T.push(S[i], q); M.push(S[i], q); }); });
      for (let j = 0; j < c.length - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i, b = a + 1, e = a + w, d = e + 1; I.push(a, b, d, a, d, e); }
      this.add({ type: 2, mat, P, T, M, I, lu: L, lv: q }, { ...o, v: true });
    }
    return this;
  }
  // 평면도 위의 꺾은 선 → 몰딩이 따라갈 길 (모서리는 45도로 맞물림)
  static run(pts, y = 0, o = {}) {
    const st = o.step || 0.9, P = [], closed = o.closed, n = pts.length, seg = (i) => { const a = pts[i], b = pts[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l, l]; };
    for (let i = 0; i < (closed ? n + 1 : n); i++) {
      const k = i % n, A = i > 0 || closed ? seg((k - 1 + n) % n) : null, B = i < n - 1 || closed ? seg(k) : null, na = A ? [-A[1], A[0]] : [-B[1], B[0]], nb = B ? [-B[1], B[0]] : na, d = 1 + na[0] * nb[0] + na[1] * nb[1], m = d < 0.05 ? nb : [(na[0] + nb[0]) / d, (na[1] + nb[1]) / d];
      P.push({ p: [pts[k][0], y, pts[k][1]], o: [m[0], 0, m[1]], u: [0, 1, 0] });
      if (B && (closed ? i < n : i < n - 1) && B[2] > st * 1.5) { const c = Math.round(B[2] / st); for (let j = 1; j < c; j++) P.push({ p: [pts[k][0] + (B[0] * B[2] * j) / c, y, pts[k][1] + (B[1] * B[2] * j) / c], o: [nb[0], 0, nb[1]], u: [0, 1, 0] }); }
    }
    return P;
  }
  // 세로면 안의 호(아치 몰딩). c 중심, r 반지름, 방향 ax: 호가 놓인 가로 방향, out: 튀어나오는 방향
  static arch(c, r, a0, a1, n, ax = [1, 0, 0], out = [0, 0, 1]) { return Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n, d = [ax[0] * Math.cos(a), Math.sin(a), ax[2] * Math.cos(a)]; return { p: [c[0] + d[0] * r, c[1] + d[1] * r, c[2] + d[2] * r], o: out, u: d }; }); }
  static ringPath(cx, y, cz, rx, rz = rx, n = 64, inward = true) { return Array.from({ length: n + 1 }, (_, i) => { const a = ((inward ? i : n - i) / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), l = Math.hypot(c / rx, s / rz), k = inward ? -1 : 1; return { p: [cx + rx * c, y, cz + rz * s], o: [(k * c) / rx / l, 0, (k * s) / rz / l], u: [0, 1, 0] }; }); }

  floor(mat, loops, y = 0, o = {}) { if (!Array.isArray(loops[0][0])) loops = [loops]; if (o.plan !== false) this.floors.push(loops); return this.planar(mat, [0, y, 0], [1, 0, 0], [0, 0, -1], loops.map((l) => l.map(([x, z]) => [x, -z])), o); }
  ceil(mat, loops, y, o = {}) { if (!Array.isArray(loops[0][0])) loops = [loops]; return this.planar(mat, [0, y, 0], [1, 0, 0], [0, 0, 1], loops, o); }
  static rect(x0, z0, x1, z1) { return [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]; }
  static ring(cx, cz, rx, rz = rx, n = 72, a0 = 0) { return Array.from({ length: n }, (_, i) => { const a = a0 + (i / n) * Math.PI * 2; return [cx + rx * Math.cos(a), cz + rz * Math.sin(a)]; }); }

  // 직선 벽. 왼쪽 끝 a에서 오른쪽 끝 b로(벽을 바라보는 사람 기준).
  // doors: [{s,w,h}] 바닥에서 뚫린 문, wins: [{s,w,y,h}|{loop}] 창(구멍), hang: 작품을 걸 수 있으면 {zone, ...}
  wall(a, b, y0, y1, mat, o = {}) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-d[1], d[0]], doors = [...(o.doors || [])].sort((p, q) => p.s - q.s), wins = o.wins || [], H = y1 - y0, lp = [[0, 0]];
    for (const g of doors) lp.push([g.s - g.w / 2, 0], [g.s - g.w / 2, g.h], [g.s + g.w / 2, g.h], [g.s + g.w / 2, 0]);
    lp.push([L, 0]); if (o.top) lp.push(...o.top(L, H)); else lp.push([L, H], [0, H]);
    const holes = wins.map((g) => g.loop || [[g.s - g.w / 2, g.y - y0], [g.s + g.w / 2, g.y - y0], [g.s + g.w / 2, g.y + g.h - y0], [g.s - g.w / 2, g.y + g.h - y0]]);
    this.planar(mat, [a[0], y0, a[1]], [d[0], 0, d[1]], [0, 1, 0], [lp, ...holes], { ...o, isHang: !!o.hang && (o.hang.pri || 1) === 1, zone: typeof o.hang?.zone === 'string' ? o.hang.zone : undefined, v: false });
    const cuts = doors.map((g) => [g.s - g.w / 2, g.s + g.w / 2]), pi = this.patches.length - 1, at = (s) => [a[0] + d[0] * s, a[1] + d[1] * s];
    if (o.nav !== false && y0 < 1) this.spans(L, cuts).forEach(([p, q]) => this.seg(...at(p), ...at(q), true));
    if (o.base) this.spans(L, cuts).forEach(([p, q]) => this.sweep(o.base.mat, o.base.prof || [[0.003, 0], [0.003, o.base.h]], Kit.run([at(p), at(q)], y0), {}));
    if (o.hang) {
      const h = o.hang, off = h.off || 0;
      this.spans(L, [...cuts, ...wins.filter((g) => g.w).map((g) => [g.s - g.w / 2, g.s + g.w / 2]), ...(h.skip || [])]).forEach(([p, q]) => { if (q - p < 1.3) return;
        this.run({ zone: typeof h.zone === 'function' ? h.zone(p, q) : h.zone, room: h.room, face: h.face, side: h.side || (Math.abs(n[0]) > Math.abs(n[1]) ? (n[0] > 0 ? 'w' : 'e') : n[1] > 0 ? 'n' : 's'), L: q - p, y0: (h.y0 ?? 0), y1: h.y1 ?? y1, cy: h.cy, pri: h.pri || 1, max: h.max, name: h.name, ...(h.floorY ? { floorY: (s) => h.floorY(...at(p + s)) } : {}), lm: (s, y) => ({ p: pi, u: p + s, v: y - y0 + (h.floorY ? h.floorY(...at(p + s)) : 0) }), at: (s) => ({ x: a[0] + d[0] * (p + s) + n[0] * off, z: a[1] + d[1] * (p + s) + n[1] * off, nx: n[0], nz: n[1] }) }); });
    }
    return this;
  }
  spans(L, cuts) { const out = []; let p = 0; for (const [a, b] of [...cuts].sort((x, y) => x[0] - y[0])) { if (a > p + 0.01) out.push([p, a]); p = Math.max(p, b); } if (L > p + 0.01) out.push([p, L]); return out; }

  // 곡선 벽. curve(s) → [x,z] (호의 길이로 매개), 벽을 바라볼 때 왼쪽에서 오른쪽으로.
  curveWall(curve, L, y0, y1, n, mat, o = {}) {
    const y0f = typeof y0 === 'function' ? y0 : () => y0, y1f = typeof y1 === 'function' ? y1 : () => y1, pi = this.patches.length, parts = Math.max(1, Math.ceil(L / (o.split || 12))), H = y1f(L / 2) - y0f(L / 2);
    for (let k = 0; k < parts; k++) { const s0 = (L * k) / parts, sl = L / parts, m = Math.max(1, Math.ceil(n / parts)); this.grid(mat, m, o.nv || 1, (u, v) => { const s = s0 + u * sl, [x, z] = curve(s), a = y0f(s), b = y1f(s); return [x, a + (b - a) * v, z]; }, sl, H, { ...o, tu: s0, isHang: !!o.hang && (o.hang.pri || 1) === 1, zone: o.hang?.zone, v: false }); }
    if (o.nav !== false) for (let i = 0; i < n; i++) this.seg(...curve((L * i) / n), ...curve((L * (i + 1)) / n), true);
    if (o.hang) this.run({ L, y0: 0, y1: H, ...o.hang, curved: true, lm: (s, y) => { const k = Math.min(parts - 1, Math.floor((s / L) * parts)); return { p: pi + k, u: s - (L * k) / parts, v: y }; }, at: (s) => this.frame(curve, s, L, o.hang.off || 0) });
    return this;
  }
  frame(curve, s, L, off) { const e = 0.02, p = curve(Math.max(0, s - e)), q = curve(Math.min(L, s + e)), [x, z] = curve(s), l = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = -(q[1] - p[1]) / l, nz = (q[0] - p[0]) / l; return { x: x + nx * off, z: z + nz * off, nx, nz }; }
  // 타원 호를 길이로 매개한 곡선. a0→a1(라디안).
  static arc(cx, cz, rx, rz, a0, a1) {
    const N = 400, T = [0]; let L = 0; const p = (a) => [cx + rx * Math.cos(a), cz + rz * Math.sin(a)];
    for (let i = 1; i <= N; i++) { const q = p(a0 + ((a1 - a0) * (i - 1)) / N), r = p(a0 + ((a1 - a0) * i) / N); L += Math.hypot(r[0] - q[0], r[1] - q[1]); T.push(L); }
    return [(s) => { let lo = 0, hi = N; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (T[m] <= s) lo = m; else hi = m; } const t = (s - T[lo]) / (T[hi] - T[lo] || 1); return p(a0 + ((a1 - a0) * (lo + t)) / N); }, L];
  }
  run(r) { const k = `${r.zone}-${r.side || 'a'}`, i = this.runs.filter((q) => q.key === k).length + 1, o = { pri: 1, floorY: () => 0, ...r, key: k, id: `${k}${i}` }; o.cy ??= 1.55; o.name = r.name || SIDE[r.side] || '벽'; this.runs.push(o); return o; }

  // ---- 덩어리 -----------------------------------------------------------
  // faces: 만들 면 (기본 위+옆 4면). t 위, b 아래, n s e w 옆.
  box(mat, x0, y0, z0, x1, y1, z1, o = {}) {
    const f = o.faces || 'tnsew', d = { den: o.den ?? 0.7, v: o.v }, q = (...p) => this.quad(o.mats?.[p[0]] || mat, ...p.slice(1), d);
    if (f.includes('t')) q('t', [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]); if (f.includes('b')) q('b', [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
    if (f.includes('s')) q('s', [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); if (f.includes('n')) q('n', [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
    if (f.includes('e')) q('e', [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]); if (f.includes('w')) q('w', [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
    if (o.solid) this.solid(x0, z0, x1, z1, o.solid === 'plan'); return this;
  }
  // 두 점을 잇는 각재
  beam(mat, a, b, w, h = w, o = {}) { const l = len(a, b); return this.aim(a, sub(b, a), () => { const [x, z] = [w / 2, h / 2], n = Math.max(1, Math.min(30, Math.ceil(l / 1.2))), F = [[[-x, z], [x, z]], [[x, z], [x, -z]], [[x, -z], [-x, -z]], [[-x, -z], [-x, z]]]; for (const [p, q] of F) this.grid(mat, 1, n, (u, v) => [mix(p[0], q[0], u), v * l, mix(p[1], q[1], u)], w, l, { v: true, ...o }); if (o.cap) for (const t of [0, 1]) this.quad(mat, ...(t ? [[-x, l, z], [x, l, z], [x, l, -z], [-x, l, -z]] : [[-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z]]), { v: true }); }); }
  solid(x0, z0, x1, z1, mark = true, tall) { this.seg(x0, z0, x1, z0, tall); this.seg(x1, z0, x1, z1, tall); this.seg(x1, z1, x0, z1, tall); this.seg(x0, z1, x0, z0, tall); if (mark) this.marks.push(Kit.rect(x0, z0, x1, z1)); return this; }
  cyl(mat, x, z, r, y0, y1, n = 16, o = {}) {
    const r1 = o.r1 ?? r, a0 = o.a0 ?? 0, a1 = o.a1 ?? Math.PI * 2, s = o.inward ? 1 : -1;
    this.grid(mat, n, o.nv || 1, (u, v) => { const a = a0 + (a1 - a0) * (s > 0 ? u : 1 - u), R = r + (r1 - r) * v; return [x + R * Math.cos(a), y0 + (y1 - y0) * v, z + R * Math.sin(a)]; }, Math.abs(a1 - a0) * Math.max(r, r1), Math.abs(y1 - y0) || 0.1, { den: o.den ?? 0.7, v: o.v });
    if (o.cap) this.lid(o.capMat || mat, x, z, r1, y1, n, o); if (o.bot) this.lid(o.capMat || mat, x, z, r, y0, n, { ...o, down: true }); if (o.solid) { this.discs.push([x, z, r]); if (o.solid === 'plan') this.marks.push(Kit.ring(x, z, r, r, 20)); } return this;
  }
  lid(mat, x, z, r, y, n = 24, o = {}) { const f = o.down ? 1 : -1; return this.grid(mat, n, 1, (u, v) => { const a = f * u * Math.PI * 2, q = r * (1 - v * 0.999); return [x + q * Math.cos(a), y, z + q * Math.sin(a)]; }, r * 6.28, r, { den: o.den ?? 0.5, v: o.v }); }
  disc(mat, x, z, r, y, n = 32, o = {}) { return this[o.down ? 'ceil' : 'floor'](mat, Kit.ring(x, z, r, o.rz || r, n), y, { plan: false, den: o.den ?? 0.7 }); }
  // 회전체: 옆모습 [[반지름, 높이], ...] 여러 조각이면 조각 사이는 각진 모서리
  lathe(mat, x, z, prof, n = 24, o = {}) { for (const c of typeof prof[0][0] === 'number' ? [prof] : prof) { let l = 0; for (let i = 1; i < c.length; i++) l += Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1]); this.grid(mat, n, c.length - 1, (u, v) => { const [r, y] = c[Math.round(v * (c.length - 1))], a = -u * Math.PI * 2; return [x + r * Math.cos(a), y, z + r * Math.sin(a)]; }, Math.PI * 2 * Math.max(...c.map((p) => p[0])), l, { v: true, ...o }); } return this; }
  // 공간의 곡선을 따라가는 관(난간, 줄, 전선)
  tube(mat, pts, r, n = 8, o = {}) { const F = []; let u = null; for (let i = 0; i < pts.length; i++) { const d = unit(sub(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)])); if (!u) u = unit(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])); else u = unit(sub(u, [d[0] * dot(u, d), d[1] * dot(u, d), d[2] * dot(u, d)])); F.push([u, cross(d, u)]); } let l = 0; for (let i = 1; i < pts.length; i++) l += len(pts[i], pts[i - 1]); return this.grid(mat, n, pts.length - 1, (a, v) => { const i = Math.round(v * (pts.length - 1)), t = a * Math.PI * 2, c = Math.cos(t) * r, s = Math.sin(t) * r; return [0, 1, 2].map((k) => pts[i][k] + F[i][0][k] * c + F[i][1][k] * s); }, 6.28 * r, l, { v: true, ...o }); }
  ball(mat, x, y, z, r, n = 12, o = {}) { const m = o.m || Math.max(3, n >> 1), h = o.half ? 0.5 : 0; return this.grid(mat, n, m, (u, v) => { const a = -u * Math.PI * 2, b = (h + (1 - h) * v - 0.5) * Math.PI, c = Math.cos(b); return [x + r * c * Math.cos(a), y + r * Math.sin(b) * (o.sy || 1), z + r * c * Math.sin(a)]; }, 6.28 * r, 3.14 * r, { v: true, ...o }); }

  // ---- 방 ---------------------------------------------------------------
  // doors: {n:[{at,w,h}], ...} at은 벽을 따라가는 세계 좌표. hang: {n:true|{...}, ...}
  room(zone, x0, z0, x1, z1, H, o) {
    const W = { n: [[x0, z0], [x1, z0], (v) => v - x0], e: [[x1, z0], [x1, z1], (v) => v - z0], s: [[x1, z1], [x0, z1], (v) => x1 - v], w: [[x0, z1], [x0, z0], (v) => z1 - v] };
    if (o.floor) this.floor(o.floor, Kit.rect(x0, z0, x1, z1), 0, o.floorOpt); if (o.ceil) this.ceil(o.ceil, [Kit.rect(x0, z0, x1, z1), ...(o.ceilHoles || [])], H);
    for (const k of 'nesw') { if (o.skip?.includes(k)) continue; const [a, b, f] = W[k], h = o.hang?.[k]; this.wall(a, b, 0, H, o.mats?.[k] || o.wall, { doors: (o.doors?.[k] || []).map((g) => ({ ...g, s: f(g.at) })), wins: (o.wins?.[k] || []).map((g) => ({ ...g, s: f(g.at) })), hang: h ? { zone, side: k, ...(h === true ? {} : h) } : null, base: o.base }); }
    return this;
  }
  // 두 방 사이 문의 두께: 바닥, 옆면, 윗면. axis는 지나가는 방향.
  pass(x0, z0, x1, z1, h, axis, mats) {
    this.floor(mats.floor, Kit.rect(x0, z0, x1, z1), 0, { den: 0.8 }); this.ceil(mats.wall, Kit.rect(x0, z0, x1, z1), h, { den: 0.8 });
    if (axis === 'z') { this.wall([x0, z1], [x0, z0], 0, h, mats.wall, { den: 0.8 }); this.wall([x1, z0], [x1, z1], 0, h, mats.wall, { den: 0.8 }); } else { this.wall([x0, z0], [x1, z0], 0, h, mats.wall, { den: 0.8 }); this.wall([x1, z1], [x0, z1], 0, h, mats.wall, { den: 0.8 }); } return this;
  }
  // 따로 서 있는 가벽 (양면에 걸 수 있음)
  slab(zone, x0, z0, x1, z1, h, mat, o = {}) {
    const hz = (side) => (o.hang === false ? null : { zone, side, name: (/가벽$/.test(zone) ? '' : '가벽 ') + { s: '북쪽 면', n: '남쪽 면', e: '서쪽 면', w: '동쪽 면' }[side], y1: h, ...(o.hang || {}), ...(o.hangs?.[side] || {}) }), X = x1 - x0 > 1.3, Z = z1 - z0 > 1.3, W = { base: o.base, den: o.den };
    this.wall([x1, z0], [x0, z0], 0, h, mat, { ...W, hang: X ? hz('s') : null }); this.wall([x0, z1], [x1, z1], 0, h, mat, { ...W, hang: X ? hz('n') : null }); this.wall([x0, z0], [x0, z1], 0, h, mat, { ...W, hang: Z ? hz('e') : null }); this.wall([x1, z1], [x1, z0], 0, h, mat, { ...W, hang: Z ? hz('w') : null });
    this.quad(o.topMat || mat, [x0, h, z1], [x1, h, z1], [x1, h, z0], [x0, h, z0], { den: 0.4 }); this.marks.push(Object.assign(Kit.rect(x0, z0, x1, z1), { wall: true })); return this;
  }

  // 관람 순서. 자동 배치와 자동 관람이 이 순서를 따른다.
  sortRuns(f) { this.runs.sort((a, b) => f(a) - f(b)); return this; }
  // tall: 벽과 기둥처럼 작품을 가리는 것. 난간이나 의자는 걸음만 막고 시야는 막지 않는다.
  seg(ax, az, bx, bz, tall) { if (this.xf) { const a = this.xf([ax, 0, az]), b = this.xf([bx, 0, bz]); [ax, az, bx, bz] = [a[0], a[2], b[0], b[2]]; } this.segs.push(Object.assign([ax, az, bx, bz], { tall: !!tall })); return this; }

  // ---- 조명 저장 자리 -----------------------------------------------------
  // 넓은 면은 라이트맵에서 차지할 칸 patch.r = [x, y, w, h](픽셀), 잔 디테일은 꼭짓점 번호 patch.vo
  pack() {
    const lit = this.patches.filter((p) => this.mats[p.mat].bake !== false), list = lit.filter((p) => !p.fine), [W, HM] = this.atlas, pad = 2; let vo = 0; for (const p of lit) if (p.fine) { p.vo = vo; vo += p.P.length / 3; }
    const fit = (den) => {
      for (const p of list) { p._w = Math.min(W - 2 * pad, Math.max(3, Math.round(p.lu * den * p.den) + 1)); p._h = Math.max(3, Math.round(p.lv * den * p.den) + 1); }
      const s = [...list].sort((a, b) => b._h - a._h || b._w - a._w); let x = 0, y = 0, row = 0; for (const p of s) { const w = p._w + 2 * pad, h = p._h + 2 * pad; if (x + w > W) { x = 0; y += row; row = 0; } if (row === 0) row = h; p.r = [x + pad, y + pad, p._w, p._h]; x += w; } return y + row;
    };
    let lo = 1, hi = this.den; if (fit(hi) > HM) { for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (fit(m) <= HM) lo = m; else hi = m; } } else lo = hi; const H = fit(lo); this.lm = { W, H: Math.ceil(H / 4) * 4, den: lo, nv: vo }; return this.lm;
  }
}
function normals(P, I) {
  const N = new Float32Array(P.length); for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const i of [a, b, c]) { N[i] += x; N[i + 1] += y; N[i + 2] += z; } }
  // 처음과 끝이 맞닿는 면(기둥 등)은 이음새의 법선을 하나로
  const seen = new Map(); for (let i = 0; i < P.length; i += 3) { const k = `${Math.round(P[i] * 2e3)},${Math.round(P[i + 1] * 2e3)},${Math.round(P[i + 2] * 2e3)}`, j = seen.get(k); if (j === undefined) seen.set(k, i); else { for (let d = 0; d < 3; d++) N[j + d] += N[i + d]; N[i] = NaN; N[i + 1] = j; } }
  for (let i = 0; i < P.length; i += 3) if (!Number.isNaN(N[i])) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; } for (let i = 0; i < P.length; i += 3) if (Number.isNaN(N[i])) { const j = N[i + 1]; N[i] = N[j]; N[i + 1] = N[j + 1]; N[i + 2] = N[j + 2]; } return N;
}
