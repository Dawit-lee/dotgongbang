import postgres from "postgres";

export type Sql = postgres.Sql;

let cached: Sql | undefined;

/** DATABASE_URL로 연결한다. 없으면 null (라우트가 503으로 알린다) */
export function db(): Sql | null {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  // prepare: false — Neon의 연결 풀(트랜잭션 모드)은 준비된 문장을 지원하지 않는다
  return (cached ??= postgres(url, { max: 3, idle_timeout: 20, prepare: false, onnotice: () => {} }));
}
