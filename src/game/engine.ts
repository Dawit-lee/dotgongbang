import { TRANSPARENT, type Sprite } from "../pixel/grid.ts";
import type { Game } from "./spec.ts";

// 화면 픽셀 320×180 (기획서 3.3), 발은 ground 줄에 닿는다
export const SCREEN = { width: 320, height: 180, ground: 160 } as const;
export const DT = 1 / 60; // 고정 틱. 화면 갱신 속도와 상관없이 같은 결과
export const PLAYER_X = 32;

export type Box = { x: number; y: number; w: number; h: number };
export type Obstacle = { x: number; sprite: string };
export type State = {
  tick: number;
  seed: number; // 난수 상태. 상태에 들고 다녀서 같은 시드면 같은 게임이 된다
  player: { y: number; vy: number };
  obstacles: Obstacle[];
  untilSpawn: number; // 다음 장애물까지 남은 거리(px)
  distance: number;
  over: boolean;
};

/** mulberry32: [0,1) 난수와 다음 상태 */
function rand(seed: number): [number, number] {
  const next = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(next ^ (next >>> 15), 1 | next);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, next];
}

/** 불투명 칸만 감싸는 상자. 그림의 투명 여백으로 부딪히지 않게 한다 */
export function hitbox({ rows }: Sprite): Box {
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch === TRANSPARENT) return;
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }),
  );
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** 발(불투명 칸 맨 아래)이 바닥에 닿을 때 그림 윗변의 y */
export const restY = (s: Sprite) => {
  const b = hitbox(s);
  return SCREEN.ground - (b.y + b.h);
};
const frame0 = (game: Game, name: string) => game.sprites[name][0];

export function createState(game: Game, seed: number): State {
  return { tick: 0, seed, player: { y: restY(frame0(game, game.spec.player.sprite)), vy: 0 }, obstacles: [], untilSpawn: 0, distance: 0, over: false };
}

export const score = (s: State) => Math.floor(s.distance / 10);

const overlap = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

export function step(game: Game, state: State, input: { jump: boolean }): State {
  if (state.over) return state;
  const { spec } = game;
  const hero = frame0(game, spec.player.sprite);
  const ground = restY(hero);

  // 플레이어: 바닥에 있을 때만 뛴다
  let { y, vy } = state.player;
  if (input.jump && y >= ground) vy = -spec.player.jumpVelocity;
  // 등가속도 공식으로 움직여 점프 높이가 v²/2g와 맞는다 (먼저 속도를 바꾸면 틱마다 v·dt/2씩 낮아진다)
  y += vy * DT + 0.5 * spec.world.gravity * DT * DT;
  vy += spec.world.gravity * DT;
  if (y >= ground) {
    y = ground;
    vy = 0;
  }

  // 장애물: 왼쪽으로 흐르고, 화면 밖은 지운다
  const dx = spec.world.speed * DT;
  const obstacles = state.obstacles
    .map((o) => ({ ...o, x: o.x - dx }))
    .filter((o) => o.x + frame0(game, o.sprite).width > 0);

  let { seed, untilSpawn } = state;
  untilSpawn -= dx;
  if (untilSpawn <= 0) {
    let r: number;
    [r, seed] = rand(seed);
    const kind = spec.obstacles[Math.floor(r * spec.obstacles.length)].sprite;
    [r, seed] = rand(seed);
    untilSpawn = spec.spawnGap.min + r * (spec.spawnGap.max - spec.spawnGap.min) + frame0(game, kind).width;
    obstacles.push({ x: SCREEN.width, sprite: kind });
  }

  const hb = hitbox(hero);
  const me = { x: PLAYER_X + hb.x, y: y + hb.y, w: hb.w, h: hb.h };
  const over = obstacles.some((o) => {
    const s = frame0(game, o.sprite), b = hitbox(s);
    return overlap(me, { x: o.x + b.x, y: restY(s) + b.y, w: b.w, h: b.h });
  });

  return { tick: state.tick + 1, seed, player: { y, vy }, obstacles, untilSpawn, distance: state.distance + dx, over };
}
