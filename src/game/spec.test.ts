import { describe, expect, it } from "vitest";
import caveRunner from "./fixtures/cave-runner.json" with { type: "json" };
import { validateSpec } from "./spec.ts";

const with_ = (patch: (s: typeof caveRunner) => void) => {
  const s = structuredClone(caveRunner);
  patch(s);
  return validateSpec(s);
};
const errors = (r: ReturnType<typeof validateSpec>) => (r.ok ? [] : r.errors);

describe("validateSpec 경계 (변이 테스트로 찾은 빈틈, #13)", () => {
  it.each([
    ["제목 1글자", (s: typeof caveRunner) => void (s.title = "가")],
    ["제목 40글자", (s: typeof caveRunner) => void (s.title = "가".repeat(40))],
    ["장애물 간격 최소 = 최대", (s: typeof caveRunner) => void (s.spawnGap = { min: 100, max: 100 })],
  ])("%s는 받는다", (_, patch) => {
    expect(errors(with_(patch))).toEqual([]);
  });

  it.each([
    ["제목 41글자", (s: Record<string, unknown>) => void (s.title = "가".repeat(41)), "title"],
    ["빈 제목", (s: Record<string, unknown>) => void (s.title = ""), "title"],
    ["무한대 점프", (s: Record<string, unknown>) => void ((s.player as Record<string, unknown>).jumpVelocity = Infinity), "player.jumpVelocity"],
    ["글자로 된 숫자", (s: Record<string, unknown>) => void ((s.world as Record<string, unknown>).gravity = "1000"), "world.gravity"],
    ["프레임 없는 그림", (s: Record<string, unknown>) => void ((s.sprites as Record<string, unknown>).hero = []), "sprites.hero"],
    ["글자 아닌 줄이 섞인 프레임", (s: Record<string, unknown>) => void ((s.sprites as Record<string, unknown>).hero = [["K", 1]]), "sprites.hero[0]"],
    ["sprites가 배열", (s: Record<string, unknown>) => void (s.sprites = []), "sprites"],
  ])("%s는 거절한다", (_, patch, path) => {
    const s = structuredClone(caveRunner) as unknown as Record<string, unknown>;
    patch(s);
    expect(errors(validateSpec(s)).join(" ")).toContain(path);
  });

  it("배열은 스펙이 아니다", () => {
    expect(validateSpec([]).ok).toBe(false);
  });
});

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
