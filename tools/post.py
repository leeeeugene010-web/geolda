# 계산 결과를 정리해 웹용으로 저장: 빈칸 채우기 → 잡티 제거(OIDN) → 벽 밝기와 색온도 맞추기 → webp + 꼭짓점 조명
import sys, json, os, subprocess, numpy as np, cv2
from PIL import Image
src, dst = sys.argv[1], sys.argv[2]; m = json.load(open(src + '.meta.json')); W, H, nv = m['W'], m['H'], m['nv']
raw = np.fromfile(src + '.f32', np.float32).reshape(-1, 4); a = raw[:W * H].reshape(H, W, 4); v = raw[W * H:]; rgb = np.maximum(a[..., :3], 0).copy(); ok = a[..., 3] > 0
own = np.zeros((H, W), np.int32) # 칸마다 자기 칸 안의 값으로만 채운다
for i, r in enumerate(m['rects']):
    if not r: continue
    x, y, w, h = r; x0, y0, x1, y1 = max(0, x - 2), max(0, y - 2), min(W, x + w + 2), min(H, y + h + 2); s = ok[y0:y1, x0:x1]
    if s.any() and not s.all(): _, lab = cv2.distanceTransformWithLabels((~s).astype(np.uint8), cv2.DIST_L2, 3, labelType=cv2.DIST_LABEL_PIXEL); idx = np.zeros(lab.max() + 1, np.int64); ys, xs = np.nonzero(s); idx[lab[ys, xs]] = ys * (x1 - x0) + xs; q = idx[lab]; rgb[y0:y1, x0:x1] = rgb[y0:y1, x0:x1].reshape(-1, 3)[q]
    own[y0:y1, x0:x1] = 1
_, lab = cv2.distanceTransformWithLabels((own == 0).astype(np.uint8), cv2.DIST_L2, 3, labelType=cv2.DIST_LABEL_PIXEL); idx = np.zeros(lab.max() + 1, np.int64); ys, xs = np.nonzero(own); idx[lab[ys, xs]] = ys * W + xs; rgb = rgb.reshape(-1, 3)[idx[lab]]
def pfm(p, x): f = open(p, 'wb'); f.write(f'PF\n{x.shape[1]} {x.shape[0]}\n-1.0\n'.encode()); f.write(x[::-1].astype('<f4').tobytes()); f.close()
def rpfm(p): f = open(p, 'rb'); f.readline(); w, h = map(int, f.readline().split()); f.readline(); return np.frombuffer(f.read(), '<f4').reshape(h, w, 3)[::-1].copy()
here = os.path.dirname(os.path.abspath(__file__)); PAD = 28; rs = sorted([(i, r) for i, r in enumerate(m['rects']) if r], key=lambda t: -t[1][3]); BW = max(3072, max(r[2] for _, r in rs) + 2 * PAD); x = y = row = 0; pos = {}
for i, (rx, ry, w, h) in rs:
    if x + w + 2 * PAD > BW: x = 0; y += row; row = 0
    row = max(row, h + 2 * PAD) if row else h + 2 * PAD; pos[i] = (x, y); x += w + 2 * PAD
big = np.zeros((y + row, BW, 3), np.float32)
for i, (rx, ry, w, h) in rs: bx, by = pos[i]; big[by:by + h + 2 * PAD, bx:bx + w + 2 * PAD] = np.pad(rgb[ry:ry + h, rx:rx + w], ((PAD, PAD), (PAD, PAD), (0, 0)), 'symmetric')
pfm(src + '.pfm', big); subprocess.run([here + '/oidn/bin/oidnDenoise', '-f', 'RTLightmap', '--hdr', src + '.pfm', '-o', src + '.o.pfm', '-q', 'high'], check=True, stdout=subprocess.DEVNULL, env={**os.environ, 'LD_LIBRARY_PATH': here + '/oidn/lib'}); big = np.maximum(rpfm(src + '.o.pfm'), 0); rgb = np.zeros((H, W, 3), np.float32)
for i, (rx, ry, w, h) in rs: # 여백 2칸까지 가장자리 값을 늘려 둔다
    bx, by = pos[i]; c = big[by + PAD:by + PAD + h, bx + PAD:bx + PAD + w]; e = cv2.copyMakeBorder(c, 2, 2, 2, 2, cv2.BORDER_REPLICATE).reshape(h + 4, w + 4, 3); rgb[ry - 2:ry + h + 2, rx - 2:rx + w + 2] = e
# 꼭짓점: 이웃과 법선이 비슷하면 살짝 섞어 고르게
if nv:
    e = np.fromfile(src + '.edges', np.int32).reshape(-1, 2); n = np.fromfile(src + '.vn', np.float32).reshape(-1, 3); vc = np.maximum(v[:, :3], 0).copy(); good = (v[:, 3] > 0).astype(np.float32); w = np.clip((n[e[:, 0]] * n[e[:, 1]]).sum(1), 0, 1) ** 6
    for it in range(5):
        acc = vc * good[:, None] * 1.2; ww = good * 1.2
        for p, q in ((0, 1), (1, 0)): k = w * good[e[:, q]] * (.5 if it < 2 else .25) + (good[e[:, p]] == 0) * good[e[:, q]] * .3; np.add.at(acc, e[:, p], vc[e[:, q]] * k[:, None]); np.add.at(ww, e[:, p], k)
        s = ww > 0; vc[~s] = np.median(v[v[:, 3] > 0, :3], 0) * .6; vc[s] = acc[s] / ww[s, None]; good = np.maximum(good, s)
vals = [rgb[y:y+h, x:x+w][int(h*.2):max(int(h*.7), 1)].reshape(-1, 3) for x, y, w, h in m['hang']]; q = np.concatenate(vals); c = np.median(q, 0); c = (c / c.mean()) ** m['wb']; t = np.array(m.get('tone') or [1, 1, 1]) / c; lum = (q * t) @ [.2126, .7152, .0722]; k = m['level'] / np.median(lum)
rgb = rgb * t * k; top = float(np.clip(np.percentile(rgb[ok], 99.8), 1.0, m.get('top') or 4.0)); rng = np.random.default_rng(1); x = np.clip(rgb / top, 0, 1); x = np.where(x <= .0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - .055)
Image.fromarray(np.clip(x * 255 + rng.random(x.shape), 0, 255).astype(np.uint8)).save(dst + '.webp', quality=90, method=6)
vt = 1
if nv: z = vc * t * k; vt = float(np.clip(np.percentile(z, 99.8), 1.0, m.get('top') or 4.0)); (np.clip(np.sqrt(np.clip(z / vt, 0, 1)) * 255 + .5, 0, 255).astype(np.uint8)).tofile(dst + '.bin')
json.dump({'W': W, 'H': H, 'nv': nv, 'max': round(top, 4), 'vmax': round(vt, 4), 'r': [v for r in m['rects'] if r for v in r]}, open(dst + '.json', 'w'), separators=(',', ':'))
print('median', round(float(np.median(lum)), 3), 'gain', round(float(k), 3), 'max', round(top, 2), round(vt, 2), 'p5/p95', np.round(np.percentile(lum * k, [5, 95]), 2), os.path.getsize(dst + '.webp') // 1024, 'KB')
zs = {}
for z, (x, y, w, h) in m.get('zones', []): zs.setdefault(z, []).append((rgb[y:y+h, x:x+w][int(h*.15):max(int(h*.6), 1)].reshape(-1, 3)) @ [.2126, .7152, .0722])
print('  구역 밝기', {z: round(float(np.median(np.concatenate(v))), 2) for z, v in zs.items()})
