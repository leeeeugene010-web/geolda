// 들어온 전시 내용을 정해진 모양으로만 받는다
import { https } from '../public/js/pinterest.js';
export const MUSEUM_IDS = ['louvre', 'guggenheim', 'orsay', 'orangerie', 'moma', 'tate', 'dia', 'mmca', 'kanazawa', 'chichu'];
export const NAMES = { louvre: '루브르', guggenheim: '구겐하임', orsay: '오르세', orangerie: '오랑주리', moma: '모마', tate: '테이트 모던', dia: '디아 비컨', mmca: '국립현대미술관 서울', kanazawa: '가나자와 21세기 미술관', chichu: '지추 미술관' };
export const NAMES_EN = { louvre: 'Louvre', guggenheim: 'Guggenheim', orsay: 'Musée d’Orsay', orangerie: 'Orangerie', moma: 'MoMA', tate: 'Tate Modern', dia: 'Dia Beacon', mmca: 'MMCA Seoul', kanazawa: '21st Century Museum', chichu: 'Chichu' };
const FRAMES = new Set(['none', 'thin', 'oak', 'white', 'gilt']), SRC = /^[0-9a-f]{2}\/[0-9a-f]{2}\/[0-9a-f]{2}\/[0-9a-f]{32}\.(jpg|jpeg|png|webp|gif)$/i;
export const text = (v, n) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u200b\u200c\u200e\u200f\u202a-\u202e]/g, '').trim().slice(0, n).replace(/[\ud800-\udbff]$/, '');
const num = (v, a, b) => (Number.isFinite(v) && v >= a && v <= b ? Math.round(v * 1000) / 1000 : null), bad = (m) => Object.assign(new Error(m), { code: 'bad_request' });
export function cleanExhibition(b) {
  if (!b || typeof b !== 'object') throw bad('body'); if (!MUSEUM_IDS.includes(b.museum)) throw bad('museum'); if (!Array.isArray(b.works) || !b.works.length || b.works.length > 50) throw bad('works'); const ids = new Set();
  const works = b.works.map((w) => { const width = num(w?.w, 1, 20000), height = num(w?.h, 1, 20000); if (!/^[\w-]{1,40}$/.test(w?.id || '') || ids.has(w.id) || !SRC.test(w.src || '') || !width || !height) throw bad('work'); ids.add(w.id); return { id: w.id, src: w.src, w: Math.round(width), h: Math.round(height), title: text(w.title, 90), note: text(w.note, 300), color: /^#[0-9a-f]{6}$/i.test(w.color || '') ? w.color : '', link: w.link ? https(w.link) : null }; });
  const layouts = {}; for (const m of MUSEUM_IDS) { const L = b.layouts?.[m]; if (!L || typeof L !== 'object') continue; const o = (layouts[m] = {}); for (const id of ids) { const it = L[id]; if (!it) continue; const s = num(it.s, -5, 500), y = num(it.y, -5, 50), k = num(it.k, 0.1, 5); if (typeof it.r !== 'string' || it.r.length > 60 || s == null || y == null || k == null) throw bad('layout'); o[id] = { r: text(it.r, 60), s, y, k, ...(FRAMES.has(it.f) ? { f: it.f } : {}) }; } }
  const url = b.board?.url ? https(b.board.url) : null; const lang = b.lang === 'en' ? 'en' : 'ko'; return { lang, title: text(b.title, 60) || (lang === 'en' ? 'Untitled exhibition' : '이름 없는 전시'), curator: text(b.curator, 40), intro: text(b.intro, 300), museum: b.museum, board: url ? { name: text(b.board.name, 80), url } : null, works, layouts };
}
export function cleanEvents(b) {
  if (!/^[a-z0-9]{8,32}$/.test(b?.visitor || '') || !Array.isArray(b.events)) throw bad('events'); const now = Date.now();
  return b.events.slice(0, 40).filter((e) => /^[a-z_]{2,32}$/.test(e?.event || '')).map((e) => { let p = '{}'; try { p = JSON.stringify(e.props || {}); } catch { /* 빈 값으로 둔다 */ } return { event: e.event, ts: Number.isFinite(e.ts) && Math.abs(now - e.ts) < 864e5 ? Math.round(e.ts) : now, props: p.length > 1200 ? '{}' : p }; });
}
