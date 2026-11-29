import { parseGrid, type Sprite } from "../pixel/grid.ts";
import { DEFAULT_PALETTE } from "../pixel/palette.ts";

/** 에이전트가 만드는 러너 게임 스펙. 단위는 화면 픽셀(320×180)과 초 */
export type RunnerSpec = {
  genre: "runner";
  title: string;
  /** 그림 이름 → 프레임들 → 격자 코드 줄들 */
  sprites: Record<string, string[][]>;
  player: { sprite: string; jumpVelocity: number };
  world: { gravity: number; speed: number };
  obstacles: { sprite: string }[];
  spawnGap: { min: number; max: number };
};

export type Game = { spec: RunnerSpec; sprites: Record<string, Sprite[]> };
export type SpecResult = { ok: true; game: Game } | { ok: false; errors: string[] };

// 범위는 320×180 화면에서 게임이 성립하는 값. 바꾸면 docs/기획서.md 3-2절 ③도 고친다
export const LIMITS = {
  jumpVelocity: [100, 1500],
  gravity: [200, 3000],
  speed: [30, 400],
  spawnGap: [40, 600],
} as const;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** 신뢰할 수 없는 입력(LLM 출력)을 검사한다. 오류는 모두 모아 경로와 함께 돌려준다 */
export function validateSpec(input: unknown): SpecResult {
  if (!isObj(input)) return { ok: false, errors: ["스펙이 객체가 아니다"] };
  const s = input;
  const errors: string[] = [];
  const num = (path: string, v: unknown, [min, max]: readonly [number, number]) => {
    if (typeof v !== "number" || !Number.isFinite(v) || v < min || v > max)
      errors.push(`${path}: ${min}~${max} 사이 숫자 (받은 값 ${JSON.stringify(v)})`);
  };

  if (s.genre !== "runner") errors.push(`genre: 'runner'만 지원한다 (받은 값 ${JSON.stringify(s.genre)})`);
  if (typeof s.title !== "string" || s.title.length < 1 || s.title.length > 40) errors.push("title: 1~40자 글자");

  const sprites: Record<string, Sprite[]> = {};
  if (!isObj(s.sprites) || Object.keys(s.sprites).length === 0) errors.push("sprites: 그림이 1개 이상 필요");
  else
    for (const [name, frames] of Object.entries(s.sprites)) {
      if (!Array.isArray(frames) || frames.length === 0) {
        errors.push(`sprites.${name}: 프레임 배열이 1개 이상 필요`);
        continue;
      }
      sprites[name] = [];
      frames.forEach((rows: unknown, i) => {
        const path = `sprites.${name}[${i}]`;
        if (!Array.isArray(rows) || !rows.every((r) => typeof r === "string")) return errors.push(`${path}: 줄(문자열) 배열이어야 한다`);
        const parsed = parseGrid(rows.join("\n"), DEFAULT_PALETTE);
        if (parsed.ok) sprites[name].push(parsed.sprite);
        else errors.push(...parsed.errors.map((e) => `${path}: ${e}`));
      });
    }
  const ref = (path: string, v: unknown) => {
    if (typeof v !== "string" || !(isObj(s.sprites) && Object.hasOwn(s.sprites, v))) errors.push(`${path}: sprites에 없는 이름 ${JSON.stringify(v)}`);
  };

  const player = isObj(s.player) ? s.player : {};
  ref("player.sprite", player.sprite);
  num("player.jumpVelocity", player.jumpVelocity, LIMITS.jumpVelocity);

  const world = isObj(s.world) ? s.world : {};
  num("world.gravity", world.gravity, LIMITS.gravity);
  num("world.speed", world.speed, LIMITS.speed);

  if (!Array.isArray(s.obstacles) || s.obstacles.length === 0) errors.push("obstacles: 1개 이상 필요");
  else s.obstacles.forEach((o: unknown, i) => ref(`obstacles[${i}].sprite`, isObj(o) ? o.sprite : undefined));

  const gap = isObj(s.spawnGap) ? s.spawnGap : {};
  num("spawnGap.min", gap.min, LIMITS.spawnGap);
  num("spawnGap.max", gap.max, LIMITS.spawnGap);
  if (typeof gap.min === "number" && typeof gap.max === "number" && gap.max < gap.min)
    errors.push(`spawnGap.max: min(${gap.min}) 이상이어야 한다 (받은 값 ${gap.max})`);

  if (errors.length) return { ok: false, errors };
  return { ok: true, game: { spec: s as RunnerSpec, sprites } };
}
