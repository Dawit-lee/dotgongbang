-- 여러 번 돌려도 같은 결과(멱등). pnpm db:migrate가 이 파일을 그대로 실행한다

-- 공유 링크로 여는 저장물. kind = 'sprite'(교정한 그림) | 'game'(에이전트가 만든 게임)
CREATE TABLE IF NOT EXISTS shares (
  id         text PRIMARY KEY,
  kind       text NOT NULL CHECK (kind IN ('sprite', 'game')),
  data       jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 요청 제한. 서버 인스턴스끼리 공유해야 해서 DB에 둔다
CREATE TABLE IF NOT EXISTS rate_hits (
  key text NOT NULL,
  at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS rate_hits_key_at ON rate_hits (key, at);
