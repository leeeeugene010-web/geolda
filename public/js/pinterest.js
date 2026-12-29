// 핀터레스트 주소 해석과 핀 정리. 서버와 브라우저가 같은 코드를 쓴다.
const HOST = /^(?:[a-z]{2,3}\.|www\.|br\.|m\.)?pinterest\.(?:com|[a-z]{2,3}|co\.(?:uk|kr|jp|in|nz)|com\.(?:au|mx|br|pe|uy|ec|bo|py|vn))$/i;
const RESERVED = new Set(['pin', 'search', 'ideas', 'today', 'explore', 'business', 'settings', 'login', 'signup', 'about', 'categories', 'topics', 'video', 'videos', 'news_hub', 'homefeed', 'following', 'discover', 'shopping', 'resource', '_', 'oauth', 'password', 'logout', 'convert-to-business', 'pin-builder', 'pin-creation-tool', 'board']);
const TABS = new Set(['_created', '_saved', '_shop', 'pins', 'boards', 'followers', 'following', '_community', 'more_ideas', '_tools', '_pins', '_shop']);
export function parseBoardUrl(input) {
  let s = String(input || '').trim(); if (!s) return { error: 'empty' }; const m = /https?:\/\/[^\s<>"']+/i.exec(s); if (m) s = m[0]; else if (/^[\w.-]+\.[a-z]{2,}\//i.test(s)) s = 'https://' + s; else return { error: 'not_pinterest' };
  let u; try { u = new URL(s); } catch { return { error: 'not_pinterest' }; } if (/^(www\.)?pin\.it$/i.test(u.hostname)) return { short: `https://pin.it/${u.pathname.replace(/^\/+/, '').split('/')[0]}` }; if (!HOST.test(u.hostname)) return { error: 'not_pinterest' };
  const dec = (x) => { try { return decodeURIComponent(x); } catch { return x; } }, seg = u.pathname.split('/').filter(Boolean).map(dec); if (!seg.length) return { error: 'not_pinterest' }; if (seg[0].toLowerCase() === 'pin') return { error: 'is_pin' }; if (RESERVED.has(seg[0].toLowerCase())) return { error: 'not_pinterest' };
  if (seg.length < 2 || TABS.has(seg[1].toLowerCase())) return { error: 'is_profile' }; const [user, slug] = seg; if (user.length > 60 || slug.length > 160 || /[\s/\\?#]/.test(user + slug)) return { error: 'not_pinterest' }; return { user, slug };
}
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }, unent = (t) => t.replace(/&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|(amp|lt|gt|quot|apos|nbsp));/gi, (_, d, x, n) => { if (n) return ENT[n.toLowerCase()]; const c = d ? +d : parseInt(x, 16); return c > 0x10ffff || (c >= 0xd800 && c < 0xe000) ? '' : String.fromCodePoint(c); });
const at = (s, n) => (/[\ud800-\udbff]/.test(s[n - 1]) ? n - 1 : n), cut = (s, n) => (s.length <= n ? s : s.slice(0, at(s, n - 1)).trimEnd() + '…'); // 이모지가 반으로 잘리지 않게 자른다
const clean = (t, n) => cut(unent(String(t ?? '').replace(/<[^>]*>/g, ' ')).replace(/[\u0000-\u001f\u200b\u200c\u200e\u200f\u202a-\u202e]+/g, ' ').replace(/\s+/g, ' ').trim(), n);
// 핀에는 보통 제목이 없고 설명만 있다. 긴 설명은 첫 문장(없으면 낱말 사이)에서 제목과 나머지로 나눈다
const split = (s) => { if (s.length <= 60) return [s, '']; const m = /^.{8,58}?(?:[!?。！？]|[^\s.]{3}\.|[가-힣]\.)(?=\s)/.exec(s); if (m) return [m[0], cut(s.slice(m[0].length).trim(), 300)]; const i = s.lastIndexOf(' ', 58), k = i > 20 ? i : at(s, 58); return [s.slice(0, k).trimEnd() + '…', cut('…' + s.slice(k).trim(), 300)]; };
const IMG = /^https:\/\/i\.pinimg\.com\/(?:originals|\d+x(?:\d+)?(?:_RS)?)\/([0-9a-f]{2}\/[0-9a-f]{2}\/[0-9a-f]{2}\/[0-9a-f]{32}\.(?:jpg|jpeg|png|webp|gif))$/i;
export const imagePath = (url) => IMG.exec(String(url || '').replace(/^http:/, 'https:'))?.[1] || null;
export const https = (u) => { try { const x = new URL(u); return x.protocol === 'https:' ? x.href.slice(0, 500) : null; } catch { return null; } };
export function normalizePins(data, user, slug) { // 공개 위젯 응답 → 우리 형식
  const seen = new Set(), works = []; let skipped = 0; for (const p of data.pins || []) {
    const im = p.images || {}, pick = im['564x'] || im['736x'] || im['474x'] || im['237x'] || im['236x'] || Object.values(im)[0], src = imagePath(pick?.url); if (!src || p.is_video || seen.has(src)) { skipped++; continue; } seen.add(src);
    const about = clean(p.description, 1000), own = clean(p.title || p.grid_title, 90), [title, note] = own ? [own, own === about ? '' : cut(about, 300)] : split(about); works.push({ id: 'p' + String(p.id || works.length).replace(/\W/g, '').slice(0, 30), src, w: +pick.width || 236, h: +pick.height || 354, title, note, color: /^#[0-9a-f]{6}$/i.test(p.dominant_color || '') ? p.dominant_color : '', link: /^\d+$/.test(p.id) ? `https://www.pinterest.com/pin/${p.id}/` : https(p.link) });
  }
  const b = data.board || data.pins?.[0]?.board || {}; return { board: { name: clean(b.name || slug.replace(/-/g, ' '), 80), url: `https://www.pinterest.com/${encodeURIComponent(user)}/${encodeURIComponent(slug)}/`, by: clean(data.user?.full_name || data.pins?.[0]?.pinner?.full_name || user, 60), total: +b.pin_count || works.length }, works: works.slice(0, 50), skipped };
}
export function parseRss(xml) { // 예비 경로: 보드 RSS
  const pins = [], tag = (s, t) => { const m = new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`, 'i').exec(s); return m ? m[1].replace(/^<!\[CDATA\[|\]\]>$/g, '') : ''; }, un = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  for (const it of xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || []) { const d = un(tag(it, 'description')), src = /<img[^>]+src="([^"]+)"/i.exec(d)?.[1], id = /\/pin\/(\d+)/.exec(tag(it, 'link') + tag(it, 'guid'))?.[1]; if (src) pins.push({ id, title: un(tag(it, 'title')), description: d, images: { '236x': { url: src, width: 0, height: 0 } } }); } return { pins, board: { name: clean(un(tag(xml.split(/<item[\s>]/i)[0], 'title')), 80) } };
}
