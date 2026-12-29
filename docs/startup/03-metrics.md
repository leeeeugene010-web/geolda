# G3 계측

올리는 순간부터 쌓입니다. 나중에 붙이면 첫 사용자 기록을 되살릴 수 없습니다.

- **성공 기준 하나**: 초대받은 사람이 작품을 3점 이상 본 전시 수 (`guest_viewed`)
- 기록하는 일: `first_visit`(어디서 왔는지 포함), `board_import`(성공·실패 이유), `exhibit_create`, `museum_pick`, `museum_change`, `arrange_open`, `arrange_change`, `auto_hang`, `invite_open`, `invite_copy`, `invite_share`, `owner_enter`, `guest_enter`, `guest_viewed`, `guest_to_owner`, `tour_start`, `error`
- 저장 모양: 방문자 번호(무작위), 일, 시각, 덧붙인 내용. 이메일·이름·IP는 없습니다.
- 매주 월요일에 볼 것: `npm run weekly`
- 의견과 오류가 도착하는 곳: 데이터베이스, 그리고 `ALERT_WEBHOOK`에 등록한 슬랙이나 디스코드

판단 기준은 `01-validation.md`에 적어 둔 숫자를 씁니다.
