import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { Sql } from "@/db/client.ts";
import { TEST_DATABASE_URL, testDb } from "@/db/testDb.ts";
import { DEFAULT_PALETTE } from "@/pixel/palette.ts";
import { FatalError } from "@/agent/loop.ts";
import { POST } from "./route.ts";

let sql: Sql | null = null;
vi.mock("@/db/client.ts", () => ({ db: () => sql }));
// LLM을 부르지 않는다: 고정 처방을 돌려주고, 받은 입력을 기록한다
const prescription = { summary: "흐림과 외톨이 픽셀이 문제", prompt: "16x16 pixel art sprite", avoid: "blur, gradient", fixes: [{ where: "6칸 11줄", problem: "외톨이", how: "지운다" }] };
const calls: unknown[] = [];
let fail: Error | null = null;
let bad = false;
vi.mock("@/agent/claude.ts", () => ({
  claudePrescriber: () => async (input: unknown) => {
    calls.push(input);
    if (fail) throw fail;
    return bad ? { summary: "모양이 틀림" } : prescription;
  },
}));

const body = {
  name: "주인공",
  palette: DEFAULT_PALETTE,
  rows: ["KK.", ".KK"],
  before: { width: 215, height: 215, colors: 16332, semiTransparent: 4626, offPalette: 19547, cell: 12.4 },
  issues: [],
};
let ipSeq = 0;
const post = (b: unknown, ip = `10.3.0.${++ipSeq}`) =>
  POST(new Request("http://localhost/api/prescribe", { method: "POST", headers: { "x-real-ip": ip }, body: typeof b === "string" ? b : JSON.stringify(b) }));

describe("POST /api/prescribe: 입력", () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each([
    ["JSON이 아닌 본문", "그림"],
    ["그림 검증 실패", { ...body, rows: ["KZ"] }],
  ])("%s → 400, Claude를 부르지 않는다", async (_, b) => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test");
    const n = calls.length;
    const res = await post(b);
    expect(res.status).toBe(400);
    expect(calls.length).toBe(n);
  });

  it("600,000바이트를 넘으면 413", async () => {
    const res = await post({ ...body, image: "iVBORw0KGgo" + "A".repeat(600_001) });
    expect(res.status).toBe(413);
  });

  it("ANTHROPIC_API_KEY가 없으면 503", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    expect((await post(body)).status).toBe(503);
  });
});

describe.skipIf(!TEST_DATABASE_URL)("POST /api/prescribe: 처방 (실제 Postgres로 요청 제한)", () => {
  let t: Awaited<ReturnType<typeof testDb>>;
  beforeAll(async () => {
    t = await testDb();
    sql = t.sql;
  });
  afterAll(() => t.drop());
  afterEach(() => {
    vi.unstubAllEnvs();
    fail = null;
  });

  it("검증한 입력을 Claude에게 넘기고 처방을 그대로 돌려준다", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test");
    const res = await post(body);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(prescription);
    expect(calls.at(-1)).toMatchObject({ name: "주인공", rows: ["KK.", ".KK"] });
  });

  it("같은 IP는 10분에 10번까지, 11번째는 429", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test");
    const codes = [];
    for (let i = 0; i < 11; i++) codes.push((await post(body, "10.4.4.4")).status);
    expect(codes.slice(0, 10).every((c) => c === 200)).toBe(true);
    expect(codes[10]).toBe(429);
  });

  it.each([
    ["키·권한 문제(다시 해도 같음)", new FatalError("API 키가 틀렸거나 이 모델을 쓸 권한이 없습니다"), "API 키가 틀렸거나"],
    ["일시 오류", new Error("overloaded"), "잠시 뒤에 다시"],
  ])("Claude가 실패하면(%s) 502와 이유", async (_, err, text) => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test");
    fail = err;
    const res = await post(body);
    expect(res.status).toBe(502);
    expect((await res.json()).error).toContain(text);
  });

  it("Claude 응답 모양이 틀리면 502 (화면이 깨지지 않게, PR #21 리뷰)", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test");
    bad = true;
    const res = await post(body);
    bad = false;
    expect(res.status).toBe(502);
  });

  it("저장소가 없으면 503 (Claude를 부르지 않는다)", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "test");
    const saved = sql;
    sql = null;
    const n = calls.length;
    const res = await post(body);
    sql = saved;
    expect(res.status).toBe(503);
    expect(calls.length).toBe(n);
  });
});
