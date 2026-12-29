# 첫 화면에 걸 전시실 장면: tools/stills.py [미술관...]
import json, os, subprocess, sys
from PIL import Image
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); os.makedirs('public/stills', exist_ok=True)
V = {'orsay': (1060, 662, {'p': [0.9, 2.1, 16.2], 't': [-0.2, 5.3, -8], 'fov': 64}), 'guggenheim': (640, 842, {'p': [3.4, 1.65, 6.4], 't': [-1.4, 7.2, -5], 'fov': 86}), 'mmca': (840, 560, 'shot'), 'louvre': (700, 875, {'p': [0.35, 1.75, 0], 't': [-0.1, 2.9, -12], 'fov': 78}), 'kanazawa': (840, 580, 'shot'), 'tate': (600, 882, {'p': [-0.9, 3.3, 22], 't': [0.3, 7.4, -8], 'fov': 78}), 'chichu': (560, 736, {'p': [0.55, 1.65, 23.4], 't': [-0.3, 2.5, 9], 'fov': 72}), 'orangerie': (1000, 476, 'shot'), 'dia': (860, 555, {'p': [-2.6, 1.75, 5.2], 't': [1.5, 2.75, -8], 'fov': 66}), 'moma': (800, 552, 'shot')}
kit = lambda m: json.loads(subprocess.check_output(['node', '-e', f"import('./public/js/museums/index.js').then(async m=>{{const k=await m.buildMuseum('{m}');console.log(JSON.stringify({{shot:k.shot,spawn:k.spawn}}))}})"]))
for m in sys.argv[1:] or V:
    w, h, v = V[m]
    if m == 'louvre': s = kit(m)['shot']; v = {**v, 'p': [s['p'][0] * .4, 1.8, s['p'][2] - 5.2], 't': [0, 3.3, s['t'][2]]}
    r = subprocess.run(['python3', 'tools/shot.py', m, '/tmp/still_', json.dumps([v]), str(w), str(h)], capture_output=True, text=True); f = next(p for p in ('/tmp/still_0.jpg', '/tmp/still_0.png') if os.path.exists(p)); Image.open(f).convert('RGB').save(f'public/stills/{m}.webp', quality=84, method=6)
    if m == 'orsay': subprocess.run(['python3', 'tools/shot.py', m, '/tmp/og_', '["shot"]', '1200', '630'], capture_output=True); Image.open('/tmp/og_0.jpg').convert('RGB').save('public/og.jpg', quality=84)
    print(m, os.path.getsize(f'public/stills/{m}.webp') // 1024, 'KB', [l for l in r.stdout.splitlines() if 'PAGE' in l][:2])
