// db/schema.sql을 DATABASE_URL에 적용한다. 멱등이라 배포 빌드마다 돌려도 된다
// 사용: pnpm db:migrate (pnpm build가 먼저 부른다). DATABASE_URL이 없으면 건너뛴다
import { readFileSync } from "node:fs";
import postgres from "postgres";

const url = process.env.DATABASE_URL;
const vercelEnv = process.env.VERCEL_ENV;
if (!url) {
  console.log("db:migrate: DATABASE_URL이 없어 건너뜀");
} else if (vercelEnv && vercelEnv !== "production") {
  // 미리보기 배포는 운영과 같은 DB를 쓴다. 병합 전 스키마가 운영 DB에 먼저 들어가지 않게 한다
  console.log(`db:migrate: Vercel ${vercelEnv} 빌드라 건너뜀 (운영 빌드에서만 적용)`);
} else {
  const sql = postgres(url, { max: 1, onnotice: () => {} });
  await sql.unsafe(readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8")).simple();
  await sql.end();
  console.log("db:migrate: db/schema.sql 적용 완료");
}
