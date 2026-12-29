CREATE TABLE exhibitions (
  id TEXT PRIMARY KEY,
  edit_hash TEXT NOT NULL,           -- 편집 열쇠의 SHA-256. 열쇠 자체는 저장하지 않는다
  title TEXT NOT NULL,
  curator TEXT NOT NULL DEFAULT '',
  intro TEXT NOT NULL DEFAULT '',
  museum TEXT NOT NULL,
  lang TEXT NOT NULL DEFAULT 'ko',   -- 만든 사람이 고른 언어(ko, en). 초대 링크 미리보기 글에 쓴다
  board TEXT NOT NULL DEFAULT 'null', -- {name, url}
  works TEXT NOT NULL,               -- 핀 번호, 그림 경로, 크기, 글, 원본 링크. 그림 파일은 저장하지 않는다
  layouts TEXT NOT NULL DEFAULT '{}', -- 미술관별 배치
  version INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER                 -- 지우면 30일 뒤에 완전히 없앤다
);
CREATE INDEX exhibitions_deleted ON exhibitions (deleted_at) WHERE deleted_at IS NOT NULL;
CREATE TABLE covers (id TEXT PRIMARY KEY, body BLOB NOT NULL, updated_at INTEGER NOT NULL);
CREATE TABLE events (n INTEGER PRIMARY KEY, visitor TEXT NOT NULL, event TEXT NOT NULL, ts INTEGER NOT NULL, props TEXT NOT NULL DEFAULT '{}');
CREATE INDEX events_ts ON events (ts);
CREATE TABLE reports (n INTEGER PRIMARY KEY, exhibition TEXT NOT NULL, reason TEXT NOT NULL, detail TEXT NOT NULL DEFAULT '', ts INTEGER NOT NULL, done INTEGER NOT NULL DEFAULT 0);
CREATE TABLE feedback (n INTEGER PRIMARY KEY, body TEXT NOT NULL, contact TEXT NOT NULL DEFAULT '', ts INTEGER NOT NULL, done INTEGER NOT NULL DEFAULT 0);
