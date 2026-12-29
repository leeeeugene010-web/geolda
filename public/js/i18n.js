// 두 언어. 한국어 원문을 그대로 열쇠로 쓰고, 영어를 고르면 en.js에서 찾는다.
// 처음 언어는 js/lang.js가 정한다: 전에 고른 언어 → 브라우저 언어(한국어가 아니면 영어).
import EN from './en.js';
import { ls } from './track.js';
export let lang = globalThis.document?.documentElement.lang === 'en' ? 'en' : 'ko';
// say('작품 {n}점을 내렸어요.', { n: 3 }). 영어의 {s}는 n이 1이면 비고, 아니면 s가 된다.
export function say(ko, v) { const s = lang === 'en' ? (EN[ko] ?? ko) : ko; return v && s ? s.replace(/\{(\w+)\}/g, (_, k) => (k === 's' ? (v.n === 1 ? '' : 's') : v[k])) : s; }
const cap = (s) => s && s[0].toUpperCase() + s.slice(1);
// 벽 이름: '중앙 통로 서쪽 벽 2' ↔ 'Nave, west wall 2'
export function wallEn(r) {
  const [, base, no] = /^(.*?)(?: (\d+))?$/.exec(r.name), bay = /^(?:(서쪽|동쪽) )?(\d+)번째 칸$/.exec(base), out = /^(.+전시실) 바깥벽$/.exec(base), name = (bay ? `${bay[1] ? EN[bay[1]] + ' ' : ''}bay ${bay[2]}` : out ? `outside ${EN[out[1]]}` : EN[base] ?? base) + (no ? ' ' + no : ''); return r.name.startsWith(r.zone) ? cap(name) : `${EN[r.zone] ?? r.zone}, ${name}`;
}
export const wallName = (r) => (lang === 'en' ? wallEn(r) : r.label);
// 문서에 미리 적힌 글: data-t(내용), data-t-label(이름표), data-t-ph(입력칸 안내)
export function apply(root = document) {
  for (const [sel, get, set] of [['data-t', (e) => e.textContent.trim(), (e, s) => (e.textContent = s)], ['data-t-label', (e) => e.getAttribute('aria-label'), (e, s) => e.setAttribute('aria-label', s)], ['data-t-ph', (e) => e.getAttribute('placeholder'), (e, s) => e.setAttribute('placeholder', s)]]) for (const e of root.querySelectorAll(`[${sel}]`)) { const k = e.getAttribute(sel) || get(e); e.setAttribute(sel, k); set(e, say(k)); }
  for (const b of root.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed', String(b.dataset.lang === lang)); document.documentElement.classList.remove('wait');
}
export function setLang(l) { if (l === lang) return; lang = l; ls.set('lang', l); document.documentElement.lang = l; apply(); dispatchEvent(new CustomEvent('lang')); }
