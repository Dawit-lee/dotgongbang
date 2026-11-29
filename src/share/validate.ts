import { validateSpec } from "../game/spec.ts";
import { parseGrid } from "../pixel/grid.ts";
import { parsePalette, type Palette } from "../pixel/palette.ts";

/** 공유 링크로 저장하는 것: 교정한 그림 또는 에이전트가 만든 게임 */
export type SpriteShare = { name: string; palette: Palette; rows: string[] };
export type GameShare = { spec: unknown };
export type ShareInput = { ok: true; kind: "sprite"; data: SpriteShare } | { ok: true; kind: "game"; data: GameShare } | { ok: false; errors: string[] };

// 교정 화면의 입력 한도(1536px)를 가장 작은 격자(6px)로 나눈 크기쯤. 저장 행 하나가 너무 커지지 않게 막는다
export const SHARE_LIMITS = { name: 60, side: 256 } as const;

/** 브라우저가 보낸 저장 요청(신뢰할 수 없음)을 검사한다. 오류는 모두 모아 필드 이름과 함께 돌려준다 */
export function validateShare(input: unknown): ShareInput {
  if (typeof input !== "object" || input === null || Array.isArray(input)) return { ok: false, errors: ["본문이 객체가 아니다"] };
  const b = input as Record<string, unknown>;

  if (b.kind === "game") {
    const r = validateSpec(b.spec);
    return r.ok ? { ok: true, kind: "game", data: { spec: b.spec } } : { ok: false, errors: r.errors };
  }
  if (b.kind !== "sprite") return { ok: false, errors: [`kind: 'sprite' 또는 'game' (받은 값 ${JSON.stringify(b.kind)})`] };

  const errors: string[] = [];
  const name = typeof b.name === "string" ? b.name.trim() : "";
  if (name.length < 1 || name.length > SHARE_LIMITS.name) errors.push(`name: 1~${SHARE_LIMITS.name}자 글자`);

  const pal = parsePalette({ colors: b.palette });
  if (!pal.ok) errors.push(...pal.errors.map((e) => `palette: ${e}`));

  const rows = b.rows;
  const { side } = SHARE_LIMITS;
  if (!Array.isArray(rows) || rows.length === 0 || !rows.every((r) => typeof r === "string")) errors.push("rows: 줄(문자열) 배열이 1줄 이상 필요");
  else if (rows.length > side || rows.some((r) => r.length > side)) errors.push(`rows: 가로·세로 ${side}칸 이하`);
  else if (pal.ok) {
    const g = parseGrid(rows.join("\n"), pal.palette);
    if (!g.ok) errors.push(...g.errors.map((e) => `rows: ${e}`));
    else if (g.sprite.height !== rows.length) errors.push("rows: 빈 줄이나 ;로 시작하는 줄은 넣을 수 없다");
  }

  if (errors.length || !pal.ok) return { ok: false, errors };
  return { ok: true, kind: "sprite", data: { name, palette: pal.palette, rows: rows as string[] } };
}
