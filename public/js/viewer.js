// 3D 관람 화면: 그리기, 걷기, 작품 앞으로 가기, 자동 관람
import { say } from './i18n.js';
import * as T from 'three';
import { loadSpace, mirror } from './space.js';
import { Works, wrap } from './works.js';
import { FlatNav } from './nav.js';
import { Post } from './post.js';
import { tourOrder, itemSize } from './layout.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const KEYS = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', KeyD: 'r', ArrowLeft: 'tl', ArrowRight: 'tr', ShiftLeft: 'run', ShiftRight: 'run' };

export class Viewer {
  constructor(canvas, o = {}) {
    this.o = { imgUrl: (w) => w.src, onSelect() {}, onMove() {}, onTour() {}, ...o }; this.canvas = canvas;
    this.touch = matchMedia('(pointer: coarse)').matches; this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const r = (this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })); r.toneMapping = T.CustomToneMapping; r.outputColorSpace = T.SRGBColorSpace; r.info.autoReset = false;
    this.ratio = Math.min(devicePixelRatio || 1, this.touch ? 1.6 : 2); this.mirrorOn = o.mirror ?? !this.touch; this.post = (o.post ?? !this.touch) ? new Post(r) : null;
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(60, 1, 0.06, 160); this.cam.layers.enable(1); this.vcam = new T.PerspectiveCamera(); this.ray = new T.Raycaster();
    this.pos = { x: 0, z: 0 }; this.yaw = 0; this.pitch = 0; this.vy = 0; this.vp = 0; this.vel = { x: 0, z: 0 }; this.keys = new Set(); this.dirty = 3; this.enabled = true;
    this.bind(); this.loop = this.loop.bind(this); this.running = true; if (!o.manual) requestAnimationFrame(this.loop);
  }

  async open(id, works, layout, title, onProgress, kit) {
    this.close(); const token = (this.token = {}); const space = await loadSpace(id, { aniso: Math.min(8, this.r.capabilities.getMaxAnisotropy()), hq: !this.touch, onProgress, kit }); if (this.token !== token) { space.dispose(); return false; }
    this.space = space; this.kit = space.kit; this.t5 = -1; this.tick(); this.scene.add(space.group); this.scene.background = new T.Color(...(this.kit.bg || [0.01, 0.01, 0.01])); this.r.toneMappingExposure = this.kit.exposure || 1;
    this.nav = this.kit.nav || new FlatNav(this.kit); this.place(this.kit.spawn); this.resize(true); this.capture();
    this.works = new Works(space, { url: this.o.imgUrl, low: this.touch ? 'S' : 'M', high: 'L', onChange: () => this.touchFrame() }); this.scene.add(this.works.group); this.works.setWorks(works); this.setLayout(layout); await this.setTitle(title); this.touchFrame(); return true;
  }
  close() { this.stopTour(); this.auto = null; this.sel = null; if (this.works) { this.scene.remove(this.works.group); this.works.dispose(); this.works = null; } if (this.space) { this.scene.remove(this.space.group); this.space.dispose(); this.space = null; } if (this.sign) { this.scene.remove(this.sign); this.sign = null; } this.envRT?.dispose(); this.envRT = null; }
  setWorks(works) { this.works.setWorks(works); }
  setLayout(layout) { this.layout = layout; this.works.setLayout(layout); this.order = tourOrder(layout, this.kit.runs); if (this.sel && !layout[this.sel]) this.select(null); }
  place(p) { this.pos = { ...this.nav.locate(p), ...(p.t != null ? { t: p.t } : {}) }; this.yaw = p.yaw || 0; this.pitch = p.pitch || 0; this.touchFrame(); }

  capture() { // 금속과 유리에 비칠 주변 모습
    const rt = (this.envRT = new T.WebGLCubeRenderTarget(128, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter })), c = new T.CubeCamera(0.1, 80, rt), s = this.kit.probe || this.kit.spawn, x = this.space.ctx; c.position.set(s.x, (s.y ?? this.nav.y(this.pos)) + 2.2, s.z); this.scene.add(c); mirror.on.value = 0; x.envOn.value = 0; c.update(this.r, this.scene); this.scene.remove(c); x.env.value = rt.texture; x.envOn.value = 1;
  }

  async setTitle(info) {
    if (this.sign) { this.scene.remove(this.sign); this.sign.traverse((m) => { m.geometry?.dispose(); m.material?.map?.dispose(); m.material?.dispose(); }); this.sign = null; } const t = this.kit?.title; if (!t || !info) return;
    const fam = '"Hahmlet Variable", "Hahmlet", "Noto Serif KR", serif', sans = '"Pretendard Variable", Pretendard, sans-serif', text = [info.title, info.curator, info.intro].join(' '); try { await Promise.all([document.fonts.load(`600 90px ${fam}`, text), document.fonts.load(`500 30px ${sans}`, text)]); } catch { /* 글꼴이 없어도 기본 글꼴로 그린다 */ }
    const S = 420, W = Math.round(t.w * S), H = Math.round(t.h * S), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); if (t.stand) { g.fillStyle = t.bg; g.fillRect(0, 0, W, H); }
    g.fillStyle = t.ink; const m = t.stand ? W * 0.11 : 10, max = W - 2 * m, lh = W * (t.stand ? 0.07 : 0.045), f1 = `500 ${W * (t.stand ? 0.046 : 0.03)}px ${sans}`, f2 = `400 ${W * (t.stand ? 0.041 : 0.026)}px ${sans}`;
    // 이름, 만든 사람, 소개가 글자판 안에 다 들어올 때까지 제목을 줄인다
    g.font = f2; const intro = wrap(g, info.intro || '', max, 6), top = m + (t.stand ? W * 0.05 : 0), rest = lh * (0.6 + (info.curator ? 1.5 : 0) + 0.92 * intro.length); let fs = Math.min(168, W * 0.15) / 0.92, L;
    do { fs *= 0.92; g.font = `600 ${fs}px ${fam}`; L = wrap(g, info.title || say('이름 없는 전시'), max, 4); } while ((L[L.length - 1].endsWith('…') || L.length > (t.stand ? 4 : 2) + (fs > 60 ? 0 : 1) || top + fs * (1.3 * L.length + 0.4) + rest > H - (t.stand ? m * 0.6 : 0)) && fs > 40);
    let y = top + fs * 1.05; for (const s of L) { g.fillText(s, m, y); y += fs * 1.3; }
    y -= fs * 0.65; g.font = f1; y += lh * 0.6; if (info.curator) { g.fillText(info.curator, m, y); y += lh * 1.5; }
    g.globalAlpha = 0.82; g.font = f2; for (const s of intro) { g.fillText(s, m, y); y += lh * 0.92; } g.globalAlpha = 1;
    const x = new T.CanvasTexture(c); x.colorSpace = T.SRGBColorSpace; x.anisotropy = 8; const G = new T.Group(), e = clamp(t.lum ?? 0.95, 0.3, 1), P = new T.PlaneGeometry(t.w, t.h, t.curve ? 32 : 1, 1), A = P.attributes.position; if (t.curve) for (let i = 0; i < A.count; i++) { const a = A.getX(i) / t.curve; A.setX(i, t.curve * Math.sin(a)); A.setZ(i, t.curve * (1 - Math.cos(a))); } /* 둥근 벽에서는 글자판도 같이 휘어야 양 끝이 벽에 묻히지 않는다 */ const f = new T.Mesh(P, new T.MeshBasicMaterial({ map: x, transparent: !t.stand, toneMapped: false, color: new T.Color(e, e, e), polygonOffset: true, polygonOffsetFactor: -2 })); f.position.z = 0.032; G.add(f);
    if (t.stand) { const k = new T.Color(t.bg).multiplyScalar(0.55), b = new T.Mesh(new T.BoxGeometry(t.w, t.h, 0.06), new T.MeshBasicMaterial({ color: k })); G.add(b); const q = new T.Mesh(new T.BoxGeometry(t.w * 0.8, 0.02, 0.42), new T.MeshBasicMaterial({ color: k })); q.position.y = -t.h / 2 - 0.05; G.add(q); }
    G.position.set(t.x, (t.fy || 0) + (t.y ?? t.h / 2 + 0.06), t.z); G.rotation.y = t.ry; this.sign = G; this.scene.add(G); this.touchFrame();
  }

  // ---- 입력 ---------------------------------------------------------------
  bind() {
    const c = this.canvas; let d = null; const on = (t, e, f, o) => { t.addEventListener(e, f, o); (this.off ||= []).push(() => t.removeEventListener(e, f, o)); };
    on(c, 'pointerdown', (e) => { if (!this.enabled || (e.pointerType === 'mouse' && e.button)) return; c.focus({ preventScroll: true }); d = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: false }; c.setPointerCapture(e.pointerId); if (e.pointerType === 'mouse') c.style.cursor = 'grabbing'; });
    on(c, 'pointermove', (e) => { if (!d) { if (e.pointerType === 'mouse' && this.enabled) this.hover(e); return; } if (e.pointerId !== d.id) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY; if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 6) d.moved = true; if (d.moved) { const k = (this.cam.fov * Math.PI) / 180 / c.clientHeight * 1.15; this.cancelAuto(); this.yaw += dx * k; this.pitch = clamp(this.pitch + dy * k, -1.2, 1.2); this.vy = dx * k * 0.5; this.vp = dy * k * 0.5; this.touchFrame(); } });
    const up = (e) => { if (!d || e.pointerId !== d.id) return; const q = d; d = null; c.style.cursor = ''; if (!q.moved && performance.now() - q.t < 500 && e.type === 'pointerup') this.click(e); }; on(c, 'pointerup', up); on(c, 'pointercancel', up);
    on(window, 'keydown', (e) => { if (!this.enabled || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) || (document.activeElement?.closest?.('dialog,[data-keys=off]'))) return; const k = KEYS[e.code]; if (k === 'run') { this.keys.add(k); return; } if (k) { if (document.activeElement?.tagName === 'BUTTON' && e.code.startsWith('Arrow')) document.activeElement.blur(); this.keys.add(k); this.cancelAuto(); this.touchFrame(); e.preventDefault(); } });
    on(window, 'keyup', (e) => { const k = KEYS[e.code]; if (k) this.keys.delete(k); }); on(window, 'blur', () => this.keys.clear()); on(window, 'resize', () => this.resize());
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(c);
  }
  pick(e) { const b = this.canvas.getBoundingClientRect(); this.ray.setFromCamera(new T.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1), this.cam); const art = [...this.works.items.values()].filter((i) => i.m.visible).map((i) => i.m), solid = this.space.solid; return this.ray.intersectObjects([...art, ...solid], false)[0]; }
  hover(e) { if (!this.works || (this._h = (this._h || 0) + 1) % 3) return; const h = this.pick(e); this.canvas.style.cursor = h?.object.userData.id ? 'pointer' : ''; }
  click(e) { if (!this.works) return; const h = this.pick(e); if (!h) return; if (h.object.userData.id) { this.stopTour(); this.select(h.object.userData.id); this.goTo(h.object.userData.id); } else { this.stopTour(); this.select(null); if (e.pointerType !== 'mouse' && h.face && h.object.userData.kind === 'floor') this.walk(this.nav.locate(h.point)); } } // 바닥을 눌러 걷기는 자판이 없는 휴대폰에서만

  // ---- 이동 ---------------------------------------------------------------
  select(id) { if (this.sel === id) return; this.sel = id; this.o.onSelect(id); }
  cancelAuto() { if (this.auto) this.auto = null; if (this.tour) this.stopTour(); }
  view(id) { // 작품이 화면에 알맞게 들어오는 자리와 시선
    const L = this.layout[id], w = this.works.byId[id]; if (!L || !w) return null; const run = this.works.runs[L.r], z = itemSize(w, L, this.kit.hang), a = this.cam.aspect, h = Math.tan((this.cam.fov * Math.PI) / 360), free = this.o.inset?.() || { x: 1, y: 1 };
    const d = clamp(Math.max((z.H * 0.62) / (h * free.y), (z.W * 0.62) / (h * a * free.x), 1.15) + 0.1, 1.15, 9), p = this.nav.stand(run, L.s, d), f = run.at(L.s); return { p, look: { x: f.x, y: run.floorY(L.s) + L.y, z: f.z } };
  }
  goTo(id, jump) { const v = this.view(id); if (v) this.walk(v.p, v.look, jump); }
  walk(p, look, jump) {
    const path = this.nav.path(this.pos, p); if (!path.length) return;
    if (jump || this.reduced) { this.pos = { ...path[path.length - 1] }; if (look) this.face(look); this.touchFrame(); this.o.onMove(); return; }
    let len = 0, q = this.pos; for (const n of path) { len += Math.hypot(n.x - q.x, n.z - q.z); q = n; } this.auto = { path, look, v: 0, top: clamp(len / 2.4, 2.4, 9) }; this.touchFrame();
  }
  // 지도에서 누른 자리에 바로 선다. 벽을 보고 서지 않게, 그 자리에서 보이는 가장 가까운 작품 쪽을 본다.
  jump(p) {
    this.stopTour(); this.select(null); this.auto = null; this.vel = { x: 0, z: 0 }; this.vy = this.vp = 0; this.pos = this.nav.land(p); const e = this.eye(); let b = null, m = 16, w = null;
    for (const id of this.order || []) { const L = this.layout[id], r = this.works.runs[L.r], q = r.at(L.s), y = r.floorY(L.s) + L.y, dx = this.pos.x - q.x, dz = this.pos.z - q.z, d = Math.hypot(dx, dz), up = Math.abs(y - e); if (d >= m || up > 2.6 || dx * q.nx + dz * q.nz < d * 0.2 || this.nav.hidden?.(this.pos, { x: q.x + q.nx * 0.15, z: q.z + q.nz * 0.15 })) continue; m = d; w = id; b = { x: q.x, y, z: q.z }; }
    if (m < 2.4) { const v = this.view(w); if (v) this.pos = { ...v.p }; } // 작품에 바짝 붙어 서지 않게 물러선다
    if (b) { this.face(b); if (m > 4) this.pitch = 0; } else this.pitch = 0; if (!this.reduced) this.canvas.animate?.([{ opacity: 0.12 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' }); this.touchFrame(); this.o.onMove();
  }
  eye() { return this.nav.y(this.pos) + this.kit.eye; }
  face(l) { const dx = l.x - this.pos.x, dz = l.z - this.pos.z; this.yaw = Math.atan2(-dx, -dz); this.pitch = clamp(Math.atan2(l.y - this.eye(), Math.hypot(dx, dz)), -1.1, 1.1); }
  touchFrame() { this.dirty = Math.max(this.dirty, 2); }
  // 시곗바늘은 관람객의 지금 시각을 가리킨다
  tick(now = Date.now()) { const S = this.space?.spins; if (!S?.length || (!this.clock && Math.floor(now / 5000) === this.t5)) return; this.t5 = Math.floor(now / 5000); const d = new Date(now), [h, m] = this.clock || [d.getHours(), d.getMinutes() + d.getSeconds() / 60]; for (const s of S) { const a = -(s.name === 'hour' ? (h % 12) + m / 60 : m / 5) * (Math.PI / 6), c = Math.cos(a), n = Math.sin(a), [x, y] = s.at; s.mesh.matrix.set(c, -n, 0, x - c * x + n * y, n, c, 0, y - n * x - c * y, 0, 0, 1, 0, 0, 0, 0, 1); s.mesh.matrixWorldNeedsUpdate = true; } this.touchFrame(); }

  update(dt) {
    const A = this.auto; let mv = 0;
    if (A) {
      const n = A.path[0] || this.pos, dx = n.x - this.pos.x, dz = n.z - this.pos.z, d = Math.hypot(dx, dz); let left = d; for (let i = 1; i < A.path.length; i++) left += Math.hypot(A.path[i].x - A.path[i - 1].x, A.path[i].z - A.path[i - 1].z);
      A.v += (Math.min(A.top, left * 2.6 + 0.12) - A.v) * Math.min(1, dt * 5); const st = Math.min(d, A.v * dt); if (d > 1e-4) this.pos = this.nav.toward ? this.nav.toward(this.pos, n, st) : { x: this.pos.x + (dx / d) * st, z: this.pos.z + (dz / d) * st }; if (d - st < 0.02) A.path.shift(); mv = 1;
      let ty, tp = 0; if (A.look && (left < 3.2 || !A.path.length)) { const lx = A.look.x - this.pos.x, lz = A.look.z - this.pos.z; ty = Math.atan2(-lx, -lz); tp = Math.atan2(A.look.y - this.eye(), Math.hypot(lx, lz)); } else if (d > 0.3 && left > 0.8) ty = this.nav.heading ? this.nav.heading(this.pos, n) : Math.atan2(-dx, -dz);
      if (ty != null) { const k = 1 - Math.exp(-dt * (A.look && left < 3.2 ? 4.2 : 3)), e = angle(ty - this.yaw); this.yaw += e * k; this.pitch += (tp - this.pitch) * k; if (!A.path.length && Math.abs(e) < 0.004 && Math.abs(tp - this.pitch) < 0.004) this.auto = null; } else if (!A.path.length) this.auto = null;
    } else {
      const k = this.keys, run = k.has('run') ? 2.1 : 1; let f = (k.has('f') ? 1 : 0) - (k.has('b') ? 1 : 0), s = (k.has('r') ? 1 : 0) - (k.has('l') ? 1 : 0); const t = (k.has('tl') ? 1 : 0) - (k.has('tr') ? 1 : 0), l = Math.hypot(f, s); if (l > 1) { f /= l; s /= l; }
      this.turn = (this.turn || 0) + (t * 1.7 - (this.turn || 0)) * Math.min(1, dt * 9); if (Math.abs(this.turn) > 1e-3) { this.yaw += this.turn * dt; mv = 1; }
      const sp = 3.1 * run, c = Math.cos(this.yaw), n = Math.sin(this.yaw), gx = (-n * f + c * s) * sp, gz = (-c * f - n * s) * sp, a = Math.min(1, dt * 9); this.vel.x += (gx - this.vel.x) * a; this.vel.z += (gz - this.vel.z) * a;
      if (Math.hypot(this.vel.x, this.vel.z) > 0.01) { this.pos = this.nav.step(this.pos, this.vel.x * dt, this.vel.z * dt); mv = 1; if (this.sel) { const i = this.works.items.get(this.sel); if (i?.c && Math.hypot(i.c.x - this.pos.x, i.c.z - this.pos.z) > 6) this.select(null); } }
      if (Math.abs(this.vy) + Math.abs(this.vp) > 1e-5) { this.yaw += this.vy; this.pitch = clamp(this.pitch + this.vp, -1.2, 1.2); this.vy *= Math.exp(-dt * 9); this.vp *= Math.exp(-dt * 9); mv = 1; }
    }
    if (this.tour) this.tourStep(dt); if (mv) { this.touchFrame(); this.o.onMove(); }
  }
  // 자동 관람
  startTour(from) { if (!this.order?.length) return; const i = from ? this.order.indexOf(from) : this.sel ? this.order.indexOf(this.sel) : -1; this.tour = { i: Math.max(0, i), wait: 0 }; this.o.onTour(true); this.showTour(); }
  showTour() { const id = this.order[this.tour.i]; this.select(id); const t = this.tour; this.goTo(id); this.tour = t; t.wait = 5.2; }
  tourStep(dt) { if (this.auto) return; this.touchFrame(); this.tour.wait -= dt; if (this.tour.wait > 0) return; if (this.tour.i + 1 >= this.order.length) return this.stopTour(); this.tour.i++; this.showTour(); }
  stopTour() { if (this.tour) { this.tour = null; this.auto = null; this.o.onTour(false); } }
  hop(d) { if (!this.order?.length) return; const i = this.sel ? this.order.indexOf(this.sel) + d : d > 0 ? this.nearest() : this.nearest(); const id = this.order[(i + this.order.length) % this.order.length]; this.stopTour(); this.select(id); this.goTo(id); }
  nearest() { let b = 0, m = 1e9; this.order.forEach((id, i) => { const c = this.works.items.get(id)?.c; if (!c) return; const d = Math.hypot(c.x - this.pos.x, c.z - this.pos.z) + (this.nav.y ? Math.abs(c.y - this.eye()) * 3 : 0); if (d < m) { m = d; b = i; } }); return b; }

  // ---- 그리기 -------------------------------------------------------------
  resize(force) {
    const c = this.canvas, w = c.clientWidth, h = c.clientHeight; if (!w || !h) return; if (!force && this.w === w && this.h === h && this.pr === this.ratio) return; this.w = w; this.h = h; this.pr = this.ratio; this.r.setPixelRatio(this.ratio); this.r.setSize(w, h, false); this.post?.size(this.r.domElement.width, this.r.domElement.height);
    this.cam.aspect = w / h; this.cam.fov = this.fov || clamp(2 * Math.atan(Math.tan((74 * Math.PI) / 360) / Math.max(0.62, Math.min(1.45, w / h))) * (180 / Math.PI), 52, 80); this.cam.updateProjectionMatrix(); this.rt?.dispose(); this.rt = null; this.touchFrame();
  }
  renderMirror() {
    const { cam, vcam, r } = this, h = this.kit.mirrorY || 0, on = this.mirrorOn && this.space.floors.length && this.kit.mirror !== false && cam.position.y - h < 6; mirror.on.value = on ? 1 : 0; if (!on) return;
    if (!this.rt) { const s = r.getDrawingBufferSize(new T.Vector2()); this.rt = new T.WebGLRenderTarget(Math.max(2, (s.x * 0.5) | 0), Math.max(2, (s.y * 0.5) | 0), { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter }); mirror.px.value.set(1 / this.rt.width, 1 / this.rt.height); }
    const R = (this._R ||= new T.Matrix4()).extractRotation(cam.matrixWorld), dir = new T.Vector3(0, 0, -1).applyMatrix4(R), up = new T.Vector3(0, 1, 0).applyMatrix4(R); vcam.position.set(cam.position.x, 2 * h - cam.position.y, cam.position.z); vcam.up.set(up.x, -up.y, up.z); vcam.lookAt(cam.position.x + dir.x, 2 * h - cam.position.y - dir.y, cam.position.z + dir.z); vcam.updateMatrixWorld(); vcam.projectionMatrix.copy(cam.projectionMatrix); vcam.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
    mirror.mat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(vcam.projectionMatrix).multiply(vcam.matrixWorldInverse); mirror.tex.value = null;
    this.space.floors.forEach((f) => (f.visible = false)); r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, vcam); r.setRenderTarget(null); this.space.floors.forEach((f) => (f.visible = true)); mirror.tex.value = this.rt.texture;
  }
  render() {
    if (!this.space) return; const c = this.cam; c.rotation.order = 'YXZ'; if (this.free) { c.position.set(...this.free.p); c.lookAt(...this.free.t); } else { c.position.set(this.pos.x, this.eye(), this.pos.z); c.rotation.set(this.pitch, this.yaw, 0); } c.updateMatrixWorld();
    this.r.info.reset(); this.renderMirror(); if (this.post) this.post.render(this.scene, c); else { this.r.setRenderTarget(null); this.r.render(this.scene, c); }
  }
  loop(t) {
    if (!this.running) return; requestAnimationFrame(this.loop); const real = Math.min(0.3, (t - (this.t0 || t)) / 1000), dt = Math.min(0.05, real); this.t0 = t; if (!this.space || document.hidden) return; this.tick(); for (let r = real; r > 1e-4; r -= 0.04) this.update(Math.min(0.04, r)); /* 화면이 느려도 걷는 속도는 같다 */ if (this.dirty > 0) { this.dirty--; this.render(); this.tune(dt); } if ((this.k = (this.k || 0) + 1) % 20 === 0) this.works?.focus(this.cam.position);
  }
  tune(dt) { // 느린 기기에서는 해상도와 반사를 차례로 낮춘다
    this.slow = (this.slow || 0) * 0.94 + (dt > 0.030 ? 1 : 0); if (this.slow > 11) { this.slow = 0; if (this.ratio > 1.25) this.ratio = Math.max(1, this.ratio * 0.75); else if (this.post) { this.post.free(); this.post = null; } else if (this.mirrorOn) this.mirrorOn = false; else if (this.ratio > 0.75) this.ratio = 0.75; else return; this.resize(); }
  }
  async snapshot(w = 1200, h = 630, q = 0.82) {
    const old = [this.ratio, this.w, this.h, this.cam.aspect, this.cam.fov], r = this.r; r.setPixelRatio(1); r.setSize(w, h, false); this.post?.size(w, h); this.cam.aspect = w / h; this.cam.fov = 58; this.cam.updateProjectionMatrix(); this.rt?.dispose(); this.rt = null; this.render(); const b = await new Promise((ok) => this.canvas.toBlob(ok, 'image/jpeg', q)); this.cam.fov = old[4]; this.resize(true); this.render(); return b;
  }
  destroy() { this.running = false; this.off?.forEach((f) => f()); this.ro.disconnect(); this.close(); this.r.dispose(); }
}
