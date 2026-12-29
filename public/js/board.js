// 핀터레스트 보드 불러오기와 그림 주소
import { DEMO, BASE } from './env.js';
import { importApi } from './store.js';
import { parseBoardUrl, normalizePins } from './pinterest.js';
export { parseBoardUrl };
export const MESSAGES = {
  empty: '핀터레스트 보드 주소를 붙여 넣어 주세요.', not_pinterest: '핀터레스트 주소가 아니에요. 보드를 열고 주소창의 주소를 복사해 주세요.', is_pin: '핀 한 장의 주소예요. 그 핀이 들어 있는 보드를 열고 주소를 복사해 주세요.', is_profile: '프로필 주소예요. 걸고 싶은 보드를 열고 주소를 복사해 주세요.',
  not_found: '보드를 찾지 못했어요. 비밀 보드라면 공개로 바꾼 뒤 다시 해 주세요.', no_images: '이 보드에는 걸 수 있는 그림이 없어요. 영상 핀은 걸 수 없어요.', blocked: '핀터레스트가 지금 응답하지 않아요. 잠시 뒤에 다시 해 주세요.', offline: '인터넷 연결을 확인해 주세요.', slow_down: '짧은 시간에 너무 많이 불러왔어요. 1분 뒤에 다시 해 주세요.',
};
export async function importBoard(url) {
  const p = parseBoardUrl(url); if (p.error) throw Object.assign(new Error(p.error), { code: p.error });
  try { return await importApi(url); } catch (e) { if (e.code !== 'blocked' || !e.data?.user) throw e; const pins = await viaBrowser(e.data.user, e.data.slug); return normalizePins(pins, e.data.user, e.data.slug); }
}
// 서버가 막히면 브라우저에서 같은 공개 위젯 주소를 읽는다. 외부 스크립트는 격리된 틀 안에서만 돈다.
function viaBrowser(user, slug) {
  return new Promise((ok, no) => {
    const f = document.createElement('iframe'); f.hidden = true; f.setAttribute('sandbox', 'allow-scripts'); f.src = `/bridge#${encodeURIComponent(user)}/${encodeURIComponent(slug)}`; const end = (fn, v) => { clearTimeout(t); removeEventListener('message', on); f.remove(); fn(v); }, on = (e) => { if (e.source !== f.contentWindow) return; Array.isArray(e.data?.pins) ? end(ok, e.data) : end(no, Object.assign(new Error('blocked'), { code: e.data?.code || 'blocked' })); }, t = setTimeout(() => end(no, Object.assign(new Error('blocked'), { code: 'blocked' })), 12000); addEventListener('message', on); document.body.append(f);
  });
}
// 그림 주소. 핀 그림은 핀터레스트 서버에서 바로 읽어 보고, 막히면 우리 서버를 거친다.
const SIZE = { S: '236x', M: '474x', L: '736x' }; let direct = null;
export async function probe(works) { const w = works.find((x) => /^[0-9a-f]{2}\//.test(x.src)); if (DEMO || !w || direct !== null) return; direct = await new Promise((ok) => { const i = new Image(), t = setTimeout(() => ok(false), 3500); i.crossOrigin = 'anonymous'; i.onload = () => { clearTimeout(t); ok(true); }; i.onerror = () => { clearTimeout(t); ok(false); }; i.src = `https://i.pinimg.com/236x/${w.src}`; }); }
export function imgUrl(w, size = 'M') { if (!/^[0-9a-f]{2}\//.test(w.src)) return /^(blob:|data:)/.test(w.src) ? w.src : BASE + w.src; const s = SIZE[size], mine = `/img/${s}/${w.src}`; return direct ? [`https://i.pinimg.com/${s}/${w.src}`, mine] : [mine]; }
export const thumb = (w, size = 'S') => { const u = imgUrl(w, size); return Array.isArray(u) ? u[0] : u; };
// 내 사진 걸기(미리보기 전용): 브라우저 안에서 줄여서 쓴다
export async function fromFiles(files) {
  const out = []; for (const f of [...files].filter((x) => x.type.startsWith('image/')).slice(0, 50)) { try { const b = await createImageBitmap(f), k = Math.min(1, 1100 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); const g = c.getContext('2d'); g.drawImage(b, 0, 0, c.width, c.height); const one = document.createElement('canvas'); one.width = one.height = 1; const q = one.getContext('2d'); q.drawImage(c, 0, 0, 1, 1); const [r, gg, bb] = q.getImageData(0, 0, 1, 1).data; const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.88)); out.push({ id: 'f' + out.length + Date.now().toString(36), src: URL.createObjectURL(blob), w: c.width, h: c.height, title: f.name.replace(/\.[^.]+$/, '').slice(0, 60), note: '', color: '#' + [r, gg, bb].map((v) => v.toString(16).padStart(2, '0')).join('') }); } catch { /* 읽을 수 없는 파일은 건너뛴다 */ } } return out;
}
