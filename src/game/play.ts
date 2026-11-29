import type { Issue } from "../pixel/checkArt.ts";
import { createState, DT, hitbox, PLAYER_X, score, step, type State } from "./engine.ts";
import type { Game } from "./spec.ts";

// 기준은 docs/기획서.md 3-2절 ③. 숫자를 바꾸면 기획서도 고친다
export const PLAY_RULES = {
  seeds: 20, // 봇이 플레이하는 판 수 (시드 1~20)
  seconds: 30, // 한 판 길이
  failSurvival: 0.5, // 타이밍이 정확한 봇이 이보다 적게 살아남으면 사람에게는 못 깨는 수준
  warnSurvival: 0.9, // 이보다 적으면 운 나쁜 배치가 있다
  minObstaclesPer10s: 2, // 10초에 장애물이 이보다 적으면 너무 쉽다
} as const;

export type PlayStats = {
  jumpHeight: number; // v²/2g
  tallest: number; // 가장 높은 장애물 (불투명 칸)
  airDistance: number; // 한 번 뛰어 공중에서 가는 거리
  widest: number; // 넘어야 하는 폭 = 가장 넓은 장애물 + 주인공 몸 폭
  obstaclesPer10s: number;
  survival: number; // 봇이 끝까지 살아남은 판 비율
  idleDeathSeconds: number; // 아무것도 안 하면 죽는 시간 (판 평균)
};

const r1 = (n: number) => Math.round(n * 10) / 10;

/**
 * 타이밍이 정확한 봇: 가장 가까운 장애물 높이까지 오르는 데 걸리는 시간만큼 앞에서 뛴다.
 * 반응 속도는 사람보다 좋다. 이 봇이 자주 죽으면 사람에게는 너무 어렵거나 불공평한 게임이다.
 * shortcut: 바로 앞 장애물 하나만 보고 뛴다. 붙어 있는 장애물 여러 개를 한 번에 넘는 계획은 하지 않는다.
 */
export function smartBot(game: Game) {
  const { jumpVelocity: v } = game.spec.player, { gravity: g, speed } = game.spec.world;
  const me = hitbox(game.sprites[game.spec.player.sprite][0]);
  return (s: State) => {
    const next = s.obstacles
      .map((o) => ({ o, b: hitbox(game.sprites[o.sprite][0]) }))
      .filter(({ o, b }) => o.x + b.x + b.w > PLAYER_X + me.x)
      .sort((a, b) => a.o.x - b.o.x)[0];
    if (!next) return false;
    const rise = v * v - 2 * g * next.b.h;
    if (rise < 0) return false; // 못 넘는 높이
    const t = (v - Math.sqrt(rise)) / g; // 그 높이까지 오르는 시간
    return next.o.x + next.b.x - (PLAYER_X + me.x + me.w) <= speed * t + 2;
  };
}

function play(game: Game, seed: number, bot: (s: State) => boolean) {
  let s = createState(game, seed);
  const end = PLAY_RULES.seconds / DT;
  while (!s.over && s.tick < end) s = step(game, s, { jump: bot(s) });
  return s;
}

export function checkPlay(game: Game): { issues: Issue[]; stats: PlayStats } {
  const { spec, sprites } = game;
  const { jumpVelocity: v } = spec.player, { gravity: g, speed } = spec.world;
  const me = hitbox(sprites[spec.player.sprite][0]);
  const boxes = spec.obstacles.map((o) => hitbox(sprites[o.sprite][0]));
  const avgWidth = spec.obstacles.reduce((n, o) => n + sprites[o.sprite][0].width, 0) / spec.obstacles.length;

  const seeds = Array.from({ length: PLAY_RULES.seeds }, (_, i) => i + 1);
  const smart = smartBot(game);
  const runs = seeds.map((seed) => play(game, seed, smart));
  const idle = seeds.map((seed) => play(game, seed, () => false));

  const stats: PlayStats = {
    jumpHeight: r1((v * v) / (2 * g)),
    tallest: Math.max(...boxes.map((b) => b.h)),
    airDistance: r1(speed * ((2 * v) / g)),
    widest: Math.max(...boxes.map((b) => b.w)) + me.w,
    obstaclesPer10s: r1((speed * 10) / ((spec.spawnGap.min + spec.spawnGap.max) / 2 + avgWidth)),
    survival: runs.filter((s) => !s.over).length / runs.length,
    idleDeathSeconds: r1(idle.reduce((n, s) => n + s.tick * DT, 0) / idle.length),
  };

  const issues: Issue[] = [];
  if (stats.jumpHeight <= stats.tallest)
    issues.push({ rule: "reach", level: "fail", message: `점프 높이 ${stats.jumpHeight}px ≤ 가장 높은 장애물 ${stats.tallest}px. jumpVelocity를 올리거나 gravity를 낮춘다` });
  if (stats.airDistance <= stats.widest)
    issues.push({ rule: "span", level: "fail", message: `공중에서 가는 거리 ${stats.airDistance}px ≤ 넘어야 하는 폭 ${stats.widest}px. 더 오래 떠 있거나 더 빨리 달려야 한다` });
  if (idle.some((s) => !s.over))
    issues.push({ rule: "idle", level: "fail", message: `아무것도 안 해도 ${PLAY_RULES.seconds}초를 버티는 판이 있다. 장애물이 주인공에 닿지 않는다` });
  const pct = Math.round(stats.survival * 100);
  if (stats.survival < PLAY_RULES.failSurvival)
    issues.push({ rule: "survival", level: "fail", message: `봇 생존 ${pct}% (${PLAY_RULES.seeds}판 중 ${runs.filter((s) => !s.over).length}판, 기준 ${PLAY_RULES.failSurvival * 100}% 이상). 장애물 간격이 너무 좁거나 너무 빠르다` });
  else if (stats.survival < PLAY_RULES.warnSurvival)
    issues.push({ rule: "survival", level: "warn", message: `봇 생존 ${pct}% (기준 ${PLAY_RULES.warnSurvival * 100}% 이상). 운 나쁜 배치에서는 못 넘는다` });
  if (stats.obstaclesPer10s < PLAY_RULES.minObstaclesPer10s)
    issues.push({ rule: "easy", level: "warn", message: `10초에 장애물 ${stats.obstaclesPer10s}개 (기준 ${PLAY_RULES.minObstaclesPer10s}개 이상). 너무 쉽다` });
  if (runs.some((s) => score(s) <= 0))
    issues.push({ rule: "score", level: "fail", message: "점수가 오르지 않는 판이 있다" });

  return { issues, stats };
}
