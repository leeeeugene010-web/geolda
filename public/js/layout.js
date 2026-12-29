// 작품을 벽에 배치하는 계산. 화면과 무관한 순수 함수라 편집기와 3D가 함께 쓴다.
// 배치 한 건: { r: 벽 id, s: 벽 왼쪽 끝에서 작품 중심까지(m), y: 바닥에서 중심까지(m), k: 크기 배율, f?: 액자 }
export const FRAMES = {
  none: { name: '액자 없이', w: 0, mat: 0, d: 0.035 },
  thin: { name: '가는 검정', w: 0.016, mat: 0.07, d: 0.035 },
  oak: { name: '참나무', w: 0.03, mat: 0.07, d: 0.04 },
  white: { name: '흰색', w: 0.025, mat: 0.05, d: 0.04 },
  gilt: { name: '금박', w: 0.14, mat: 0, d: 0.08 },
};
const EDGE = 0.3, GAP = 0.16;

// 그림만의 크기(w,h)와 액자까지 더한 크기(W,H)
export function sizeOf(work, hang, k = 1, frame = hang.frame) {
  const ar = Math.min(6, Math.max(0.2, (work.w || 2) / (work.h || 3)));
  let w, h;
  if (hang.height) { h = hang.height; w = h * ar; } else { w = Math.sqrt(hang.area * ar); h = w / ar; }
  const q = Math.min(1, hang.maxW / w, hang.maxH / h) * k; w *= q; h *= q;
  const f = FRAMES[frame] || FRAMES.none, p = 2 * (f.w + f.mat);
  return { w, h, W: w + p, H: h + p, pad: p / 2 };
}
export const itemSize = (work, it, hang) => sizeOf(work, hang, it.k ?? 1, it.f || hang.frame);
const clampY = (run, y, H) => Math.max(run.y0 + H / 2 + 0.05, Math.min(run.y1 - H / 2 - 0.05, y));
const fits = (run, H) => H <= run.y1 - run.y0 - 0.1;

// 가장 큰 나머지 방식으로 n을 몫대로 나눈다. cap을 넘지 않는다.
function split(n, want, cap, low = 0) {
  const out = want.map((_, i) => Math.min(low, cap[i])); let left = n - out.reduce((a, b) => a + b, 0); if (left < 0) { for (let i = out.length - 1; i >= 0 && left < 0; i--) if (out[i]) { out[i]--; left++; } return out; }
  while (left > 0) { let b = -1, m = -Infinity; const s = want.reduce((a, w, i) => a + (out[i] < cap[i] ? w : 0), 0); if (s <= 0) break; for (let i = 0; i < want.length; i++) if (out[i] < cap[i]) { const v = want[i] / (out[i] + 0.5); if (v > m + 1e-9) { m = v; b = i; } } out[b]++; left--; } return out;
}
export const roomOf = (r) => r.room || r.zone;
// 자동 배치. 방마다 벽 길이만큼 몫을 나눠 빈 방이 없게 하고, 방 안에서는 문에서 잘 보이는 긴 벽부터 건다.
// 벽마다 두 점 넘게 걸 수 있으면 한 벽에 몰지 않고 큰 벽끼리 나눈다.
function share(runs, works, hang, k) {
  const N = works.length, S = works.map((w) => sizeOf(w, hang, k)), avg = S.reduce((a, s) => a + s.W, 0) / N, cap = (r, g) => Math.max(0, Math.min(r.max || 99, Math.floor((r.L - 2 * EDGE + g) / (avg + g)))), g0 = hang.gap[0], g1 = (hang.gap[0] + hang.gap[1]) / 2, rooms = [];
  for (const r of runs) { const id = roomOf(r); let q = rooms.find((x) => x.id === id); if (!q) rooms.push((q = { id, runs: [], w: 0, L: 0 })); q.runs.push(r); q.L += r.L; q.w += r.L * (r.pri > 1 ? 0.35 : 1) * (hang.share?.[id] ?? 1); }
  for (const q of rooms) q.cap = q.runs.reduce((a, r) => a + cap(r, g0), 0); if (rooms.reduce((a, q) => a + q.cap, 0) < N) return null;
  const quota = split(N, rooms.map((q) => q.w), rooms.map((q) => q.cap), N >= rooms.length * 1.5 ? 1 : 0), want = new Map();
  rooms.forEach((q, i) => { let n = quota[i], use = q.runs; if (q.L < 60) { let c = 0; use = []; const big = 0.45 * Math.max(...q.runs.map((r) => r.L)); for (const r of [...q.runs].sort((a, b) => (b.face || 0) - (a.face || 0) || a.pri - b.pri || b.L - a.L)) { if (c >= n && (n < 2 * (use.length + 1) || r.L < big)) break; const v = cap(r, g1); if (!v) continue; use.push(r); c += v; } if (c < n) use = q.runs; } const c = split(n, use.map((r) => r.L * (r.pri > 1 ? 0.5 : 1)), use.map((r) => cap(r, g0)), use.length <= n && q.L < 60 ? 1 : 0); use.forEach((r, j) => want.set(r.id, c[j])); });
  // 그림 폭이 저마다 달라서 어떤 벽에는 몫만큼 안 들어갈 수 있다. 남으면 자리가 있는 다른 벽으로 넘긴다.
  for (let t = 0; t < 40; t++) {
    const got = new Map(); let n = 0; for (const r of runs) { const a = []; let used = 0; while (n < N && a.length < (want.get(r.id) || 0)) { const s = S[n], q = s.H > r.y1 - r.y0 - 0.1 ? (r.y1 - r.y0 - 0.1 - 2 * s.pad) / s.h : 1, W = s.w * q + 2 * s.pad; if (used + W + (a.length ? g0 : 0) > r.L - 2 * EDGE) break; used += W + (a.length ? g0 : 0); a.push({ w: works[n], W, H: s.h * q + 2 * s.pad, k: k * q }); n++; } got.set(r.id, a); }
    if (n === N) { const out = {}; for (const r of runs) { const a = got.get(r.id), g = (r.L - a.reduce((x, y) => x + y.W, 0)) / (a.length + 1); let s = g; for (const it of a) { out[it.w.id] = { r: r.id, s: +(s + it.W / 2).toFixed(3), y: +clampY(r, r.cy, it.H).toFixed(3), k: +it.k.toFixed(3) }; s += it.W + g; } } return out; }
    let left = N - n; const free = runs.map((r) => ({ r, v: (r.L - 2 * EDGE - got.get(r.id).reduce((x, y) => x + y.W + g0, 0)) / (avg + g0) })).filter((x) => x.v >= 0.9 && got.get(x.r.id).length >= (want.get(x.r.id) || 0) && got.get(x.r.id).length < (x.r.max || 99)).sort((a, b) => b.v - a.v); if (!free.length) return null; for (const x of free) { if (!left) break; want.set(x.r.id, (want.get(x.r.id) || 0) + 1); left--; }
  }
  return null;
}
export function autoHang(runs, works, hang) {
  if (!works.length) return {}; const top = Math.max(...runs.map((r) => r.pri));
  for (const k of [1, 0.88]) { const r = share(runs, works, hang, k); if (r) return r; }
  if (hang.rows > 1) for (const k of [1, 0.88, 0.76]) { const r = pack(runs, works, hang, top, k, hang.rows); if (r) return r; }
  for (const k of [0.76, 0.66, 0.56, 0.46, 0.38]) { const r = share(runs, works, hang, k) || pack(runs, works, hang, top, k, 1); if (r) return r; }
  return {};
}
// 작품이 아주 많을 때: 순서대로 벽을 채운다. 간격은 다 들어가는 선에서 가장 넓게.
function pack(runs, works, hang, pri, k, rows) {
  const out = {}, list = runs.filter((r) => r.pri <= pri), rowsOf = list.flatMap((r) => Array.from({ length: rows }, (_, i) => ({ r, i })));
  const sz = (w, r) => { const s = sizeOf(w, hang, k), lim = rows > 1 ? (r.y1 - r.y0) / rows - 0.22 : r.y1 - r.y0 - 0.1, q = s.H > lim ? (lim - 2 * s.pad) / s.h : 1; return { W: s.w * q + 2 * s.pad, H: s.h * q + 2 * s.pad, k: k * q }; };
  const fill = (g) => { const got = rowsOf.map(() => []); let n = 0; rowsOf.forEach(({ r }, i) => { let used = 0; const cap = r.L - 2 * EDGE; while (n < works.length && got[i].length < (r.max || 99)) { const s = sz(works[n], r), need = (got[i].length ? g : 0) + s.W; if (used + need > cap) break; got[i].push({ w: works[n], ...s }); used += need; n++; } }); return n === works.length ? got : null; };
  let lo = hang.gap[0], hi = hang.gap[1], best = fill(lo); if (!best) return null; const wide = fill(hi); if (wide) best = wide; else for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2, f = fill(m); if (f) { best = f; lo = m; } else hi = m; }
  best.forEach((items, i) => { const { r, i: row } = rowsOf[i], g = (r.L - items.reduce((a, b) => a + b.W, 0)) / (items.length + 1); let s = g; for (const t of items) { const y = rows > 1 ? r.y0 + ((row + 0.5) * (r.y1 - r.y0)) / rows : clampY(r, r.cy, t.H); out[t.w.id] = { r: r.id, s: +(s + t.W / 2).toFixed(3), y: +y.toFixed(3), k: +t.k.toFixed(3) }; s += t.W + g; } }); return out;
}

const box = (work, it, hang) => { const z = itemSize(work, it, hang); return { a: it.s - z.W / 2, b: it.s + z.W / 2, lo: it.y - z.H / 2, hi: it.y + z.H / 2, W: z.W, H: z.H }; };

// 벽 run의 s 위치에 끼워 넣는다. 자리가 모자라면 이웃을 밀고, 그래도 안 되면 null.
const ANY = [GAP, GAP / 2, 0.01], NICE = [GAP, GAP / 2]; // 넉넉한 간격부터 시도한다
export function place(layout, byId, runs, hang, id, runId, s, y, gaps = ANY) {
  const run = runs.find((r) => r.id === runId), work = byId[id]; if (!run || !work) return null;
  const it = { k: 1, ...layout[id], r: runId }; let z = itemSize(work, it, hang);
  if (!fits(run, z.H) || z.W > run.L - 0.1) { const q = Math.min((run.y1 - run.y0 - 0.12 - 2 * z.pad) / z.h, (run.L - 0.12 - 2 * z.pad) / z.w); if (q <= 0.15) return null; it.k = +(it.k * Math.min(1, q)).toFixed(3); z = itemSize(work, it, hang); }
  it.y = +clampY(run, y ?? (layout[id]?.r === runId ? layout[id].y : run.cy), z.H).toFixed(3);
  it.s = Math.max(z.W / 2 + 0.05, Math.min(run.L - z.W / 2 - 0.05, s));
  // 한 벽의 작품을 모두 놓고, 위아래로 겹치는 것끼리만 서로 밀어낸다. 왼쪽 한계와 오른쪽 한계를 먼저 구해 자리가 되는지 본다.
  const all = Object.keys(layout).filter((o) => o !== id && layout[o].r === runId && byId[o]).map((o) => ({ id: o, s: layout[o].s, ...box(byId[o], layout[o], hang) })); all.push({ id, s: it.s, me: true, ...box(work, it, hang) }); all.sort((p, q) => p.s - q.s || (p.me ? 1 : -1));
  const n = all.length, hit = (p, q) => p.lo < q.hi - 0.004 && p.hi > q.lo + 0.004, m = all.findIndex((o) => o.me); let gap;
  const room = (G) => { gap = (p, q) => (p.W + q.W) / 2 + G; for (let i = 0; i < n; i++) { let v = 0.05 + all[i].W / 2; for (let j = 0; j < i; j++) if (hit(all[i], all[j])) v = Math.max(v, all[j].min + gap(all[i], all[j])); all[i].min = v; }
    for (let i = n - 1; i >= 0; i--) { let v = run.L - 0.05 - all[i].W / 2; for (let j = n - 1; j > i; j--) if (hit(all[i], all[j])) v = Math.min(v, all[j].max - gap(all[i], all[j])); all[i].max = v; if (all[i].min > v + 1e-6) return false; } return true; };
  if (!gaps.some(room)) return null;
  all[m].s = Math.max(all[m].min, Math.min(all[m].max, it.s));
  for (let j = m + 1; j < n; j++) { let v = Math.max(all[j].s, all[j].min); for (let i = m; i < j; i++) if (hit(all[i], all[j])) v = Math.max(v, all[i].s + gap(all[i], all[j])); all[j].s = Math.min(v, all[j].max); }
  for (let i = m - 1; i >= 0; i--) { let v = Math.min(all[i].s, all[i].max); for (let j = i + 1; j < n; j++) if (hit(all[i], all[j])) v = Math.min(v, all[j].s - gap(all[i], all[j])); all[i].s = Math.max(v, all[i].min); }
  const next = { ...layout }; for (const o of all) next[o.id] = { ...(o.me ? it : layout[o.id]), s: +o.s.toFixed(3) }; return next;
}
// 두 작품의 자리를 맞바꾼다.
export function swap(layout, byId, runs, hang, a, b) {
  const A = layout[a], B = layout[b]; if (!B) return null;
  const go = (shrink) => { const fix = (id, to, by) => { const run = runs.find((r) => r.id === to.r), it = { ...(layout[id] || { k: 1 }), r: to.r, s: to.s, y: to.y }; let z = itemSize(byId[id], it, hang); if (shrink) { const q = itemSize(byId[by], to, hang), f = Math.min(1, (q.W - 2 * z.pad) / z.w, (q.H - 2 * z.pad) / z.h); it.k = Math.floor(Math.max(0.1, it.k * f) * 1000) / 1000; z = itemSize(byId[id], it, hang); } it.y = +clampY(run, to.y, z.H).toFixed(3); it.s = +Math.max(z.W / 2 + 0.05, Math.min(run.L - z.W / 2 - 0.05, to.s)).toFixed(3); return it; };
    const next = { ...layout, [a]: fix(a, B, b) }; if (A) next[b] = fix(b, A, a); else delete next[b]; for (const id of A ? [a, b] : [a]) { const t = place(next, byId, runs, hang, id, next[id].r, next[id].s, next[id].y); if (!t) return null; Object.assign(next, t); } return next; };
  return go(false) || go(true); // 크기 때문에 안 되면 서로의 자리에 맞게 줄여서 바꾼다
}
// 여러 작품을 순서대로 한 벽에 놓는다. 자리가 모자라면 그 벽의 작품을 조금씩 줄여 본다.
export function fitIn(layout, byId, runs, hang, ids, runId, s, y) {
  const run = runs.find((r) => r.id === runId), many = ids.length > 1, at = (from, gaps) => { let L = { ...from }; if (many) for (const i of ids) delete L[i]; const z = ids.map((i) => itemSize(byId[i], from[i] || { k: 1 }, hang).W), sum = z.reduce((a, b) => a + b, 0) + GAP * (z.length - 1); let x = Math.max(0.05, Math.min(run.L - sum - 0.05, s - sum / 2)); for (let j = 0; j < ids.length; j++) { L = place({ ...L, ...(from[ids[j]] ? { [ids[j]]: from[ids[j]] } : {}) }, byId, runs, hang, ids[j], runId, many ? x + z[j] / 2 : s, y, gaps); if (!L) return null; x += z[j] + GAP; } return L; };
  let L = at(layout, NICE); if (L) return { layout: L, shrunk: false }; for (const gaps of [NICE, ANY]) for (const f of [0.93, 0.87, 0.81, 0.75, 0.69, 0.63, 0.57, 0.52]) { const from = { ...layout }; for (const i in from) if (from[i].r === runId || ids.includes(i)) from[i] = { ...from[i], k: +(from[i].k * f).toFixed(3) }; for (const i of ids) if (!from[i]) from[i] = { r: runId, s, y: run.cy, k: f }; L = at(from, gaps); if (L) return { layout: L, shrunk: true }; } return null;
}
// 한 벽의 작품을 같은 간격, 같은 높이로 고르게
export function even(layout, byId, runs, hang, runId, sameY = true) {
  const run = runs.find((r) => r.id === runId), ids = Object.keys(layout).filter((o) => layout[o].r === runId && byId[o]).sort((p, q) => layout[p].s - layout[q].s); if (!ids.length) return layout;
  const Z = Object.fromEntries(ids.map((i) => [i, itemSize(byId[i], layout[i], hang)])), spread = (list, next, y) => { const g = (run.L - list.reduce((a, i) => a + Z[i].W, 0)) / (list.length + 1); if (g < 0.03) return false; let s = g; for (const i of list) { next[i] = { ...layout[i], s: +(s + Z[i].W / 2).toFixed(3), ...(y ? { y: +clampY(run, run.cy, Z[i].H).toFixed(3) } : {}) }; s += Z[i].W + g; } return true; };
  const one = { ...layout }; if (spread(ids, one, sameY)) return one; const ys = ids.map((i) => layout[i].y), mid = (Math.min(...ys) + Math.max(...ys)) / 2, two = { ...layout }, hi = ids.filter((i) => layout[i].y > mid), lo = ids.filter((i) => layout[i].y <= mid); if (!hi.length || !spread(hi, two) || !spread(lo, two)) return layout;
  for (const a of hi) for (const b of lo) if (Math.abs(two[a].s - two[b].s) < (Z[a].W + Z[b].W) / 2 && Math.abs(two[a].y - two[b].y) < (Z[a].H + Z[b].H) / 2) return layout; return two;
}
// 벽에 걸린 순서(관람 순서)
export function tourOrder(layout, runs) {
  const at = Object.fromEntries(runs.map((r, i) => [r.id, i]));
  return Object.keys(layout).filter((id) => layout[id].r in at).sort((a, b) => at[layout[a].r] - at[layout[b].r] || layout[a].s - layout[b].s || layout[b].y - layout[a].y);
}
export function hueSort(works) {
  const key = (w) => { const h = /^#?([0-9a-f]{6})$/i.exec(w.color || ''); if (!h) return [2, 0]; const [r, g, b] = [0, 2, 4].map((i) => parseInt(h[1].slice(i, i + 2), 16) / 255), M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m; if (d < 0.09) return [1, -M]; const x = M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; return [0, (x + 0.6) % 6]; };
  return works.map((w) => [key(w), w]).sort((a, b) => a[0][0] - b[0][0] || a[0][1] - b[0][1]).map((x) => x[1]);
}
