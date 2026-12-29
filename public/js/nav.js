// 걸을 수 있는 곳: 벽에 부딪히지 않게 하고, 누른 곳까지 문을 지나 돌아가는 길을 찾는다.
const RAD = 0.36;
const inLoop = (l, x, z) => { let c = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) { const [a, b] = l[i], [p, q] = l[j]; if (b > z !== q > z && x < ((p - a) * (z - b)) / (q - b) + a) c = !c; } return c; };
export class FlatNav {
  constructor(kit) {
    this.kit = kit; this.segs = kit.segs; this.discs = kit.discs; const f = kit.footprint; this.x0 = Math.min(...f.map((p) => p[0])); this.z0 = Math.min(...f.map((p) => p[1])); const c = (this.c = 0.32);
    const nx = (this.nx = Math.ceil((Math.max(...f.map((p) => p[0])) - this.x0) / c) + 1), nz = (this.nz = Math.ceil((Math.max(...f.map((p) => p[1])) - this.z0) / c) + 1), g = (this.g = new Uint8Array(nx * nz));
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = this.x0 + i * c, z = this.z0 + j * c; g[j * nx + i] = this.clear(x, z) && kit.floors.some((l) => inLoop(l[0], x, z) && !l.slice(1).some((h) => inLoop(h, x, z))) ? 1 : 0; }
    const q = [this.cell(kit.spawn.x, kit.spawn.z)]; g[q[0]] = 2; while (q.length) { const k = q.pop(), i = k % nx, j = (k / nx) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const I = i + a, J = j + b; if (I < 0 || J < 0 || I >= nx || J >= nz) continue; const n = J * nx + I; if (g[n] === 1) { g[n] = 2; q.push(n); } } }
  }
  cell(x, z) { return Math.max(0, Math.min(this.nz - 1, Math.round((z - this.z0) / this.c))) * this.nx + Math.max(0, Math.min(this.nx - 1, Math.round((x - this.x0) / this.c))); }
  pos(k) { return { x: this.x0 + (k % this.nx) * this.c, z: this.z0 + ((k / this.nx) | 0) * this.c }; }
  clear(x, z, r = RAD) {
    for (const [ax, az, bx, bz] of this.segs) { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), ex = x - ax - dx * t, ez = z - az - dz * t; if (ex * ex + ez * ez < r * r) return false; }
    for (const [cx, cz, q] of this.discs) if ((x - cx) ** 2 + (z - cz) ** 2 < (q + r) ** 2) return false; return true;
  }
  locate(p) { return { x: p.x, z: p.z }; }
  y(p) { return this.kit.groundY(p.x, p.z); }
  step(p, dx, dz) {
    let x = p.x + dx, z = p.z + dz;
    for (let it = 0; it < 4; it++) {
      let hit = false;
      for (const [ax, az, bx, bz] of this.segs) { const ex = bx - ax, ez = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1))); let qx = x - ax - ex * t, qz = z - az - ez * t; const d = Math.hypot(qx, qz); if (d < RAD) { if (d < 1e-5) { qx = p.x - x || 1e-3; qz = p.z - z; } const l = Math.hypot(qx, qz) || 1; x += (qx / l) * (RAD - d + 1e-4); z += (qz / l) * (RAD - d + 1e-4); hit = true; } }
      for (const [cx, cz, r] of this.discs) { const qx = x - cx, qz = z - cz, d = Math.hypot(qx, qz) || 1e-4; if (d < r + RAD) { x += (qx / d) * (r + RAD - d); z += (qz / d) * (r + RAD - d); hit = true; } }
      if (!hit) break;
    }
    return this.g[this.cell(x, z)] || this.clear(x, z, RAD * 0.9) ? { x, z } : { x: p.x, z: p.z };
  }
  snap(x, z) { const k = this.cell(x, z); if (this.g[k] === 2) return k; let b = -1, m = 1e9; for (let n = 0; n < this.g.length; n++) if (this.g[n] === 2) { const q = this.pos(n), d = (q.x - x) ** 2 + (q.z - z) ** 2; if (d < m) { m = d; b = n; } } return b; }
  free(x, z) { return this.g[this.cell(x, z)] === 2; }
  // 지도에서 누른 곳과 가장 가까운, 설 수 있는 자리
  land(p) { const q = this.free(p.x, p.z) ? { x: p.x, z: p.z } : this.pos(this.snap(p.x, p.z)); return this.step(q, 0, 0); }
  sees(a, b) { const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 0.15); for (let i = 1; i < n; i++) if (!this.free(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n)) return false; return true; }
  path(a, b) {
    if (this.sees(a, b) && this.free(b.x, b.z)) return [b];
    const { g, nx, nz } = this, s = this.snap(a.x, a.z), t = this.snap(b.x, b.z), G = new Float64Array(g.length).fill(1e9), done = new Uint8Array(g.length), from = new Int32Array(g.length).fill(-1), tx = t % nx, tz = (t / nx) | 0, open = [[0, s]]; G[s] = 0;
    const push = (f, k) => { open.push([f, k]); let i = open.length - 1; while (i) { const p = (i - 1) >> 1; if (open[p][0] <= open[i][0]) break; [open[p], open[i]] = [open[i], open[p]]; i = p; } }, pop = () => { const r = open[0], l = open.pop(); if (open.length) { open[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= open.length) break; if (c + 1 < open.length && open[c + 1][0] < open[c][0]) c++; if (open[i][0] <= open[c][0]) break; [open[c], open[i]] = [open[i], open[c]]; i = c; } } return r; };
    while (open.length) { const [, k] = pop(); if (k === t) break; if (done[k]) continue; done[k] = 1; const i = k % nx, j = (k / nx) | 0; for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { if (!u && !v) continue; const I = i + u, J = j + v; if (I < 0 || J < 0 || I >= nx || J >= nz) continue; const n = J * nx + I; if (g[n] !== 2 || (u && v && (g[j * nx + I] !== 2 || g[J * nx + i] !== 2))) continue; const c = G[k] + (u && v ? 1.414 : 1); if (c < G[n]) { G[n] = c; from[n] = k; push(c + Math.hypot(I - tx, J - tz), n); } } }
    if (from[t] < 0) return [this.pos(t)]; const p = []; for (let k = t; k !== -1; k = from[k]) p.push(this.pos(k)); p.reverse(); p[0] = { x: a.x, z: a.z }; if (this.free(b.x, b.z)) p.push(b);
    const out = []; let i = 0; while (i < p.length - 1) { let j = p.length - 1; while (j > i + 1 && !this.sees(p[i], p[j])) j--; out.push(p[j]); i = j; } return out;
  }
  // a에서 b가 벽이나 기둥에 가리는지
  hidden(a, b) { const X = b.x - a.x, Z = b.z - a.z; for (const g of this.segs) { if (!g.tall) continue; const ex = g[2] - g[0], ez = g[3] - g[1], k = X * ez - Z * ex; if (Math.abs(k) < 1e-9) continue; const t = ((g[0] - a.x) * ez - (g[1] - a.z) * ex) / k, u = ((g[0] - a.x) * Z - (g[1] - a.z) * X) / k; if (t > 0 && t < 1 && u >= 0 && u <= 1) return true; } return false; }
  // 작품 앞에 설 자리: 벽에서 d만큼. 난간이나 의자 너머로 물러서도 되지만 벽과 기둥에 가리면 안 된다. 의자가 놓인 곳이면 조금 비켜 선다.
  stand(run, s, d) {
    const p = run.at(s), w = { x: p.x + p.nx * 0.15, z: p.z + p.nz * 0.15 }, at = (q, e) => ({ x: p.x + p.nx * q - p.nz * e, z: p.z + p.nz * q + p.nx * e }), ok = (a) => this.free(a.x, a.z) && this.clear(a.x, a.z) && !this.hidden(w, a); if (ok(at(d, 0))) return at(d, 0); let b = null, m = 9;
    for (const e of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) for (let q = 0.75; q <= d + 1.6; q += 0.1) { const c = Math.abs(q - d) + Math.abs(e) * 0.7; if (c < m && ok(at(q, e))) { m = c; b = at(q, e); } }
    return b || this.pos(this.snap(p.x + p.nx * Math.min(1.4, d), p.z + p.nz * Math.min(1.4, d)));
  }
}
// 나선 경사로. 같은 (x,z)에 층이 겹치므로 돌아 올라간 각도 t로 위치를 구분한다. t가 없으면 1층.
export class SpiralNav {
  constructor(o) { Object.assign(this, o); this.T = Math.PI * 2; this.max = this.turns * this.T - 0.06; this.r0 = o.Ri + o.pw + 0.34; }
  ang(x, z) { return Math.atan2(z, x) - this.A0; }
  wrap(a) { return a - this.T * Math.floor(a / this.T); }
  at(r, t) { return { x: r * Math.cos(this.A0 + t), z: r * Math.sin(this.A0 + t) }; }
  outer(t) { const m = (((t + this.B / 2) % this.B) + this.B) % this.B - this.B / 2; return Math.abs(m) * this.Ro < 0.5 ? this.Ro - 1.42 : this.Ro - 0.85; }
  y(p) { return p.t > 0 ? (this.P * p.t) / this.T : 0; }
  locate(p) { const r = Math.hypot(p.x, p.z), q = { x: p.x, z: p.z }; if (p.t != null) return { ...q, t: p.t }; if (r < this.Ri || p.y == null) return q; const a = this.wrap(this.ang(p.x, p.z)); let b = 0, m = 1e9; for (let k = 0; k < this.turns; k++) { const d = Math.abs((this.P * (a + k * this.T)) / this.T - p.y); if (d < m) { m = d; b = a + k * this.T; } } if (this.T - a < this.open && Math.abs(p.y) < m) return q; return { ...q, t: Math.min(this.max, b) }; }
  step(p, dx, dz) {
    const x = p.x + dx, z = p.z + dz; let r = Math.hypot(x, z);
    if (p.t != null) {
      let da = this.ang(x, z) - this.ang(p.x, p.z); da = Math.atan2(Math.sin(da), Math.cos(da)); const t = p.t + da; if (t < 0) return this.ground(x, z); if (t < 0.17 && r < this.r0) return this.ground(x, z);
      const T = Math.min(this.max, t); return { ...this.at(Math.max(this.r0, Math.min(this.outer(T), r)), T), t: T };
    }
    const a = this.wrap(this.ang(x, z)); if (r > this.Ri - 0.36 && a < 0.6 && a >= 0 && Math.hypot(p.x, p.z) > this.Ri - 0.5 && (a < 0.17 || r > this.r0)) return { ...this.at(Math.max(this.r0, Math.min(this.outer(a), r)), a), t: a };
    return this.ground(x, z);
  }
  ground(x, z) { let r = Math.hypot(x, z) || 1e-3; const a = this.wrap(this.ang(x, z)), b = a - this.T, door = b > -this.open + 0.05 || a < 0.14; if (this.desk) { const w = Math.atan2(z, x), d = this.desk; if (w > d.a0 - 0.05 && w < d.a1 + 0.05 && r > d.r - 0.36) { const q = (d.r - 0.36) / r; return { x: x * q, z: z * q }; } } if (r < this.hole + 0.36) { const q = (this.hole + 0.36) / r; return { x: x * q, z: z * q }; } if (r <= this.Ri - 0.36) return { x, z }; if (door) { const c = Math.max(-this.open + 0.06, b > -this.open ? b : -0.02); if (r > this.Ri) return this.at(Math.min(this.Ro - 0.5, r), a < 0.14 ? a : c); return { x, z }; } const q = (this.Ri - 0.36) / r; return { x: x * q, z: z * q }; }
  land(p) { if (p.t == null) return this.ground(p.x, p.z); const t = Math.max(0.17, Math.min(this.max, p.t)); return { ...this.at(Math.max(this.r0, Math.min(this.outer(t), Math.hypot(p.x, p.z))), t), t }; }
  arc(t0, r0, t1, r1) { const n = Math.max(1, Math.ceil(Math.abs(t1 - t0) / 0.2)); return Array.from({ length: n }, (_, i) => { const u = (i + 1) / n, t = t0 + (t1 - t0) * u, m = this.Ri + 2.35, e = Math.min(1, 4 * Math.min(u, 1 - u) * n * 0.2), r = (r0 + (r1 - r0) * u) * (1 - e) + m * e; return { ...this.at(r, t), t }; }); }
  path(a, b) {
    const ra = Math.hypot(a.x, a.z), rb = Math.hypot(b.x, b.z), out = []; if (a.t != null && b.t != null) return this.arc(a.t, ra, b.t, rb); const gate = this.at(this.Ri - 0.9, -0.2), foot = { ...this.at(10.5, -0.06) };
    const flat = (p, q) => { const o = []; const n = Math.hypot(q.x - p.x, q.z - p.z); let c = 1e9; for (let i = 0; i <= 10; i++) c = Math.min(c, Math.hypot(p.x + ((q.x - p.x) * i) / 10, p.z + ((q.z - p.z) * i) / 10)); if (n > 1 && c < this.hole + 0.4) { const m = Math.atan2(p.z + q.z, p.x + q.x) + 0.001; o.push({ x: 2.6 * Math.cos(m), z: 2.6 * Math.sin(m) }); } o.push(q); return o; };
    if (a.t == null && b.t == null) return flat(a, b); if (a.t == null) { if (ra < this.Ri) out.push(...flat(a, gate)); return [...out, foot, ...this.arc(0.01, 10.5, b.t, rb)]; } return [...this.arc(a.t, ra, 0.01, 10.5), foot, gate, ...flat(gate, b)];
  }
  toward(p, n, st) { const d = Math.hypot(n.x - p.x, n.z - p.z) || 1, u = Math.min(1, st / d), x = p.x + (n.x - p.x) * u, z = p.z + (n.z - p.z) * u; return n.t != null ? { x, z, t: Math.max(0, (p.t ?? 0) + (n.t - (p.t ?? 0)) * u) } : u >= 1 || !p.t ? { x, z } : { x, z, t: Math.max(0, p.t * (1 - u)) }; }
  stand(run, s, d) { const t = run.t(s), r = Math.max(this.r0 + 0.1, this.Ro - d); return { ...this.at(Math.min(this.outer(t), r), t), t }; }
}
