import { describe, expect, it } from "vitest";
import { createState, DT, hitbox, PLAYER_X, score, SCREEN, step, type State } from "./engine.ts";
import caveRunner from "./fixtures/cave-runner.json" with { type: "json" };
import { validateSpec, type Game } from "./spec.ts";

const game = (() => {
  const r = validateSpec(caveRunner);
  if (!r.ok) throw new Error(r.errors.join("\n"));
  return r.game;
})();
const heroBox = hitbox(game.sprites.hero[0]);
const feet = (s: State) => s.player.y + heroBox.y + heroBox.h;

/** input(state)로 n틱 진행하고 지나온 상태를 모두 돌려준다 */
function run(g: Game, seed: number, ticks: number, input: (s: State) => boolean = () => false) {
  const states = [createState(g, seed)];
  for (let i = 0; i < ticks; i++) states.push(step(g, states.at(-1)!, { jump: input(states.at(-1)!) }));
  return states;
}

// 가장 가까운 앞 장애물이 일정 거리 안에 오면 뛰는 봇
const jumpBot = (s: State) => s.obstacles.some((o) => o.x > PLAYER_X && o.x - PLAYER_X < 40);

describe("러너 엔진", () => {
  it("결정적이다: 같은 시드·같은 입력이면 상태가 똑같다", () => {
    expect(run(game, 7, 900, jumpBot).at(-1)).toEqual(run(game, 7, 900, jumpBot).at(-1));
  });

  it("시드가 다르면 장애물 배치가 달라진다", () => {
    const xs = (seed: number) => run(game, seed, 600).at(-1)!.obstacles.map((o) => `${o.sprite}@${Math.round(o.x)}`);
    expect(xs(1)).not.toEqual(xs(2));
  });

  it("시작하면 발이 바닥에 붙어 있다", () => {
    expect(feet(createState(game, 1))).toBe(SCREEN.ground);
  });

  it("점프하면 v²/2g 높이까지 올랐다가 바닥으로 돌아온다", () => {
    const states = run(game, 1, 60, (s) => s.tick === 0);
    const peak = SCREEN.ground - Math.min(...states.map(feet));
    const { jumpVelocity: v } = game.spec.player, { gravity: g } = game.spec.world;
    expect(peak).toBeCloseTo((v * v) / (2 * g), 0); // 등가속도 공식이라 ±0.5px 안
    expect(feet(states.at(-1)!)).toBe(SCREEN.ground);
  });

  it("공중에서는 다시 뛰지 못한다", () => {
    const once = run(game, 1, 20, (s) => s.tick === 0).at(-1)!;
    const spam = run(game, 1, 20, () => true).at(-1)!;
    expect(spam.player).toEqual(once.player);
  });

  it("아무것도 안 하면 장애물에 부딪혀 게임이 끝난다", () => {
    const end = run(game, 3, 600).at(-1)!;
    expect(end.over).toBe(true);
    expect(score(end)).toBeGreaterThan(0);
  });

  it("끝난 뒤에는 상태가 더 바뀌지 않는다", () => {
    const end = run(game, 3, 600).at(-1)!;
    expect(step(game, end, { jump: true })).toBe(end);
  });

  it("간단한 점프 봇은 예시 스펙에서 30초를 버틴다 (깰 수 있는 게임)", () => {
    const end = run(game, 5, 30 / DT, jumpBot).at(-1)!;
    expect(end.over).toBe(false);
    expect(score(end)).toBe(Math.floor((game.spec.world.speed * 30) / 10));
  });
});
