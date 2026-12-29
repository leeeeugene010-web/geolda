// 도면을 화면 비율에 맞게 눕히고 여백을 맞춘다. 눕히면 입구가 왼쪽, 안쪽이 오른쪽에 온다.
export function fit(plan, ratio, pad = 0) {
  const [x, z, w, h] = plan.box, rot = !plan.spiral && h > w * 1.12 && ratio > 0.95, P = rot ? (a, b) => [-b, a] : (a, b) => [a, b], inv = rot ? (u, v) => [v, -u] : (u, v) => [u, v]; let U = rot ? -(z + h) : x, V = rot ? x : z, W = rot ? h : w, H = rot ? w : h; U -= pad; V -= pad; W += 2 * pad; H += 2 * pad;
  if (W / H < ratio) { const n = H * ratio; U -= (n - W) / 2; W = n; } else { const n = W / ratio; V -= (n - H) / 2; H = n; } return { rot, view: [U, V, W, H], P, inv, tf: rot ? 'matrix(0 1 -1 0 0 0)' : null };
}
