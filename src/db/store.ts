import { randomBytes } from "node:crypto";
import type { Sql } from "./client.ts";

export type ShareKind = "sprite" | "game";
export type Share = { kind: ShareKind; data: unknown; createdAt: Date };

// 10글자 base64url = 60비트. 추측해서 남의 링크를 열기 어렵다
export const SHARE_ID = /^[A-Za-z0-9_-]{10}$/;
const newId = () => randomBytes(8).toString("base64url").slice(0, 10);

export async function saveShare(sql: Sql, kind: ShareKind, data: unknown): Promise<string> {
  const id = newId();
  await sql`INSERT INTO shares (id, kind, data) VALUES (${id}, ${kind}, ${sql.json(data as never)})`;
  return id;
}

export async function getShare(sql: Sql, id: string): Promise<Share | null> {
  const [row] = await sql<{ kind: ShareKind; data: unknown; created_at: Date }[]>`SELECT kind, data, created_at FROM shares WHERE id = ${id}`;
  return row ? { kind: row.kind, data: row.data, createdAt: row.created_at } : null;
}

/** 창(windowMs) 안의 요청이 limit개 미만이면 기록하고 true. 같은 키는 잠금으로 줄 세워 동시 요청도 한도를 넘지 않는다 */
export async function allow(sql: Sql, key: string, limit: number, windowMs: number, now = new Date()): Promise<boolean> {
  const since = new Date(now.getTime() - windowMs);
  return sql.begin(async (tx) => {
    await tx`SELECT pg_advisory_xact_lock(hashtext(${key}))`;
    const [{ n }] = await tx<{ n: number }[]>`SELECT count(*)::int AS n FROM rate_hits WHERE key = ${key} AND at > ${since}`;
    if (n >= limit) return false;
    await tx`INSERT INTO rate_hits (key, at) VALUES (${key}, ${now})`;
    // shortcut: 옛 기록은 같은 키에 요청이 올 때만 지운다. 키가 아주 많아지면 주기 정리 작업을 둔다
    await tx`DELETE FROM rate_hits WHERE key = ${key} AND at <= ${since}`;
    return true;
  });
}
