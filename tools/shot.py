# 헤드리스 크롬으로 장면을 찍는다: shot.py <미술관> <출력접두사> '<json 카메라 목록>' [너비 높이]
import sys, json, threading, http.server, functools, os, time
from playwright.sync_api import sync_playwright
m, out, views = sys.argv[1], sys.argv[2], json.loads(sys.argv[3]) if len(sys.argv) > 3 else ['shot']; w, h = (int(sys.argv[4]), int(sys.argv[5])) if len(sys.argv) > 5 else (1280, 720); extra = sys.argv[6] if len(sys.argv) > 6 else ''
class H(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, p): p = p.split('?')[0]; return os.path.join(os.getcwd(), 'tools/dev.html') if p == '/dev' else os.path.join(os.getcwd(), 'public', p.lstrip('/'))
    def log_message(self, *a): pass
H.extensions_map.update({'.js': 'text/javascript', '.webp': 'image/webp'})
s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=s.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox']); g = b.new_page(viewport={'width': w, 'height': h})
    g.on('console', lambda x: print('console', x.type, x.text[:300]) if x.type in ('error', 'warning') else None); g.on('pageerror', lambda e: print('PAGEERROR', str(e)[:600])); t = time.time()
    g.goto(f'http://127.0.0.1:{s.server_port}/dev?m={m}{extra}'); g.wait_for_function('window.READY', timeout=120000)
    for i, v in enumerate(views):
        n = g.evaluate('async (v) => { const n = shot(v); return [n, V.canvas.toDataURL("image/jpeg", .9)] }', v)
        import base64; open(f'{out}{i}.jpg', 'wb').write(base64.b64decode(n[1].split(',')[1])); print(i, 'draws', n[0], f'{time.time()-t:.1f}s')
    b.close()
