// 평면도 그리기. 고르기 화면의 작은 도면, 관람 화면의 지도, 배치 편집기가 함께 쓴다.
const T = Math.PI * 2, f = (v) => +v.toFixed(2), poly = (l) => 'M' + l.map(([x, z]) => `${f(x)} ${f(z)}`).join('L') + 'Z';
const box = (pts, m) => { const X = pts.map((p) => p[0]), Z = pts.map((p) => p[1]), a = Math.min(...X) - m, b = Math.min(...Z) - m; return [f(a), f(b), f(Math.max(...X) + m - a), f(Math.max(...Z) + m - b)]; };
// 가구의 테두리는 벽 선으로 그리지 않는다
const loose = (kit, [a, b, c, d]) => (kit.title?.stand && Math.hypot((a + c) / 2 - kit.title.x, (b + d) / 2 - kit.title.z) < 0.6) || kit.marks.some((m) => !m.wall && m.length === 4 && [[a, b], [c, d]].every(([x, z]) => m.some((p) => Math.abs(p[0] - x) < 0.02 && Math.abs(p[1] - z) < 0.02)));
export function planOf(kit) {
  const sp = kit.spiral; if (!sp) {
    return { box: box(kit.footprint, 0.6), foot: poly(kit.footprint), slab: kit.marks.filter((m) => m.wall).map(poly).join(''), floor: kit.floors.map((l) => l.map(poly).join('')), wall: kit.segs.filter((s) => !loose(kit, s)).map(([a, b, c, d]) => `M${f(a)} ${f(b)}L${f(c)} ${f(d)}`).join(''), mark: kit.marks.filter((m) => !m.wall).map(poly).join(''), at: (r, s) => r.at(s), pos: (p) => p, back: (x, z) => ({ x, z }) };
  }
  // 나선 경사로는 달팽이처럼 바깥으로 풀어서 그린다. 안쪽이 아래층, 바깥쪽이 위층.
  const { Ri, Ro, A0, turns, open, P } = sp, g = 5, w = 3.9, R = (t) => 10.2 + (g * t) / T, c = (r, t) => [r * Math.cos(A0 + t), r * Math.sin(A0 + t)], N = 72 * turns, line = (r, a, b, n) => Array.from({ length: n + 1 }, (_, i) => { const t = a + ((b - a) * i) / n; return c(r(t), t); }), end = T * turns, path = (l) => 'M' + l.map(([x, z]) => `${f(x)} ${f(z)}`).join('L');
  const band = [...line(R, 0, end, N), ...line((t) => R(t) - w, end, 0, N)], hall = Array.from({ length: 72 }, (_, i) => c(R(0) - w, (i / 72) * T)), door = [c(R(0) - w - 0.1, 0), c(R(0) - w - 0.1, -open), c(R(0), -open), c(R(0), 0)], turn = (x, z) => { const a = Math.atan2(z, x) - A0; return ((a % T) + T) % T; };
  return { box: box([[-R(end) - 0.4, -R(end) - 0.4], [R(end) + 0.4, R(end) + 0.4]], 0.4), foot: '', floor: [poly(hall), poly(door), poly(band)], wall: path(line(R, 0, end, N)) + path(line((t) => R(t) - w, 0.2, end, N)) + path(line(() => R(0) - w, 0.2, T - open, 60)) + path([c(R(end) - w, end), c(R(end), end)]), slab: '', mark: kit.marks.map((l) => poly(l.map(([x, z]) => [x * 0.72, z * 0.72]))).join(''), spiral: true,
    at: (r, s) => { const t = r.t(s), [x, z] = c(R(t), t); return { x, z, nx: -Math.cos(A0 + t), nz: -Math.sin(A0 + t) }; },
    pos: (p) => { const r = Math.hypot(p.x, p.z); if (p.t == null) { const q = Math.min(1, r / Ri) * (R(0) - w) + Math.max(0, r - Ri) * 0.8; return { x: (p.x / (r || 1)) * q, z: (p.z / (r || 1)) * q }; } const [x, z] = c(R(p.t) - ((Ro - r) / (Ro - Ri)) * w, p.t); return { x, z }; },
    back: (x, z) => { const r = Math.hypot(x, z), k = Ri / (R(0) - w); if (r < R(0) - w) return { x: x * k, z: z * k }; const t0 = turn(x, z); for (let i = turns - 1; i >= 0; i--) { const t = t0 + i * T; if (r > R(t) - w && r < R(t) + 0.6) { const q = Ro - ((R(t) - r) / w) * (Ro - Ri), a = A0 + t; return { x: q * Math.cos(a), z: q * Math.sin(a), t }; } } return null; } };
}
const NS = 'http://www.w3.org/2000/svg';
export const el = (n, a = {}, ...kids) => { const e = document.createElementNS(NS, n); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); e.append(...kids); return e; };
// 도면 바탕: 벽은 먹으로 채우고 바닥은 비운다
export const sheet = (p) => el('g', { class: 'plan' }, el('path', { class: 'pl-foot', d: p.foot }), ...p.floor.map((d) => el('path', { class: 'pl-floor', d, 'fill-rule': 'evenodd' })), el('path', { class: 'pl-mark', d: p.mark }), el('path', { class: 'pl-foot', d: p.slab }), el('path', { class: 'pl-wall', d: p.wall }));
export const glyph = (g) => `<svg class="glyph" viewBox="${g.box.join(' ')}" aria-hidden="true"><path class="pl-foot" d="${g.foot}"/>${g.floor.map((d) => `<path class="pl-floor" fill-rule="evenodd" d="${d}"/>`).join('')}<path class="pl-mark" d="${g.mark}"/><path class="pl-foot" d="${g.slab}"/><path class="pl-wall" d="${g.wall}"/></svg>`;
