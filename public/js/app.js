// 첫 화면, 주소 이동, 전시 만들기
import { DEMO } from './env.js';
import { $, h, toast, dialog } from './ui.js';
import { MUSEUMS } from './museums/list.js';
import { say, lang, setLang, apply } from './i18n.js';
import PLANS from './plans.js';
import { glyph } from './plan.js';
import { ls, track, start } from './track.js';
import * as store from './store.js';
import { importBoard, fromFiles, MESSAGES } from './board.js';
import { josa } from './ko.js';

const FRAME = { louvre: 'gilt', orsay: 'gilt', guggenheim: 'thin', moma: 'thin', mmca: 'oak', dia: 'oak', kanazawa: 'white', orangerie: 'none', tate: 'none', chichu: 'none' };
const HANG = { orsay: [0, 46, 340, 1.6], guggenheim: [388, 32, 200, 0.76], mmca: [636, 62, 264, 1.5], louvre: [0, 356, 206, 0.8], kanazawa: [240, 400, 268, 1.45], tate: [542, 378, 174, 0.68], chichu: [750, 352, 150, 0.76], orangerie: [0, 726, 318, 2.1], dia: [352, 704, 270, 1.55], moma: [660, 726, 240, 1.45] }, HH = 930;
const byId = Object.fromEntries(MUSEUMS.map((m) => [m.id, m])); export const app = { pick: ls.get('pick') in byId ? ls.get('pick') : 'orsay', byId, go, room: null };

// ---- 첫 화면 ----
function wall() {
  const box = $('#hang'); box.replaceChildren(); for (const id of Object.keys(HANG)) {
    const m = byId[id], [x, y, w, ar] = HANG[id]; box.append(h('button', { type: 'button', class: `pic fr-${FRAME[id]}`, 'data-m': id, 'aria-pressed': 'false', style: `--x:${(x / 9).toFixed(2)}%;--y:${((y / HH) * 100).toFixed(2)}%;--w:${(w / 9).toFixed(2)}%;--ar:${ar}`, onclick: () => choose(id, true) },
      h('span', { class: 'wire', html: '<svg viewBox="0 0 100 27" preserveAspectRatio="none" width="100%" height="27" aria-hidden="true"><path d="M7 27 50 0 93 27"/></svg><span class="nail"></span>' }), h('span', { class: 'frame' }, h('img', { src: `stills/${id}.webp`, alt: say('{m} 전시실: {line}', { m: say(m.name), line: say(m.line) }), loading: 'lazy', decoding: 'async' })), h('span', { class: 'tag label' }, h('span', { html: glyph(PLANS[id]) }), h('span', {}, h('b', {}, say(m.name)), say(m.city)), h('i'))));
  } choose(app.pick);
}
function choose(id, user) { app.pick = id; ls.set('pick', id); for (const b of document.querySelectorAll('.pic')) { const on = b.dataset.m === id; b.setAttribute('aria-pressed', on); if (on && user) { b.classList.remove('sway'); void b.offsetWidth; b.classList.add('sway'); } } const nm = say(byId[id].name); for (const e of document.querySelectorAll('.pick')) e.replaceChildren(...(lang === 'en' ? ['Hanging at ', h('b', {}, nm), '. '] : ['걸 곳은 ', h('b', {}, nm), josa(nm, '이에요', '예요').slice(nm.length) + '. ']), h('span', { class: 'where' }, say('벽에 걸린 그림을 누르면 바뀌어요.'))); if (user) track('museum_pick', { museum: id }); }
async function make(data, how) { // 전시를 만들고 바로 들어간다
  const e = { title: (data.board?.name || say('이름 없는 전시')).slice(0, 60), curator: data.board?.by || '', intro: '', museum: app.pick, lang, board: data.board ? { name: data.board.name, url: data.board.url } : null, works: data.works, layouts: {} };
  const x = await store.create(e); track('exhibit_create', { museum: app.pick, works: data.works.length, how }); x.own = true; x.fresh = true; x.total = data.board?.total; await go('/g/' + x.id, x);
}
$('#f-board').addEventListener('submit', async (ev) => {
  ev.preventDefault(); const f = ev.currentTarget, b = $('.pri', f), n = $('#url-note'), i = $('#url'); if (f.classList.contains('busy')) return; const fail = (m) => { n.textContent = m; n.classList.add('bad'); i.setAttribute('aria-invalid', 'true'); i.focus(); }; n.classList.remove('bad'); i.removeAttribute('aria-invalid'); f.classList.add('busy'); $('.t', b).textContent = say('핀을 가져오는 중');
  try { const d = await importBoard(i.value); track('board_import', { ok: true, count: d.works.length, total: d.board.total, skipped: d.skipped }); $('.t', b).textContent = say('벽에 거는 중'); await make(d, 'board'); } catch (e) { track('board_import', { ok: false, code: e.code || 'unknown' }); fail(say(MESSAGES[e.code]) || say('보드를 불러오지 못했어요. 주소를 확인하고 다시 해 주세요.')); } finally { f.classList.remove('busy'); $('.t', b).textContent = say('벽에 걸기'); }
});
$('#files').addEventListener('change', async (ev) => { const b = $('#f-files .pri'); b.classList.add('busy'); try { const w = await fromFiles(ev.target.files); if (!w.length) return toast(say('걸 수 있는 사진이 없어요. JPG나 PNG 파일을 골라 주세요.')); await enterHere({ title: say('내가 고른 사진들'), works: w }); } finally { b.classList.remove('busy'); ev.target.value = ''; } });
async function enterHere(o) { await go('/preview', { id: 'here', title: o.title, curator: o.curator || '', intro: o.intro || '', museum: app.pick, board: null, works: o.works, sample: o.sample, lang, layouts: {}, version: 1, own: true, local: true, fresh: true }); }
const samples = async () => (await fetch('sample/board.json').then((r) => r.json())).map(({ en, ...w }) => (lang === 'en' && en ? { ...w, title: en[0], note: en[1] || '' } : w));
const sampleText = () => ({ title: say('겨울에 모은 장면들'), curator: say('걸다'), intro: say('눈이 오던 날부터 하나씩 저장한 그림을 벽에 걸었습니다. 천천히 걸으며 봐 주세요.') });
async function sample() { const works = await samples(); track('sample_open', { museum: app.pick }); await enterHere({ ...sampleText(), works, sample: true }); }

document.addEventListener('click', (ev) => {
  const b = ev.target.closest('#home [data-act]'); if (!b) return; const a = b.dataset.act; if (a === 'sample') sample(); if (a === 'files') $('#files').click(); if (a === 'feedback') feedbackDialog(); if (a === 'mine') mineDialog(); if (a === 'lang') setLang(b.dataset.lang);
});
function mineDialog() { dialog(say('내 전시'), (close) => h('ul', { class: 'rows' }, store.mine().map((e) => h('li', {}, h('img', { src: `stills/${e.museum}.webp`, alt: '' }), h('div', {}, h('b', {}, e.title), h('small', {}, say(byId[e.museum]?.name || ''))), h('button', { class: 'go', type: 'button', onclick: () => { close(); go('/g/' + e.id); } }, say('열기'))))), {}); }
export function feedbackDialog() { dialog(say('의견 보내기'), (close) => { const t = h('textarea', { id: 'fb', maxlength: '1500', required: true }), c = h('input', { id: 'fc', type: 'text', maxlength: '120', autocomplete: 'email' }); return h('form', { method: 'dialog', onsubmit: async (e) => { e.preventDefault(); if (!t.value.trim()) return t.focus(); try { await store.feedback(t.value, c.value); close(); toast(say('보냈어요. 읽고 고칠게요.')); } catch { toast(say('보내지 못했어요. 잠시 뒤에 다시 해 주세요.')); } } }, h('p', { class: 'p' }, say('불편한 점이나 있으면 좋겠는 점을 적어 주세요.')), h('div', { class: 'fld' }, h('label', { for: 'fb' }, say('의견')), t), h('div', { class: 'fld' }, h('label', { for: 'fc' }, say('답장받을 연락처 (선택)')), c), h('div', { class: 'btns' }, h('button', { class: 'pri', type: 'submit' }, say('보내기')))); }); }

// ---- 주소 이동 ----
async function show(ex, id) {
  $('#home').hidden = true; $('#room').hidden = false; if (!app.room) { const { Room } = await import('./room.js'); app.room = new Room(app); }
  try { app.room.loading(ex?.museum, ex?.title); const e = ex || (await store.open(id)); await app.room.enter(e); document.title = `${e.title} | ${say('걸다')}`; } catch (x) { console.error(x); app.room.leave(); const gone = x.code === 'gone' || x.status === 404; if (!gone) track('error', { message: 'enter: ' + (x.message || x), at: String(x.stack || '').slice(0, 600) }); home(true); dialog(gone ? say('전시를 찾지 못했어요') : say('전시실을 열지 못했어요'), (close) => [h('p', {}, gone ? say('지워졌거나 주소가 잘못됐어요. 링크를 보낸 사람에게 다시 물어봐 주세요.') : say('인터넷 연결을 확인하고 새로고침해 주세요.')), h('div', { class: 'btns' }, h('button', { class: 'pri', type: 'button', onclick: close }, say('첫 화면 보기')))]); }
}
function home(replace) { app.room?.leave(); $('#room').hidden = true; $('#home').hidden = false; document.title = say('걸다: 핀터레스트 보드를 미술관에'); $('#b-mine').hidden = !store.mine().length; if (replace && !DEMO) history.replaceState(null, '', '/'); }
export async function go(path, ex) { if (!DEMO && path !== '/preview') history.pushState(null, '', path); if (path === '/') { home(); scrollTo(0, 0); return; } await show(ex, path.split('/')[2]); }
function route() { if (DEMO) return home(); const m = /^\/g\/([\w-]+)/.exec(location.pathname); if (m) show(null, m[1]); else home(); }
addEventListener('popstate', route);
// 언어를 바꾸면 보던 화면을 그 자리에서 다시 쓴다
addEventListener('lang', async () => {
  wall(); const r = app.room, e = r?.ex; if (!e || $('#room').hidden) { document.title = say('걸다: 핀터레스트 보드를 미술관에'); return; }
  if (e.sample) { const now = Object.fromEntries((await samples()).map((w) => [w.id, w])); Object.assign(e, sampleText()); for (const w of e.works) if (now[w.id]) Object.assign(w, { title: now[w.id].title, note: now[w.id].note }); } r.relang(); document.title = `${e.title} | ${say('걸다')}`;
});

document.body.classList.toggle('demo', DEMO); start(); apply(); wall(); route(); window.app = app;
// 미리보기가 새 판으로 바뀌어도 보던 예시 전시를 이어서 보여 준다
if (DEMO) { const hot = window.claude?.hot, ex = () => app.room?.ex; hot?.snapshot?.(() => (ex() && !$('#room').hidden && ex().works.every((w) => w.src.startsWith('sample/')) ? { ex: { ...ex(), fresh: false } } : {})); hot?.ready?.((d) => { if (d?.ex) go('/preview', d.ex); }); }
