# 걸다

핀터레스트 공개 보드 주소를 붙여 넣으면 핀이 3D 미술관 벽에 걸리는 웹 서비스입니다.
미술관 열 곳 중에 고르고, 평면도에서 배치를 바꾸고, 링크로 친구를 초대합니다. 화면은 한국어와 영어 중에 고를 수 있습니다.

전시실에서는 `W` `A` `S` `D`로 걷고, 마우스로 끌어서 둘러보고, 왼쪽 아래 지도를 누르면 그 자리로 바로 갑니다. 휴대폰에서는 바닥을 누르면 걸어가고 지도를 누르면 바로 갑니다.

## 인터넷에 올리기 (처음 한 번)

준비물은 [Node.js](https://nodejs.org) 22 이상과 무료 [Cloudflare](https://dash.cloudflare.com/sign-up) 계정입니다.
이 폴더에서 터미널을 열고 한 줄씩 실행하세요.

```
npm install
npx wrangler login
npm run setup
npm run deploy
```

마지막에 `https://geolda.<내 계정>.workers.dev` 같은 주소가 나옵니다. 그 주소가 서비스입니다.
고친 뒤 다시 올릴 때는 `npm run deploy`만 실행하면 됩니다.

## 내 컴퓨터에서 먼저 열어 보기

```
npm install
npm run dev
```

화면에 나온 `http://localhost:8787`을 엽니다.

## 올린 뒤 가장 먼저 할 일

1. 내 공개 보드 주소를 넣어 핀이 걸리는지 확인합니다.
   핀터레스트가 서버 접속을 막으면 방문자의 브라우저에서 한 번 더 시도합니다. 둘 다 안 되면 "핀터레스트가 지금 응답하지 않아요"가 나옵니다.
2. 의견, 신고, 오류를 바로 받으려면 슬랙이나 디스코드의 웹훅 주소를 등록합니다: `npx wrangler secret put ALERT_WEBHOOK`

## 운영

| 하고 싶은 일 | 방법 |
|---|---|
| 이번 주 숫자 보기 | `npm run weekly` |
| 의견 읽기 | `npx wrangler d1 execute geolda --remote --command "SELECT * FROM feedback ORDER BY n DESC LIMIT 20"` |
| 신고 보기 | `npx wrangler d1 execute geolda --remote --command "SELECT * FROM reports WHERE done = 0"` |
| 전시 내리기 | `npx wrangler d1 execute geolda --remote --command "UPDATE exhibitions SET deleted_at = unixepoch() * 1000 WHERE id = '전시번호'"` |
| 지운 전시 되살리기(30일 안) | 위 명령에서 `deleted_at = NULL` |

성공의 기준은 하나입니다. **초대받은 사람이 작품을 3점 이상 본 전시 수**(`활성화된전시`).

## 지켜야 할 것

- 핀터레스트는 허락 없는 자동 수집을 약관으로 막습니다. 지금은 누구나 쓰는 공개 보드 위젯 주소에서 최근 핀 50개까지만 읽고, 그림 파일은 저장하지 않습니다. 사람이 늘기 전에 [핀터레스트 개발자 지원](https://developers.pinterest.com)에 쓰임새를 알리고 답을 받아 두세요.
- 전시실은 각 미술관에서 영감을 받아 새로 만든 공간입니다. 미술관 로고나 공식 협력처럼 보이는 말은 쓰지 마세요.
- 이메일, 이름, IP는 저장하지 않습니다. 편집 열쇠는 되돌릴 수 없게 바꿔서 저장하므로, 잃어버린 편집 링크는 운영자도 찾아 줄 수 없습니다.

## 폴더

| 위치 | 내용 |
|---|---|
| `public/js/museums` | 미술관 열 곳의 건물 |
| `public/js` | 전시실, 배치 편집기, 첫 화면 |
| `public/js/en.js` | 영어 문구. 한국어 문구를 새로 쓰면 여기에 영어를 더합니다. 빠지면 `npm test`가 알려 줍니다 |
| `public/tex` | 벽, 바닥, 바깥 풍경 그림 |
| `public/museums` | 미리 계산해 둔 조명 |
| `src` | 서버 |
| `tools` | 조명 계산과 화면 찍기 도구 |
| `test` | 자동 검사 (`npm test`) |
| `docs/startup` | 문제, 수요 검증, 범위 |

건물 모양을 고치면 조명을 다시 계산해야 합니다: `tools/bake-all.sh 128 176 orsay` (리눅스나 맥, gcc 필요. 얼룩을 지우는 [Open Image Denoise](https://github.com/RenderKit/oidn/releases)를 `tools/oidn`에 풀어 둡니다).

글꼴: Pretendard, Hahmlet (SIL Open Font License 1.1). 3D: three.js (MIT). 라이선스 전문은 `public/fonts`와 `public/vendor`에 있습니다.
