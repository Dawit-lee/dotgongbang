// 통합 테스트용: 테스트 파일마다 새 스키마를 만들어 데이터가 서로 섞이지 않게 한다
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import postgres from "postgres";

export const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

export async function testDb() {
  const url = TEST_DATABASE_URL!;
  const schema = `t_${randomUUID().replaceAll("-", "")}`;
  const admin = postgres(url, { max: 1, onnotice: () => {} });
  await admin.unsafe(`CREATE SCHEMA ${schema}`);
  const sql = postgres(url, { max: 10, onnotice: () => {}, connection: { search_path: schema } });
  await sql.unsafe(readFileSync(new URL("../../db/schema.sql", import.meta.url), "utf8")).simple();
  return {
    sql,
    async drop() {
      await sql.end();
      await admin.unsafe(`DROP SCHEMA ${schema} CASCADE`);
      await admin.end();
    },
  };
}
