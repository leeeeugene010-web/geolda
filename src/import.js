// 공개 보드 불러오기: 짧은 주소 풀기 → 공개 위젯 → RSS 순서로 시도한다
import { parseBoardUrl, normalizePins, parseRss } from '../public/js/pinterest.js';
const HOP = /^(pin\.it|api\.pinterest\.com|(?:[a-z]{2,3}\.|www\.)?pinterest\.(?:com|[a-z]{2,3}|co\.(?:uk|kr|jp|in|nz)|com\.(?:au|mx|br)))$/i, UA = { 'user-agent': 'geolda/1.0 (+board importer)', accept: 'application/json, text/xml;q=0.9' };
const fail = (code, status, extra) => Object.assign(new Error(code), { code, status, extra });
export async function importBoard(input, env = {}) {
  let p = parseBoardUrl(input); if (p.error) throw fail(p.error, 400);
  if (p.short) { let at = env.SHORT_BASE ? p.short.replace('https://pin.it', env.SHORT_BASE) : p.short, out = null; for (let i = 0; i < 5 && !out; i++) { const r = await fetch(at, { redirect: 'manual', headers: UA }).catch(() => null), loc = r?.headers.get('location'); if (!loc) break; const u = new URL(loc, at); if (u.protocol !== 'https:' || !HOP.test(u.hostname)) break; const q = parseBoardUrl(u.href); if (q.user || q.error === 'is_pin' || q.error === 'is_profile') out = q; at = u.href; } if (!out) throw fail('not_found', 404); if (out.error) throw fail(out.error, 400); p = out; }
  const { user, slug } = p, W = env.WIDGETS || 'https://widgets.pinterest.com', S = env.PINSITE || 'https://www.pinterest.com', path = `${encodeURIComponent(user)}/${encodeURIComponent(slug)}`; let miss = false;
  const w = await fetch(`${W}/v3/pidgets/boards/${path}/pins/`, { headers: UA, cf: { cacheTtl: 300 } }).catch(() => null); if (w?.ok) { const j = await w.json().catch(() => null); if (j?.data?.pins) return done(normalizePins(j.data, user, slug)); if (j?.status === 'failure' && /not found|private/i.test(j.message || '')) miss = true; } else if (w?.status === 404) miss = true;
  const r = miss ? null : await fetch(`${S}/${path}.rss`, { headers: UA, redirect: 'follow', cf: { cacheTtl: 300 } }).catch(() => null); if (r?.ok) { const x = parseRss(await r.text()); if (x.pins.length) return done(normalizePins(x, user, slug)); } // RSS는 멀쩡한 보드에도 '없음'이라 답할 때가 있어 근거로 쓰지 않는다
  throw miss ? fail('not_found', 404) : fail('blocked', 502, { user, slug });
}
const done = (d) => { if (!d.works.length) throw fail('no_images', 422); return d; };
