// 이용 기록과 오류 기록. 이름·이메일·IP는 남기지 않고 무작위 방문자 번호만 쓴다.
import { DEMO } from './env.js';
const mem = {}; // 저장소가 막힌 환경에서도 돌아가게
export const ls = { get(k, d = null) { try { const v = localStorage.getItem('geolda:' + k); return v == null ? (k in mem ? mem[k] : d) : JSON.parse(v); } catch { return k in mem ? mem[k] : d; } }, set(k, v) { mem[k] = v; try { localStorage.setItem('geolda:' + k, JSON.stringify(v)); return true; } catch { return false; } }, del(k) { delete mem[k]; try { localStorage.removeItem('geolda:' + k); } catch { /* 저장소 없음 */ } } };
const rid = () => { const b = crypto.getRandomValues(new Uint8Array(12)); return [...b].map((v) => 'abcdefghjkmnpqrstuvwxyz23456789'[v % 31]).join(''); };
export const visitor = ls.get('visitor') || (() => { const v = rid(); ls.set('visitor', v); return v; })();
let q = [], timer = 0, errs = 0;
function flush() { clearTimeout(timer); timer = 0; if (!q.length || DEMO) return void (q = []); const body = JSON.stringify({ visitor, events: q.splice(0, 40) }); if (!navigator.sendBeacon?.('/api/events', new Blob([body], { type: 'application/json' }))) fetch('/api/events', { method: 'POST', headers: { 'content-type': 'application/json' }, body, keepalive: true }).catch(() => {}); }
export function track(event, props = {}) { q.push({ event, ts: Date.now(), props }); if (!timer) timer = setTimeout(flush, 2500); }
export function start() {
  if (!ls.get('seen')) { ls.set('seen', Date.now()); let from = ''; try { from = document.referrer ? new URL(document.referrer).hostname : ''; } catch { /* 주소 형식이 아니면 비워 둔다 */ } track('first_visit', { from, path: location.pathname.startsWith('/g/') ? 'invite' : 'home', utm: new URLSearchParams(location.search).get('utm_source') || '' }); }
  const err = (m, s) => { if (errs++ < 8) track('error', { message: String(m).slice(0, 300), at: String(s || '').slice(0, 600) }); };
  addEventListener('error', (e) => err(e.message, e.error?.stack || `${e.filename}:${e.lineno}`)); addEventListener('unhandledrejection', (e) => err(e.reason?.message || e.reason, e.reason?.stack)); addEventListener('pagehide', flush); document.addEventListener('visibilitychange', () => document.hidden && flush());
}
