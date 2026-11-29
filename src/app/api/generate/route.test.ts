import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route.ts";

const post = (body: unknown) =>
  POST(new Request("http://localhost/api/generate", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) }));

describe("POST /api/generate 입력 검사", () => {
  it.each([
    ["JSON이 아닌 본문", "게임"],
    ["prompt 없음", {}],
    ["글자가 아닌 prompt", { prompt: 42 }],
    ["너무 짧음", { prompt: " a " }],
    ["너무 김", { prompt: "가".repeat(201) }],
  ])("%s → 400, LLM을 부르지 않는다", async (_, body) => {
    const res = await post(body);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "게임 설명은 2~200자로 적어 주세요" });
  });
});

describe("POST /api/generate 본문 크기", () => {
  it("10,000바이트를 넘는 본문은 읽기 전에 413 (#9)", async () => {
    const res = await POST(new Request("http://localhost/api/generate", { method: "POST", body: JSON.stringify({ prompt: "가".repeat(4000) }) }));
    expect(res.status).toBe(413);
  });
});

describe("POST /api/generate 키 확인", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("ANTHROPIC_API_KEY가 없으면 503과 넣는 곳을 알려 준다 (재시도하지 않는다)", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    const res = await post({ prompt: "박쥐를 피하는 동굴 러너" });
    expect(res.status).toBe(503);
    expect((await res.json()).error).toContain(".env.local");
  });
});
