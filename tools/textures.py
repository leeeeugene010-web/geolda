# 재질 자리표시. 잡티 없이 깨끗한 바탕만 만든다. 줄눈·거푸집 자국은 셰이더가 실제 치수로 그린다.
# 이미지 AI로 뽑은 그림이 오면 tools/import_texture.py가 같은 이름으로 바꿔 넣는다.
import numpy as np, cv2, json, os, sys
from PIL import Image
OUT = 'public/tex'; os.makedirs(OUT, exist_ok=True); rng = np.random.default_rng(7)
KEEP = set(json.load(open('tools/received.json'))) if os.path.exists('tools/received.json') else set(); AVG = {}
def noise(n, beta=1.6, seed=0, ax=1.0, ay=1.0, lo=0):
    r = np.random.default_rng(seed); f = np.fft.fft2(r.standard_normal((n, n))); fy, fx = np.meshgrid(np.fft.fftfreq(n) * n * ay, np.fft.fftfreq(n) * n * ax, indexing='ij'); k = np.hypot(fx, fy); k[0, 0] = 1; a = k ** (-beta / 2); a[k < lo] = 0; a[0, 0] = 0; x = np.real(np.fft.ifft2(f * a)); return (x - x.mean()) / x.std()
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); col = lambda h: np.array([int(h[i:i+2], 16) / 255 for i in (0, 2, 4)])
def save(name, img, size=None, q=84):
    if name in KEEP: return
    img = np.clip(img, 0, 1); img = cv2.resize(img.astype(np.float32), (size, size), interpolation=cv2.INTER_AREA) if size else img
    Image.fromarray((img * 255 + rng.random(img.shape)).clip(0, 255).astype(np.uint8)).save(f'{OUT}/{name}.webp', quality=q, method=6)
N = 1024; Y, X = np.mgrid[0:N, 0:N]; grain = noise(N, 2.0, 1, ax=.045) * .6 + noise(N, 1.2, 2, ax=.02, ay=1.6) * .5; fine = noise(N, .4, 3); soft = noise(N, 1.4, 4, lo=10)
def wood(tones, ids, along, across, edge, seed, hue=.02):
    r = np.random.default_rng(seed); m = ids.max() + 1; t = r.beta(3, 3, m); ox = r.integers(0, N, m); oy = r.integers(0, N, m); wm = r.normal(0, hue, m); g = grain[(across + oy[ids]) % N, (along + ox[ids]) % N]; k = np.clip(t[ids] + g * .13 + fine * .015, 0, 1)[..., None]; c = tones[0] * (1 - k) + tones[1] * k; c = c * (1 + np.stack([wm[ids], 0 * wm[ids], -wm[ids]], -1)); return c * (1 - .5 * np.exp(-(edge / 1.1) ** 2))[..., None]
R = 5; cell = N / (2 * R); i, j = (X / cell).astype(int), (Y / cell).astype(int); k = (i - j) % (2 * R); hor = k < R; bi = np.where(hor, i - k, i); bj = np.where(hor, j, j - (2 * R - 1 - k)); ids = ((bi % (2 * R)) * (2 * R) + (bj % (2 * R))) * 2 + hor; fx, fy = X - i * cell, Y - j * cell; al = np.where(hor, k * cell + fx, (2 * R - 1 - k) * cell + fy); ac = np.where(hor, fy, fx); L = R * cell; ed = np.minimum(np.minimum(al, L - al), np.minimum(ac, cell - ac))
save('parquet', wood([col('7d5532'), col('a07446')], ids, al.astype(int), ac.astype(int), ed, 11, .012))
def planks(name, tones, seed, rows, hue=.01):
    h = N / rows; r = np.random.default_rng(seed); row = (Y / h).astype(int); off = r.integers(0, N, rows)[row]; u = (X + off) % N; cut = r.integers(int(N * .35), int(N * .65), rows)[row]; seg = (u > cut).astype(int); ids = row * 2 + seg; al = np.where(seg == 1, u - cut, u); ln = np.where(seg == 1, N - cut, cut); ac = (Y - row * h); save(name, wood(tones, ids, al, ac.astype(int), np.minimum(np.minimum(al, ln - al), np.minimum(ac, h - ac)), seed, hue))
planks('oak', [col('c4b094'), col('d8c7ad')], 21, 14, .006); planks('maple', [col('bb9161'), col('d5b07e')], 22, 32, .012)
plain = lambda c, a=.006, b=.004: c * (1 + fine * a + soft * b)[..., None]
save('limestone', plain(col('d8ccb6'), .011, .007) * (1 - .05 * (noise(N, .6, 33) > 2.3))[..., None]); save('concrete', plain(col('a5a4a1'), .014, .006) * (1 - .06 * (noise(N, .3, 35) > 2.5))[..., None]); save('ando', plain(col('b4b3af'), .010, .006)); save('granite', plain(col('b9b7b2'), .03, .004) * (1 - .22 * (noise(N, .5, 36) > 1.7) + .08 * (noise(N, .5, 37) > 1.8))[..., None])
c = plain(col('d9d2c4'), .006, .003); [c.__setitem__(noise(N, .9, 80 + s) > t, col(h)) for s, t, h in ((1, 1.75, 'c4b8a2'), (2, 1.95, 'efe9dd'), (3, 2.15, 'a89f90'), (4, 2.3, 'd3bfa0'))]; save('terrazzo', cv2.GaussianBlur(c, (0, 0), .6))
def marble(name, base, vein, seed, a=.75, sharp=.055):
    w = noise(N, 2.6, seed) * 1.1 + noise(N, 2.0, seed + 1) * .35; v = np.exp(-(np.abs(np.sin((X / N + Y / N * .0) * 6.283 * 1 + w * 1.7)) / sharp) ** 1.1) * np.clip(noise(N, 2.2, seed + 2) * .5 + .45, 0, 1); v2 = np.exp(-(np.abs(noise(N, 2.3, seed + 3)) / .035) ** 1.1) * .5; t = np.clip((v + v2) * a, 0, 1)[..., None]; save(name, (base * (1 + noise(N, 2.2, seed + 4) * .045 + fine * .006)[..., None]) * (1 - t) + vein * t)
marble('marbleRed', col('7d3a2e'), col('d9bfb0'), 90); marble('marbleGreen', col('4c5650'), col('aeb8ac'), 95, .6)
save('damask', col('702528') * (1 + ((X % 4 < 2) * .03 - .015) + ((Y % 4 < 2) * .02 - .01) + fine * .006)[..., None])
def brick(name, a, b, mortar, seed, paint=None):
    rows, cols = 24, 8; h = N / rows; w = N / cols; ry = (Y / h).astype(int); xx = (X + (ry % 2) * w / 2) % N; cx = (xx / w).astype(int); ids = ry * cols + cx; r = np.random.default_rng(seed); t = np.clip(r.beta(2.4, 2.4, rows * cols)[ids] + soft * .05 + fine * .04, 0, 1)[..., None]; ac, al = Y - ry * h, xx - cx * w; e = np.minimum(np.minimum(al, w - al), np.minimum(ac, h - ac)); k = 1 / (1 + np.exp((e - 2.8) * 1.9))
    if paint is not None: save(name, paint * (1 + fine * .006 + r.normal(0, .006, rows * cols)[ids])[..., None] * (1 - .12 * k - .09 * np.exp(-((ac - (h - 3.2)) / 1.7) ** 2))[..., None]); return
    save(name, (a * (1 - t) + b * t) * (1 - k[..., None]) + mortar * k[..., None])
brick('brickRed', col('783828'), col('9c5540'), col('b3aa9d'), 61); brick('brickWhite', 0, 0, 0, 62, col('f0eee8'))
n = 50; r = np.random.default_rng(71); t = cv2.resize(r.normal(0, .02, (n, n)).astype(np.float32), (N, N), interpolation=cv2.INTER_NEAREST); q = N / n; e = np.minimum(np.minimum(X % q, q - X % q), np.minimum(Y % q, q - Y % q)); save('mosaic', col('f0eeea') * (1 + t + fine * .006)[..., None] * (1 - .17 * np.exp(-(e / 1.8) ** 2))[..., None])
for f in ('ash', 'brick', 'coffer', 'concreteFloor', 'herringbone', 'paleTile', 'pane', 'paneFine', 'plaster', 'rosette', 'stoneFloor'):
    if os.path.exists(f'{OUT}/{f}.webp'): os.remove(f'{OUT}/{f}.webp')
for f in sorted(os.listdir(OUT)):
    if f.endswith('.webp'): AVG[f[:-5]] = [round(float(v), 4) for v in lin(np.asarray(Image.open(f'{OUT}/{f}').convert('RGB')).astype(float) / 255).reshape(-1, 3).mean(0)]
open('public/js/texavg.js', 'w').write('// 재질 그림의 평균색(선형). tools/textures.py가 만든다.\nexport default ' + json.dumps(AVG) + ';\n'); print(' '.join(AVG))
