import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { Sql } from "@/db/client.ts";
import { TEST_DATABASE_URL, testDb } from "@/db/testDb.ts";
import { POST } from "./route.ts";

let sql: Sql | null = null;
vi.mock("@/db/client.ts", () => ({ db: () => sql }));
// LLM을 부르지 않는다: 에이전트는 바로 끝났다고 알린다
vi.mock("@/agent/claude.ts", () => ({ claudeDesigner: () => ({}) }));
vi.mock("@/agent/loop.ts", async (orig) => ({
  ...(await orig<typeof import("@/agent/loop.ts")>()),
  runAgent: async (_p: string, _d: unknown, send: (e: unknown) => void) => send({ type: "failed", attempt: 1 }),
}));

const post = (ip: string) =>
  POST(new Request("http://localhost/api/generate", { method: "POST", headers: { "x-forwarded-for": ip }, body: JSON.stringify({ prompt: "박쥐를 피하는 동굴 러너" }) }));

describe.skipIf(!TEST_DATABASE_URL)("POST /api/generate 요청 제한 (실제 Postgres)", () => {
  let t: Awaited<ReturnType<typeof testDb>>;
  beforeAll(async () => {
    t = await testDb();
    sql = t.sql;
  });
  afterAll(() => t.drop());
  afterEach(() => vi.unstubAllEnvs());

  it("같은 IP는 10분에 5번까지, 6번째는 429. 다른 IP는 따로 센다", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test");
    const codes = [];
    for (let i = 0; i < 6; i++) {
      const res = await post("10.1.1.1");
      codes.push(res.status);
      await res.text(); // 스트림을 끝까지 읽는다
    }
    expect(codes).toEqual([200, 200, 200, 200, 200, 429]);
    expect((await post("10.1.1.2")).status).toBe(200);
  });

  it("저장소가 없으면 503 (키가 있어도 LLM을 부르지 않는다)", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test");
    const saved = sql;
    sql = null;
    const res = await post("10.1.1.3");
    sql = saved;
    expect(res.status).toBe(503);
  });
});
