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
test('진짜 보드에서 본 글: 숫자로 적힌 글자를 풀고, 긴 설명을 버리지 않는다', () => {
  const one = (description, more = {}) => normalizePins({ pins: [{ id: '1', description, images: { '564x': { url: 'https://i.pinimg.com/564x/' + H, width: 5, height: 5 } }, ...more }] }, 'u', 's').works[0], is = (d, title, note, more) => { const w = one(d, more); assert.deepEqual([w.title, w.note], [title, note], d); };
  is('women&#8217;s fashion &#9986;&#65039; &#x1F4CC; &amp; more', 'women’s fashion ✂️ 📌 & more', ''); is(' ', '', ''); is('&#0;&#55357;&#9999999;끝', '끝', '');
  is('Aha moment 3214: Your afternoon hike in the woods could last the whole weekend.', 'Aha moment 3214: Your afternoon hike in the woods could…', '…last the whole weekend.');
  is('Say hello to the new following tab! The new following tab is a place focused entirely on people.', 'Say hello to the new following tab!', 'The new following tab is a place focused entirely on people.');
  is('볕이 잘 드는 거실을 모았습니다. 창가에 낮은 의자를 두고 벽에는 큰 그림 한 점만 걸어 보려고 해요. 색은 두 가지만 써요.', '볕이 잘 드는 거실을 모았습니다.', '창가에 낮은 의자를 두고 벽에는 큰 그림 한 점만 걸어 보려고 해요. 색은 두 가지만 써요.');
  is('설명은 따로 있어요', '제목', '설명은 따로 있어요', { title: '제목' }); const long = one('가'.repeat(57) + '😀' + '나'.repeat(900)); assert.equal(long.title, '가'.repeat(57) + '…'); assert.ok(long.note.startsWith('…😀나') && long.note.length <= 300 && long.note.endsWith('…'));
});
test('RSS도 읽는다', () => { const x = parseRss(`<rss><channel><title>겨울 &amp; 봄</title><item><title>핀 하나</title><link>https://www.pinterest.com/pin/77/</link><description>&lt;a href="/pin/77/"&gt;&lt;img src="https://i.pinimg.com/236x/${H}"&gt;&lt;/a&gt;설명</description></item></channel></rss>`), d = normalizePins(x, 'u', 's'); assert.equal(d.works[0].src, H); assert.equal(d.works[0].title, '핀 하나'); assert.equal(d.board.name, '겨울 & 봄'); });
