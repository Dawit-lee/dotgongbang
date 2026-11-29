import { describe, expect, it } from "vitest";
import caveRunner from "./fixtures/cave-runner.json" with { type: "json" };
import { checkPlay } from "./play.ts";
import { validateSpec } from "./spec.ts";

function check(patch: (s: typeof caveRunner) => void = () => {}) {
  const s = structuredClone(caveRunner);
  patch(s);
  const r = validateSpec(s);
  if (!r.ok) throw new Error(r.errors.join("\n"));
  return checkPlay(r.game);
}
const rules = (r: ReturnType<typeof checkPlay>) => r.issues.map((i) => `${i.level}:${i.rule}`);

// 봇이 20판×30초를 두 번(봇·가만히) 돌린다. 커버리지 계측이 붙은 CI에서는 5초를 넘을 수 있다 (#11)
describe("checkPlay", { timeout: 30_000 }, () => {
  it("예시 스펙(동굴 러너)은 문제가 없고 봇이 모든 판을 버틴다", () => {
    const r = check();
    expect(r.issues).toEqual([]);
    expect(r.stats).toMatchObject({ jumpHeight: 54, tallest: 13, survival: 1 });
  });

  it("점프가 가장 높은 장애물보다 낮으면 불합격", () => {
    const r = check((s) => (s.player.jumpVelocity = 120));
    expect(r.issues[0]).toEqual({
      rule: "reach",
      level: "fail",
      message: "점프 높이 6px ≤ 가장 높은 장애물 13px. jumpVelocity를 올리거나 gravity를 낮춘다",
    });
  });

  it("공중에 있는 동안 장애물 폭을 못 지나가면 불합격", () => {
    const r = check((s) => {
      s.world.gravity = 3000;
      s.player.jumpVelocity = 300;
      s.world.speed = 30;
    });
    expect(rules(r)).toContain("fail:span");
  });

  it("장애물이 너무 촘촘하면 봇이 못 버텨 불합격", () => {
    const r = check((s) => {
      s.spawnGap = { min: 40, max: 50 };
      s.world.speed = 300;
    });
    expect(rules(r)).toEqual(["fail:survival"]);
    expect(r.stats.survival).toBe(0);
  });

  it("장애물이 드물면 너무 쉽다고 경고만 한다", () => {
    const r = check((s) => {
      s.spawnGap = { min: 500, max: 600 };
      s.world.speed = 60;
    });
    expect(rules(r)).toEqual(["warn:easy"]);
  });

  it("같은 스펙이면 결과가 늘 같다 (시드 고정)", () => {
    expect(check()).toEqual(check());
  });
});
