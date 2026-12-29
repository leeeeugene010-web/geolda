import { Kit, mix } from '../kit.js';
import * as p from '../parts.js';
const { prof, P } = p, PI = Math.PI, D = PI / 180;
// 루브르: 붉은 벽, 쌍기둥과 금박 기둥머리, 장식 격자 볼트, 철골 유리 천창
export default function (k) {
  const X = 5.5, Z = 25, bl = 10, y0 = 5.35, sp = 6.6, R = 5.5, r1 = R - 0.3, hw = 0.95, rw = 0.75, e0 = 0.1, e1 = 1.08;
  k.den = 22; k.level = 0.62; k.wb = 0.45; k.tone = [1.02, 1, 0.96];
  const M = {
    damask: { tex: 'damask', ts: 1.25, tint: [0.92, 0.9, 0.9] }, parquet: { tex: 'parquet', ts: [1.28, 1.13], kind: 'floor', reflect: 0.6, rough: 0.42 }, border: { color: '#4a2f1c', kind: 'floor', reflect: 0.62, rough: 0.35, pat: { type: 'block', w: 1.4, h: 0.14, stagger: 0.37, joint: 0.003, vary: 0.16 } },
    stone: { color: '#e6dcc9' }, frieze: { color: '#c9c3b2' }, panel: { tex: 'cofferGold', ts: 1, tint: [0.94, 0.92, 0.9] }, gold: { color: '#cf9c3e', metal: 0.42, rough: 0.3, shine: 1.3 }, base: { color: '#e4dfd5', shine: 0.7, rough: 0.3 },
    red: { tex: 'marbleRed', ts: [1.5, 1.41], shine: 1, rough: 0.16 }, green: { tex: 'marbleGreen', ts: 1.5, tint: [1.5, 1.5, 1.45], shine: 0.9, rough: 0.2 }, sky: { kind: 'emit', color: '#f3f8ff', emit: [7, 7.3, 7.7], glow: 1.12 }, iron: { color: '#5d6462', shine: 0.5, rough: 0.5 },
    wood: { color: '#4a2d1a', shine: 0.8, rough: 0.35 }, metal: { color: '#a98647', metal: 0.8, rough: 0.28 }, seat: { color: '#5a1b16', shine: 0.7, rough: 0.42 }, leg: { color: '#8d6c35', metal: 0.8, rough: 0.3 }, dark: { color: '#17181a', shine: 0.5, rough: 0.5 }, body: { color: '#1b1b1c', shine: 0.6, rough: 0.4 }, lens: { kind: 'emit', color: '#fff3dc', emit: [0, 0, 0], glow: 1.6 }, white: { color: '#eceae4' }, exit: { kind: 'emit', tex: 'exit', ts: [0.42, 0.21], emit: [0, 0, 0], glow: 1 }, rail: { color: '#2a2725', metal: 0.5, rough: 0.35 },
  }; for (const n in M) k.mat(n, M[n]);

  // ---- 바닥: 헤링본 마루, 테두리, 놋쇠 환기구
  k.floor('parquet', Kit.rect(-X + 1.5, -Z + 1.2, X - 1.5, Z - 1.2)); k.floor('border', [Kit.rect(-X, -Z, X, Z), Kit.rect(-X + 1.5, -Z + 1.2, X - 1.5, Z - 1.2)]);
  k.floors = [[Kit.rect(-X, -Z, X, Z)]]; k.fine(() => { p.frameRect({ sweep: (m, c, f) => k.sweep(m, c, f.map((g) => ({ p: [g.p[0], 0.002, g.p[1]], o: [0, 1, 0], u: [g.u[0], 0, g.u[1]] }))) }, 'gold', [[0, 0.02], [0, 0]], -X + 1.5, -Z + 1.2, X - 1.5, Z - 1.2); });
  for (const z of [16, 5, -6, -17]) p.grille(k, { frame: 'metal', dark: 'dark' }, 0, z, 1, 0.3);

  // ---- 볼트: 격자 천장, 가로 갈비, 철골 천창
  const onVault = (z0, a0, r, f) => k.with(([x, y, z]) => { const a = a0 + y / r, q = r - z; return [q * Math.cos(a), sp + q * Math.sin(a), z0 + x]; }, f);
  const arc = (m, a0, a1, r, za, zb, o = {}) => k.grid(m, Math.max(2, Math.ceil((a1 - a0) / 4)), o.n || 1, (u, v) => { const a = (a1 + (a0 - a1) * u) * D; return [r * Math.cos(a), sp + r * Math.sin(a), mix(za, zb, v)]; }, r * (a1 - a0) * D, Math.abs(zb - za), { v: true, ...o }), cm = { rib: 'stone', gold: 'gold', panel: 'panel' };
  k.fine(() => {
    for (let i = 0; i < 5; i++) {
      const s = Z - i * bl - rw, n = s - bl + 2 * rw, len = s - n, A = 8, Bn = 61;
      for (const [a0, a1] of [[A, Bn], [180 - Bn, 180 - A]]) { const rows = 4, cols = 6, ah = ((a1 - a0) * D) / rows, w = len / cols; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) onVault(n + (c + 0.5) * w, a0 * D + (r + 0.5) * ah, R, () => p.coffer(k, w, ah * R, cm, { b: 0.12, d: 0.2 })); }
      arc('stone', 0, A, R, n, s, { n: 8 }); arc('stone', 180 - A, 180, R, n, s, { n: 8 }); arc('stone', Bn, Bn + 2, R, n, s, { n: 8 }); arc('stone', 178 - Bn, 180 - Bn, R, n, s, { n: 8 });
      // 천창: 안쪽 면, 유리 너머 하늘, 휘어진 철제 살
      const g0 = Bn + 2, g1 = 178 - Bn, zz = [n + 0.22, s - 0.22]; for (const [z, f] of [[n, 1], [s, -1]]) { arc('stone', g0, g1, R, f > 0 ? z : z - 0.22, f > 0 ? z + 0.22 : z); k.grid('stone', 14, 1, (u, v) => { const a = (f > 0 ? mix(g1, g0, u) : mix(g0, g1, u)) * D, q = R + 0.34 * v; return [q * Math.cos(a), sp + q * Math.sin(a), f > 0 ? zz[0] : zz[1]]; }, 5, 0.34); }
      for (const [a, f] of [[g0, 1], [g1, -1]]) k.grid('stone', 9, 1, (u, v) => { const q = R + 0.34 * v, z = f > 0 ? mix(zz[0], zz[1], u) : mix(zz[1], zz[0], u); return [q * Math.cos(a * D), sp + q * Math.sin(a * D), z]; }, 8, 0.34);
      k.grid('sky', 14, 1, (u, v) => { const a = mix(g1, g0, u) * D, q = R + 0.34; return [q * Math.cos(a), sp + q * Math.sin(a), mix(zz[0], zz[1], v)]; }, 5, 8);
      const rib = (z, w, d) => { const F = Array.from({ length: 15 }, (_, j) => { const a = mix(g1, g0, j / 14) * D; return { p: [(R + 0.14) * Math.cos(a), sp + (R + 0.14) * Math.sin(a), z], o: [-Math.cos(a), -Math.sin(a), 0], u: [0, 0, 1] }; }); k.sweep('iron', [[[-d, -w], [0, -w]], [[0, -w], [0.012, 0], [0, w]], [[0, w], [-d, w]]], F); };
      for (let c = 0; c <= 10; c++) rib(mix(zz[0], zz[1], c / 10), c % 5 ? 0.014 : 0.03, c % 5 ? 0.05 : 0.09); for (let c = 0; c <= 6; c++) { const a = mix(g0, g1, c / 6) * D; onVault(0, a, R + 0.14, () => k.box('iron', zz[0], -0.013, -0.05, zz[1], 0.013, 0.004, { faces: 'tbs' })); }
      onVault((n + s) / 2, PI / 2, R, () => p.frameRect(k, 'gold', P.bead(0.022), -len / 2 + 0.24, -((g1 - g0) / 2) * D * R + 0.03, len / 2 - 0.24, ((g1 - g0) / 2) * D * R - 0.03));
    }
    for (let i = 0; i <= 5; i++) { // 가로 갈비
      const z = Z - i * bl, za = Math.max(-Z, z - rw), zb = Math.min(Z, z + rw), full = i > 0 && i < 5, n = 14, st = (168 / n) * D; if (full) for (let j = 0; j < n; j++) onVault(z, 6 * D + (j + 0.5) * st, r1, () => p.coffer(k, 1, st * r1, cm, { b: 0.09, d: 0.13 })); else arc('stone', 6, 174, r1, za, zb); arc('stone', 0, 6, r1, za, zb); arc('stone', 174, 180, r1, za, zb);
      if (full) for (const q of [-1, 1]) arc('stone', 6, 174, r1, q < 0 ? za : z + 0.5, q < 0 ? z - 0.5 : zb);
      for (const [zz, f] of [[zb, 1], [za, -1]]) if (Math.abs(zz) < Z) { const F = Array.from({ length: 45 }, (_, j) => { const a = (f > 0 ? mix(180, 0, j / 44) : mix(0, 180, j / 44)) * D; return { p: [r1 * Math.cos(a), sp + r1 * Math.sin(a), zz], o: [0, 0, f], u: [Math.cos(a), Math.sin(a), 0] }; }); k.sweep('stone', prof(0, 0, ['l', 0, 0.09], ['l', 0.02, 0], ['s', 0.03, 0.08], ['l', 0, 0.05], ['l', -0.05, 0], ['l', 0, 0.08]), F); k.sweep('gold', prof(0.004, 0.02, ['t', 0, 0.035]), F); }
    }
  });

  // ---- 양쪽 벽
  const path = (s, a, b) => { const q = []; for (let i = 0; i <= 5; i++) { const z = Z - i * bl; if (i > 0) q.push([a, z + hw]); if (i > 0) q.push([b, z + hw]); else q.push([b, Z]); if (i < 5) q.push([b, z - hw], [a, z - hw]); else q.push([b, -Z]); } const m = q.map(([d, z]) => [s * (X - d), z]); return s < 0 ? m : m.reverse(); };
  const entab = (pts) => { const f = (m, ...c) => p.mould(k, m, prof(...c), pts, 0, { step: 1 });
    f('stone', 0, y0, ['l', 0, 0.13], ['l', 0.018, 0], ['l', 0, 0.15]); f('gold', 0.018, y0 + 0.28, ['t', 0, 0.03]); f('stone', 0.018, y0 + 0.31, ['s', 0.045, 0.05], ['l', 0, 0.03], ['l', -0.063, 0]); f('frieze', 0, y0 + 0.39, ['l', 0, 0.39]); f('stone', 0, y0 + 0.78, ['l', 0.02, 0], ['c', 0.03, 0.05], ['l', 0, 0.13], ['l', 0.075, 0], ['o', 0.035, 0.05], ['l', 0.14, 0], ['l', 0, 0.09]); f('gold', 0.3, y0 + 1.1, ['t', 0, 0.026]); f('stone', 0.3, y0 + 1.126, ['s', 0.075, 0.09], ['l', 0, 0.034], ['l', -0.375, 0]);
    for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.5) continue; p.dentils(k, 'stone', a, b, y0 + 0.845, 0.075, 0.1, 0.055, 0.055, { z: 0.05 }); const n = Math.max(1, Math.round(L / 0.62)), ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); k.place(a[0], y0 + 0.585, a[1], ry, () => { for (let j = 0; j < n; j++) k.with(([x, y, z]) => [x + ((j + 0.5) * L) / n, y, z], () => p.rosette(k, 'gold', 0.13, 0.04, 8)); }); }
  };
  const skip = [0, 1, 2, 3, 4, 5].map((i) => [i * bl - hw - 0.05, i * bl + hw + 0.05]), base = { rib: 'stone' };
  for (const s of [-1, 1]) {
    k.wall([s * X, -s * Z], [s * X, s * Z], 0, sp, 'damask', { hang: { zone: '회랑', skip, y0: 1.1, y1: 5.15, cy: 2.62, off: 0.004 }, nav: false }); k.seg(s * (X - 0.12), Z, s * (X - 0.12), -Z);
    k.fine(() => { entab(path(s, e0, e1)); const bt = s < 0 ? [-X, -X + e0 + 0.01] : [X - e0 - 0.01, X]; k.quad('stone', [bt[0], y0, -Z], [bt[1], y0, -Z], [bt[1], y0, Z], [bt[0], y0, Z]); });
    for (let i = 0; i <= 5; i++) {
      const z = Z - i * bl, za = Math.max(-Z, z - hw), zb = Math.min(Z, z + hw), [xa, xb] = s < 0 ? [-X, -X + e1] : [X - e1, X], x1 = s < 0 ? xb : xa, side = s < 0 ? 'e' : 'w', face = s < 0 ? [[x1, zb], [x1, za]] : [[x1, za], [x1, zb]], loop = s < 0 ? [[-X, zb], [x1, zb], [x1, za], [-X, za]] : [[X, za], [x1, za], [x1, zb], [X, zb]];
      k.solid(xa, za, xb, zb, true, true);
      k.fine(() => {
        k.box('stone', xa, y0, za, xb, y0 + 0.01, zb, { faces: 'b' }); k.box('green', xa, 0.1, za, xb, 0.9, zb, { faces: side + (zb < Z ? 's' : '') + (za > -Z ? 'n' : ''), v: false, den: 1 }); p.mould(k, 'base', prof(0.05, 0, ['l', 0, 0.12], ['s', -0.045, 0.06], ['l', -0.005, 0]), loop, 0); p.mould(k, 'base', prof(0, 0.86, ['c', 0.03, 0.04], ['l', 0.012, 0], ['t', 0, 0.045], ['l', 0, 0.035], ['l', -0.042, 0]), loop, 0); k.quad('base', [xa, 0.98, zb], [xb, 0.98, zb], [xb, 0.98, za], [xa, 0.98, za]);
        // 기둥 뒤 벽기둥
        k.box('stone', s < 0 ? -X : X - 0.2, 0.98, za, s < 0 ? -X + 0.2 : X, y0, zb, { faces: side + 'ns' }); k.place(s * (X - 0.2), 0, z, s < 0 ? PI / 2 : -PI / 2, () => { if (zb - za > 1.5) p.frameRect(k, 'gold', P.bead(0.014), -0.16, 1.4, 0.16, 4.9); });
        for (const c of i === 0 ? [-0.46] : i === 5 ? [0.46] : [-0.46, 0.46]) k.place(s * (X - 0.66), 0.98, z + c, 0, () => p.column(k, { base: 'base', shaft: 'red', cap: 'gold' }, 0.225, y0 - 0.98, { bell: 'stone' }));
      });
    }
    for (let i = 0; i < 5; i++) { // 벽 한 칸: 굽도리, 대리석 징두리, 금테
      const zs = Z - i * bl - hw, zn = zs - bl + 2 * hw, a = s < 0 ? [s * X, zs] : [s * X, zn], b = s < 0 ? [s * X, zn] : [s * X, zs], L = zs - zn;
      k.fine(() => {
        p.mould(k, 'base', P.base(0.2, 0.07), [a, b], 0); p.mould(k, 'stone', prof(0, 0.92, ['c', 0.03, 0.035], ['l', 0.01, 0], ['t', 0, 0.045], ['l', 0, 0.03], ['l', -0.04, 0]), [a, b], 0);
        k.place(a[0], 0, a[1], Math.atan2(-(b[1] - a[1]), b[0] - a[0]), () => {
          k.quad('stone', [0, 0.18, 0.02], [L, 0.18, 0.02], [L, 0.93, 0.02], [0, 0.93, 0.02]); const n = 4; for (let j = 0; j < n; j++) { const u0 = 0.14 + (j * (L - 0.14)) / n, u1 = u0 + (L - 0.14) / n - 0.14; k.quad('green', [u0, 0.3, 0.024], [u1, 0.3, 0.024], [u1, 0.83, 0.024], [u0, 0.83, 0.024]); k.with((q) => [q[0], q[1], q[2] + 0.02], () => p.frameRect(k, 'stone', P.panel(0.045, 0.022), u0, 0.3, u1, 0.83)); }
          p.frameRect(k, 'gold', prof(0, 0, ['l', 0.014, 0], ['t', 0, 0.03], ['l', 0, 0.008], ['l', -0.014, 0]), 0.1, 1.12, L - 0.1, 5.2, 0.002);
          if (i % 2 === 1) k.with((q) => [q[0] + (s < 0 ? L - 0.42 : 0.42), q[1] + 1.42, q[2]], () => p.hygrometer(k, { white: 'white', dark: 'dark' }));
        });
        for (const u of [0.14, 0.38, 0.62, 0.86]) { const z = mix(zs, zn, u); p.spotlight(k, { body: 'body', lens: 'lens' }, s * (X - 0.62), sp + 0.32, z, s < 0 ? -PI / 2 : PI / 2, 0.55, 1.5); }
      });
      k.fine(() => p.lowRail(k, 'rail', [s * (X - 0.78), zs - 0.15], [s * (X - 0.78), zn + 0.15]));
    }
  }
  // ---- 양 끝: 부채꼴 창
  const fan = 3.1, top = (L, H) => Array.from({ length: 41 }, (_, i) => [L / 2 + R * Math.cos((i / 40) * PI), H + R * Math.sin((i / 40) * PI)]), hole = (L, H) => Array.from({ length: 33 }, (_, i) => [L / 2 + fan * Math.cos((i / 32) * PI), H + 0.72 + fan * Math.sin((i / 32) * PI)]);
  const end = (z, f, o) => {
    const a = [-f * X, z], b = [f * X, z]; k.wall(a, b, 0, sp, 'damask', { top, wins: [{ loop: hole(2 * X, sp) }], ...o }); const c = [0, sp + 0.72, z], ax = [f, 0, 0], out = [0, 0, f];
    k.fine(() => {
      entab([[-f * (X - e1), z + f * e0], [f * (X - e1), z + f * e0]]); k.sweep('stone', P.casing(0.3, 0.12), Kit.arch(c, fan, PI, 0, 40, ax, out)); k.sweep('gold', prof(0.03, 0.02, ['t', 0, 0.04]), Kit.arch(c, fan, PI, 0, 40, ax, out));
      k.grid('stone', 40, 1, (u, v) => { const t = PI * u; return [f * fan * Math.cos(t), c[1] + fan * Math.sin(t), z - f * 0.35 * (1 - v)]; }, fan * PI, 0.35); k.box('stone', -fan - 0.2, c[1] - 0.14, f > 0 ? z - 0.35 : z - 0.1, fan + 0.2, c[1], f > 0 ? z + 0.1 : z + 0.35, { faces: 'tnsb' });
      for (let j = 1; j < 8; j++) { const t = (PI * j) / 8; k.beam('iron', [0.55 * Math.cos(t), c[1] + 0.55 * Math.sin(t), z - f * 0.18], [fan * Math.cos(t), c[1] + fan * Math.sin(t), z - f * 0.18], 0.045, 0.06); } for (const r of [0.55, 1.5, 2.35]) k.tube('iron', Array.from({ length: 25 }, (_, j) => [r * Math.cos((PI * j) / 24), c[1] + r * Math.sin((PI * j) / 24), z - f * 0.18]), 0.026, 6);
      p.mould(k, 'base', P.base(0.2, 0.07), [[-f * X, z], [f * X, z]], 0); p.mould(k, 'stone', prof(0, 0.92, ['c', 0.03, 0.035], ['l', 0.01, 0], ['t', 0, 0.045], ['l', 0, 0.03], ['l', -0.04, 0]), [[-f * X, z], [f * X, z]], 0);
    });
    k.planar('sky', [-f * fan, c[1], z - f * 0.36], [f, 0, 0], [0, 1, 0], [[...Array.from({ length: 33 }, (_, i) => [fan + fan * Math.cos((i / 32) * PI), fan * Math.sin((i / 32) * PI)])]]);
  };
  end(-Z, 1, { hang: { zone: '회랑', name: '정면 벽', skip: [[0, 1.2], [2 * X - 1.2, 2 * X]], y0: 1.1, y1: 5.2, cy: 2.75 }, nav: false }); k.seg(-X, -Z + 0.1, X, -Z + 0.1); end(Z, -1, {});
  k.fine(() => {
    k.place(0, 0, -Z, 0, () => { k.quad('green', [-X, 0.2, 0.02], [X, 0.2, 0.02], [X, 0.92, 0.02], [-X, 0.92, 0.02]); p.frameRect(k, 'gold', prof(0, 0, ['l', 0.014, 0], ['t', 0, 0.03], ['l', 0, 0.008], ['l', -0.014, 0]), -X + 1.25, 1.12, X - 1.25, 5.2, 0.002); });
    k.place(0, 0, Z, PI, () => { // 입구 문
      p.panelDoor(k, { wood: 'wood', gold: 'gold', metal: 'metal' }, 2.7, 4.1, { gold: true }); const F = [{ p: [-1.35, 0, 0], o: [0, 0, 1], u: [-1, 0, 0] }, { p: [-1.35, 2, 0], o: [0, 0, 1], u: [-1, 0, 0] }, { p: [-1.35, 4.1, 0], o: [0, 0, 1], u: [-1, 1, 0] }, { p: [0, 4.1, 0], o: [0, 0, 1], u: [0, 1, 0] }, { p: [1.35, 4.1, 0], o: [0, 0, 1], u: [1, 1, 0] }, { p: [1.35, 2, 0], o: [0, 0, 1], u: [1, 0, 0] }, { p: [1.35, 0, 0], o: [0, 0, 1], u: [1, 0, 0] }]; k.sweep('base', P.casing(0.3, 0.14), F);
      p.mould(k, 'base', P.crown(0.32, 0.3), [[-1.95, 0], [-1.95, 0.08], [1.95, 0.08], [1.95, 0]], 4.5); k.box('base', -1.72, 4.4, 0, 1.72, 4.52, 0.06, { faces: 'sew' }); p.dentils(k, 'base', [-1.7, 0.07], [1.7, 0.07], 4.52, 0.06, 0.07, 0.05, 0.05); k.with((q) => [q[0], q[1] + 4.95, q[2] + 0.02], () => p.exitSign(k, { dark: 'dark', exit: 'exit' }, 0.42));
    });
    const b = { seat: 'seat', leg: 'leg' }; for (const z of [11, 0.5, -11.5]) p.cushionBench(k, b, 0, z, 0.85, 2.3, 0.46); p.guardChair(k, { seat: 'dark', leg: 'rail' }, -X + 1.45, 5.9, PI / 2); p.guardChair(k, { seat: 'dark', leg: 'rail' }, X - 1.45, -14.1, -PI / 2);
  });
  k.sortRuns((r) => { const q = r.at(r.L / 2); return q.z < -24 ? 99 : Math.round((Z - q.z) / bl) * 2 + (q.x > 0 ? 1 : 0); });
  k.footprint = Kit.rect(-X - 0.9, -Z - 0.9, X + 0.9, Z + 0.9); k.spawn = { x: 0, z: 22.4, yaw: 0 }; k.shot = { p: [0.7, 1.85, 21.5], t: [-0.25, 3.25, 0], fov: 50 }; k.probe = { x: 0, z: 12 };
  k.title = { x: -2.35, z: 15.6, ry: 0.3, w: 1.35, h: 1.9, stand: true, bg: '#241311', ink: '#efe0c2' }; k.seg(-3, 15.4, -1.7, 15.8, true);
  k.hang = { area: 3, maxW: 3.8, maxH: 3.4, gap: [0.5, 3], frame: 'gilt', rows: 2, light: 0.95, pool: 0.05 };
}
