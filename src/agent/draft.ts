import { LIMITS, type RunnerSpec } from "../game/spec.ts";
import { DEFAULT_PALETTE } from "../pixel/palette.ts";

/**
 * LLM이 내는 초안. 구조화 출력은 이름이 정해지지 않은 키(sprites의 그림 이름)를 못 쓰므로
 * 그림을 배열로 받고 toSpec에서 RunnerSpec으로 바꾼다.
 */
export type Draft = {
  title: string;
  sprites: { name: string; frames: string[][] }[];
  player: { sprite: string; jumpVelocity: number };
  world: { gravity: number; speed: number };
  obstacles: { sprite: string }[];
  spawnGap: { min: number; max: number };
};

const obj = (properties: Record<string, unknown>) => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});

/** output_config.format에 넣는 JSON 스키마. 숫자 범위는 구조화 출력이 못 막아서 validateSpec이 검사한다 */
export const DRAFT_SCHEMA = obj({
  title: { type: "string" },
  sprites: {
    type: "array",
    items: obj({
      name: { type: "string" },
      frames: { type: "array", items: { type: "array", items: { type: "string" } } },
    }),
  },
  player: obj({ sprite: { type: "string" }, jumpVelocity: { type: "number" } }),
  world: obj({ gravity: { type: "number" }, speed: { type: "number" } }),
  obstacles: { type: "array", items: obj({ sprite: { type: "string" } }) },
  spawnGap: obj({ min: { type: "number" }, max: { type: "number" } }),
});

/** 신뢰할 수 없는 값이라 모양이 틀려도 던지지 않는다. 틀린 곳은 validateSpec이 경로와 함께 잡는다 */
export function toSpec(draft: unknown): unknown {
  if (typeof draft !== "object" || draft === null) return draft;
  const d = draft as Partial<Draft>;
  const sprites = Array.isArray(d.sprites)
    ? Object.fromEntries(d.sprites.map((s) => [s?.name, s?.frames]))
    : d.sprites;
  return { genre: "runner", ...d, sprites } satisfies Partial<Record<keyof RunnerSpec, unknown>>;
}

const palette = DEFAULT_PALETTE.map((c) => `${c.key}=${c.role}`).join(", ");

/** 시스템 프롬프트. 규칙 숫자는 검사기 코드에서 가져와 검사와 어긋나지 않게 한다 */
export const SYSTEM_PROMPT = `너는 픽셀아트 러너 게임을 만드는 디자이너다.
사용자가 적은 게임을 320×180 화면의 사이드뷰 러너로 만든다. 주인공은 제자리에서 달리고, 바닥에 놓인 장애물이 오른쪽에서 다가오며, 플레이어는 점프로 피한다.

## 그림 (격자 코드)
- 그림은 줄(문자열)의 배열이다. 글자 하나가 픽셀 한 칸이다. 투명은 '.'이다.
- 쓸 수 있는 글자(팔레트, 대소문자 구분): ${palette}. '.' 말고 다른 글자는 쓰지 않는다.
- 한 그림의 모든 줄은 길이가 같다.
- 주인공 그림은 정확히 16×16이다. 장애물은 가로·세로 16칸 이하다.
- 실루엣 바깥 테두리는 대부분 어두운 외곽선(K)으로 두른다. 빛이 오는 왼쪽 위는 끊어도 된다.
- 옷·피부·물체마다 밝은 색과 그늘 색을 섞어 명암을 넣는다. 한 색으로 넓게 칠하지 않는다.
- 빛은 왼쪽 위에서 온다. 왼쪽 위를 밝게, 오른쪽 아래를 어둡게 한다.
- 외곽선은 1칸 두께로 그린다. 주변에 같은 색이 하나도 없는 밝은 점 하나는 찍지 않는다.
- 주인공은 프레임 1장 또는 달리기 4장이다. 여러 장이면 발 맨 아래 줄과 몸 키·가로 위치를 똑같이 맞춘다.

## 수치 (화면 픽셀, 초)
- player.jumpVelocity ${LIMITS.jumpVelocity[0]}~${LIMITS.jumpVelocity[1]}, world.gravity ${LIMITS.gravity[0]}~${LIMITS.gravity[1]}, world.speed ${LIMITS.speed[0]}~${LIMITS.speed[1]}, spawnGap.min·max ${LIMITS.spawnGap[0]}~${LIMITS.spawnGap[1]}.
- 점프 높이 v²/2g는 가장 높은 장애물보다 확실히 높아야 한다.
- 공중에 있는 시간(2v/g) 동안 가는 거리(speed × 2v/g)가 장애물 폭 + 주인공 몸 폭보다 길어야 한다.
- 장애물 간격은 착지하고 다시 뛸 수 있을 만큼 둔다. 10초에 장애물이 2개 이상 나오게 한다.
- 기준 예: jumpVelocity 360, gravity 1200, speed 120, spawnGap 120~220이면 점프 54px, 공중 이동 72px이다.

## 이름
- sprites의 name은 영어 소문자로 짓고, player.sprite와 obstacles[].sprite는 그 이름을 그대로 쓴다.
- title은 한국어로 짓는다.

검사 결과를 받으면 지적된 곳만 고치고, 나머지는 유지한 채 전체 결과를 다시 낸다.`;
