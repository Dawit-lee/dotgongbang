import { describe, expect, it } from "vitest";
import caveRunner from "../game/fixtures/cave-runner.json" with { type: "json" };
import type { Draft } from "./draft.ts";
import { FatalError, MAX_ATTEMPTS, runAgent, type AgentEvent } from "./loop.ts";

// 예시 스펙을 LLM이 내는 초안 모양으로 바꾼 것 (합격 초안)
const good: Draft = {
  ...caveRunner,
  sprites: Object.entries(caveRunner.sprites).map(([name, frames]) => ({ name, frames })),
};
const withHero = (rows: string[]): Draft => ({
  ...good,
  sprites: good.sprites.map((s) => (s.name === "hero" ? { ...s, frames: [rows] } : s)),
});
// 외곽선 K를 피부 그늘 s로 바꾼 주인공: 아트 검사 불합격
const noOutline = withHero(good.sprites[0].frames[0].map((r) => r.replace(/K/g, "s")));

/** 정해진 답을 차례로 내는 가짜 디자이너. 받은 메시지를 기록한다 */
function fake(...answers: (Draft | Error | unknown)[]) {
  const received: string[] = [];
  const designer = async (message: string) => {
    received.push(message);
    const a = answers[received.length - 1];
    if (a instanceof Error) throw a;
    return structuredClone(a);
  };
  return { designer, received };
}

async function run(designer: (m: string) => Promise<unknown>) {
  const events: AgentEvent[] = [];
  const result = await runAgent("박쥐를 피하는 동굴 러너", designer, (e) => events.push(e));
  return { result, events };
}

describe("runAgent", () => {
  it("첫 초안이 모든 검사를 통과하면 한 번에 끝난다", async () => {
    const f = fake(good);
    const { result, events } = await run(f.designer);
    expect(result.ok).toBe(true);
    expect(f.received).toEqual(["박쥐를 피하는 동굴 러너"]);
    expect(events.map((e) => (e.type === "check" ? `check:${e.stage}:${e.issues.length}` : e.type))).toEqual([
      "attempt",
      "check:spec:0",
      "check:art:0",
      "check:play:0",
      "done",
    ]);
  });

  it("아트 검사에 떨어지면 이유를 숫자로 돌려주고, 고친 초안으로 통과한다", async () => {
    const f = fake(noOutline, good);
    const { result, events } = await run(f.designer);
    expect(result.ok).toBe(true);
    expect(f.received).toHaveLength(2);
    expect(f.received[1]).toContain("[그림] hero 1번 프레임: 바깥 테두리 중 어두운 칸 0% (기준 60% 이상)");
    expect(events.filter((e) => e.type === "attempt")).toHaveLength(2);
    // 아트에서 떨어지면 플레이 검사는 하지 않는다
    expect(events.find((e) => e.type === "check" && e.stage === "play" && e.attempt === 1)).toBeUndefined();
  });

  it("스펙이 틀리면 경로가 붙은 오류를 돌려준다", async () => {
    const f = fake({ ...good, world: { gravity: 5000, speed: 120 } }, good);
    await run(f.designer);
    expect(f.received[1]).toContain("[스펙] world.gravity: 200~3000 사이 숫자 (받은 값 5000)");
  });

  it("플레이 검사에 떨어지면 무엇을 바꿀지 돌려준다", async () => {
    const f = fake({ ...good, player: { sprite: "hero", jumpVelocity: 120 } }, good);
    await run(f.designer);
    expect(f.received[1]).toContain("[플레이] 점프 높이 6px ≤ 가장 높은 장애물 13px");
  });

  it(`${MAX_ATTEMPTS}번 모두 떨어지면 실패로 끝낸다`, async () => {
    const f = fake(...Array(MAX_ATTEMPTS + 1).fill(noOutline));
    const { result, events } = await run(f.designer);
    expect(result.ok).toBe(false);
    expect(f.received).toHaveLength(MAX_ATTEMPTS);
    expect(events.at(-1)).toEqual({ type: "failed", attempts: MAX_ATTEMPTS });
  });

  it("디자이너 호출이 실패하면 그 시도를 오류로 기록하고 다시 묻는다", async () => {
    const f = fake(new Error("응답이 max_tokens에서 잘렸다"), good);
    const { result, events } = await run(f.designer);
    expect(result.ok).toBe(true);
    expect(events).toContainEqual({ type: "error", attempt: 1, message: "응답이 max_tokens에서 잘렸다" });
  });

  it("다시 물어도 소용없는 오류(틀린 키 등)는 재시도하지 않고 바로 끝낸다", async () => {
    const f = fake(new FatalError("API 키가 틀렸거나 권한이 없습니다"), good);
    const { result, events } = await run(f.designer);
    expect(result.ok).toBe(false);
    expect(f.received).toHaveLength(1);
    expect(events.slice(-2)).toEqual([
      { type: "error", attempt: 1, message: "API 키가 틀렸거나 권한이 없습니다" },
      { type: "failed", attempts: 1 },
    ]);
  });

  it("장애물이 16칸보다 크면 그림 크기로 불합격", async () => {
    const big = Array(17).fill("K".repeat(8));
    const f = fake({ ...good, sprites: [...good.sprites.filter((s) => s.name !== "rock"), { name: "rock", frames: [big] }] }, good);
    await run(f.designer);
    expect(f.received[1]).toContain("[그림] rock 1번 프레임: 크기 8×17 (장애물은 16×16 이하)");
  });
});
