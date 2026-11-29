import { describe, expect, it } from "vitest";
import caveRunner from "./fixtures/cave-runner.json" with { type: "json" };
import { validateSpec } from "./spec.ts";

const with_ = (patch: (s: typeof caveRunner) => void) => {
  const s = structuredClone(caveRunner);
  patch(s);
  return validateSpec(s);
};
const errors = (r: ReturnType<typeof validateSpec>) => (r.ok ? [] : r.errors);

describe("validateSpec", () => {
  it.each(["toString", "constructor", "__proto__"])("그림 이름 참조에 객체 내장 이름(%s)은 통과하지 않는다 (#9)", (name) => {
    expect(errors(with_((s) => void (s.player.sprite = name))).join(" ")).toContain("player.sprite: sprites에 없는 이름");
    expect(errors(with_((s) => void (s.obstacles[0].sprite = name))).join(" ")).toContain("obstacles[0].sprite: sprites에 없는 이름");
  });

  it("예시 스펙(동굴 러너)은 통과하고 그림을 읽어 둔다", () => {
    const r = validateSpec(caveRunner);
    if (!r.ok) throw new Error(r.errors.join("\n"));
    expect(r.game.sprites.hero[0]).toMatchObject({ width: 16, height: 16 });
    expect(r.game.sprites.crystal[0]).toMatchObject({ width: 8, height: 13 });
  });

  it("객체가 아니면 오류", () => {
    expect(errors(validateSpec("러너"))).toEqual(["스펙이 객체가 아니다"]);
  });

  it("지원하지 않는 장르는 오류", () => {
    expect(errors(with_((s) => ((s as { genre: string }).genre = "shooter")))).toEqual([
      "genre: 'runner'만 지원한다 (받은 값 \"shooter\")",
    ]);
  });

  it("수치가 범위를 벗어나면 경로·범위·받은 값을 알려 준다", () => {
    expect(errors(with_((s) => (s.world.gravity = 5000)))).toEqual(["world.gravity: 200~3000 사이 숫자 (받은 값 5000)"]);
    expect(errors(with_((s) => ((s.player as { jumpVelocity: unknown }).jumpVelocity = "높게")))).toEqual([
      "player.jumpVelocity: 100~1500 사이 숫자 (받은 값 \"높게\")",
    ]);
  });

  it("없는 그림 이름을 쓰면 오류", () => {
    expect(errors(with_((s) => (s.obstacles[1].sprite = "bat")))).toEqual(["obstacles[1].sprite: sprites에 없는 이름 \"bat\""]);
  });

  it("장애물이 없거나 간격 최대가 최소보다 작으면 오류", () => {
    expect(errors(with_((s) => (s.obstacles = [])))).toEqual(["obstacles: 1개 이상 필요"]);
    expect(errors(with_((s) => (s.spawnGap.max = 100)))).toEqual(["spawnGap.max: min(120) 이상이어야 한다 (받은 값 100)"]);
  });

  it("격자 코드가 틀린 그림은 그림 경로를 붙여 알려 준다", () => {
    expect(errors(with_((s) => (s.sprites.rock[0][2] = ".KGG?GGGGDK.")))).toEqual(["sprites.rock[0]: 3번 줄 5칸: 팔레트에 없는 글자 '?'"]);
  });

  it("여러 오류를 한 번에 모두 돌려준다", () => {
    const r = with_((s) => {
      s.title = "";
      s.world.speed = 0;
    });
    expect(errors(r)).toEqual(["title: 1~40자 글자", "world.speed: 30~400 사이 숫자 (받은 값 0)"]);
  });
});
