// 전시 저장과 불러오기. 고친 내용은 먼저 브라우저에 남기고, 서버에 닿으면 지운다.
import { DEMO } from './env.js';
import { ls, track } from './track.js';
const api = async (method, path, body, key) => {
  let r; try { r = await fetch('/api' + path, { method, headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(key ? { authorization: 'Bearer ' + key } : {}) }, body: body ? JSON.stringify(body) : undefined }); } catch { throw Object.assign(new Error('offline'), { code: 'offline' }); }
  const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error || 'http ' + r.status), { code: j.error || 'http', status: r.status, data: j }); return j;
};
const slim = (e) => ({ title: e.title, curator: e.curator, intro: e.intro, museum: e.museum, lang: e.lang, board: e.board, works: e.works, layouts: e.layouts });
const index = () => ls.get('mine', []), remember = (e) => ls.set('mine', [{ id: e.id, title: e.title, museum: e.museum, at: Date.now() }, ...index().filter((m) => m.id !== e.id)].slice(0, 60));
export const keyOf = (id) => ls.get('key:' + id);
export const mine = () => index().filter((m) => DEMO || keyOf(m.id));
export async function create(e) {
  if (DEMO) { const id = 'here'; const x = { ...e, id, version: 1 }; ls.set('ex:' + id, slim(x)); remember(x); return x; }
  const r = await api('POST', '/exhibitions', slim(e)); ls.set('key:' + r.id, r.key); const x = { ...e, id: r.id, version: r.version }; remember(x); return x;
}
export async function open(id) { // 편집 열쇠가 주소에 붙어 오면 기억하고 주소에서 지운다
  if (DEMO) { const e = ls.get('ex:' + id); if (!e) throw Object.assign(new Error('gone'), { code: 'gone' }); return { ...e, id, version: 1, own: true }; }
  const m = /[#&]edit=([\w-]{16,})/.exec(location.hash); if (m) { ls.set('key:' + id, m[1]); history.replaceState(null, '', location.pathname); }
  const key = keyOf(id), e = await api('GET', '/exhibitions/' + encodeURIComponent(id), null, key), x = { ...e, own: !!e.own }; if (key && !e.own) ls.del('key:' + id); if (!x.own) return x; remember(x);
  const d = ls.get('draft:' + id); if (d) { if (d.base === x.version) { Object.assign(x, d.e); x.unsaved = true; } else x.clash = d.e; } return x;
}
// 자동 저장: 마지막 변경 뒤 잠깐 기다렸다가 보낸다
export class Saver {
  constructor(e, on) { this.e = e; this.on = on; this.t = 0; this.busy = false; this.wait = 1200; if (e.unsaved) this.change(); }
  change() { const e = this.e; if (DEMO) { this.on(ls.set('ex:' + e.id, slim(e)) ? 'saved' : 'memory'); remember(e); return; } ls.set('draft:' + e.id, { base: e.version, e: slim(e) }); remember(e); this.on('waiting'); clearTimeout(this.t); this.t = setTimeout(() => this.send(), 900); this.dirty = true; }
  async send(force) {
    if (this.busy) { this.again = true; return; } this.busy = true; this.dirty = false; this.on('saving'); const e = this.e;
    try { const r = await api('PUT', '/exhibitions/' + e.id, { ...slim(e), version: e.version, force: !!force }, keyOf(e.id)); e.version = r.version; if (!this.dirty) ls.del('draft:' + e.id); else ls.set('draft:' + e.id, { base: e.version, e: slim(e) }); this.wait = 1200; this.on('saved'); }
    catch (x) { this.dirty = true; if (x.code === 'conflict') { this.on('conflict', x.data); track('save_conflict'); } else if (x.status === 401 || x.status === 404 || x.status === 413 || x.status === 400) { this.on('refused', x); track('save_refused', { code: x.code }); } else { this.on('retry'); clearTimeout(this.t); this.t = setTimeout(() => this.send(), (this.wait = Math.min(60000, this.wait * 2))); } }
    finally { this.busy = false; if (this.again) { this.again = false; this.send(); } }
  }
  stop() { clearTimeout(this.t); if (this.dirty && !this.busy) this.send(); }
}
export const remove = async (id) => { if (!DEMO) await api('DELETE', '/exhibitions/' + id, null, keyOf(id)); ls.del('ex:' + id); ls.del('draft:' + id); ls.del('key:' + id); ls.set('mine', index().filter((m) => m.id !== id)); };
export const cover = async (id, blob) => { if (DEMO || !blob) return; try { await fetch('/api/exhibitions/' + id + '/cover', { method: 'PUT', headers: { authorization: 'Bearer ' + keyOf(id), 'content-type': 'image/jpeg' }, body: blob }); } catch { /* 표지는 없어도 된다 */ } };
export const report = (id, reason, detail) => api('POST', '/report', { id, reason, detail });
export const feedback = (text, contact) => api('POST', '/feedback', { text, contact });
export const importApi = (url) => api('POST', '/import', { url });
