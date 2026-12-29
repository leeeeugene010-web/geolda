import test from 'node:test'; import assert from 'node:assert/strict';
import { parseBoardUrl, normalizePins, parseRss, imagePath } from '../public/js/pinterest.js';
test('보드 주소를 여러 모양에서 읽는다', () => {
  for (const [u, user, slug] of [['https://www.pinterest.com/minji/winter-mood/', 'minji', 'winter-mood'], ['https://kr.pinterest.com/minji/%EA%B2%A8%EC%9A%B8-%EC%9E%A5%EB%A9%B4/', 'minji', '겨울-장면'], ['kr.pinterest.com/minji/winter-mood', 'minji', 'winter-mood'], ['https://pinterest.co.kr/a_b/x/?invite_code=1', 'a_b', 'x'], ['이 보드 봐줘 https://www.pinterest.co.uk/me/board/section-1/ 어때', 'me', 'board'], ['https://in.pinterest.com/me/room_ideas', 'me', 'room_ideas']]) assert.deepEqual(parseBoardUrl(u), { user, slug }, u);
});
test('보드가 아닌 주소는 이유를 알려 준다', () => {
  for (const [u, e] of [['', 'empty'], ['  ', 'empty'], ['안녕', 'not_pinterest'], ['https://example.com/a/b', 'not_pinterest'], ['https://pinterest.com.evil.com/a/b', 'not_pinterest'], ['https://www.pinterest.com/pin/123/', 'is_pin'], ['https://www.pinterest.com/minji/', 'is_profile'], ['https://www.pinterest.com/minji/_saved/', 'is_profile'], ['https://www.pinterest.com/search/pins/?q=a', 'not_pinterest'], ['https://www.pinterest.com/', 'not_pinterest'], ['javascript:alert(1)', 'not_pinterest']]) assert.equal(parseBoardUrl(u).error, e, u);
  assert.equal(parseBoardUrl('https://pin.it/3xAbCdE').short, 'https://pin.it/3xAbCdE');
});
const H = 'aa/bb/cc/0123456789abcdef0123456789abcdef.jpg';
test('핀을 정리한다: 그림 주소, 글, 중복, 영상', () => {
  const d = normalizePins({ board: { name: 'A &amp; B', pin_count: 120 }, user: { full_name: '민지' }, pins: [{ id: '11', description: '<b>첫</b>\u200b 핀', images: { '237x': { url: 'http://i.pinimg.com/237x/' + H, width: 237, height: 355 }, '564x': { url: 'https://i.pinimg.com/564x/' + H, width: 564, height: 845 } }, dominant_color: '#aabbcc', link: 'javascript:alert(1)' }, { id: '12', images: { '564x': { url: 'https://i.pinimg.com/564x/' + H } } }, { id: '13', is_video: true, images: { '564x': { url: 'https://i.pinimg.com/564x/' + H.replace('aa', 'ab') } } }, { id: '14', images: { '564x': { url: 'https://evil.com/564x/' + H } } }] }, 'minji', 'a-b');
  assert.equal(d.works.length, 1); assert.equal(d.skipped, 3); assert.deepEqual(d.works[0], { id: 'p11', src: H, w: 564, h: 845, title: '첫 핀', note: '', color: '#aabbcc', link: 'https://www.pinterest.com/pin/11/' }); assert.equal(d.board.name, 'A & B'); assert.equal(d.board.total, 120); assert.equal(d.board.by, '민지');
  assert.equal(imagePath('https://i.pinimg.com/originals/../x'), null);
});
test('RSS도 읽는다', () => { const x = parseRss(`<rss><channel><title>겨울 &amp; 봄</title><item><title>핀 하나</title><link>https://www.pinterest.com/pin/77/</link><description>&lt;a href="/pin/77/"&gt;&lt;img src="https://i.pinimg.com/236x/${H}"&gt;&lt;/a&gt;설명</description></item></channel></rss>`), d = normalizePins(x, 'u', 's'); assert.equal(d.works[0].src, H); assert.equal(d.works[0].title, '핀 하나'); assert.equal(d.board.name, '겨울 & 봄'); });
