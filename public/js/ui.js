// 화면 조각을 만드는 작은 도구
import { say } from './i18n.js';
export const $ = (s, r = document) => r.querySelector(s);
export function h(tag, p = {}, ...kids) { const e = document.createElement(tag); for (const k in p) { const v = p[k]; if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v; else if (k in e && typeof v !== 'string') e[k] = v; else e.setAttribute(k, v === true ? '' : v); } e.append(...kids.flat(9).filter((x) => x != null && x !== false)); return e; }
let tt = 0; export function toast(msg, ms = 2600) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), ms); }
const X = '<svg viewBox="0 0 18 18" width="18" aria-hidden="true"><path d="m4 4 10 10M14 4 4 14"/></svg>'; export const closeIcon = X;
export function dialog(title, body, o = {}) { // 창 하나를 열고, 닫히면 치운다
  const d = h('dialog', { class: o.wide ? 'wide' : '', 'aria-label': title }, h('h2', {}, title)), close = () => d.open && d.close(); d.append(...[body(close, d)].flat(9).filter(Boolean)); if (!o.force) d.append(h('button', { class: 'x', type: 'button', 'aria-label': say('닫기'), html: X, onclick: close })); else d.addEventListener('cancel', (e) => e.preventDefault());
  d.addEventListener('close', () => { d.remove(); o.onclose?.(); }); if (!o.force) d.addEventListener('pointerdown', (e) => { if (e.target !== d) return; const b = d.getBoundingClientRect(); if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) close(); }); $('#dialogs').append(d); d.showModal(); return { el: d, close };
}
export async function copy(text, input) { try { await navigator.clipboard.writeText(text); return true; } catch { if (!input) return false; input.focus(); input.select(); try { return document.execCommand('copy'); } catch { return false; } } }
