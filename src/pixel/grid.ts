import { rgb, type Palette } from "./palette.ts";

/** 격자 코드 그림. rows[y][x]는 팔레트 key 한 글자, '.'은 투명 */
export type Sprite = { width: number; height: number; rows: string[] };

export type ParseResult = { ok: true; sprite: Sprite } | { ok: false; errors: string[] };

export const TRANSPARENT = ".";

export function parseGrid(text: string, palette: Palette): ParseResult {
  const keys = new Set(palette.map((c) => c.key));
  const lines = text
    .split(/\r?\n/)
    .map((line, i) => ({ line: line.trimEnd(), no: i + 1 }))
    .filter(({ line }) => line !== "" && !line.startsWith(";"));
  if (lines.length === 0) return { ok: false, errors: ["그림이 비어 있다"] };

  const width = lines[0].line.length;
  const errors: string[] = [];
  for (const { line, no } of lines) {
    if (line.length !== width) errors.push(`${no}번 줄: 길이 ${line.length} (기대 ${width})`);
    [...line].forEach((ch, x) => {
      if (ch !== TRANSPARENT && !keys.has(ch)) errors.push(`${no}번 줄 ${x + 1}칸: 팔레트에 없는 글자 '${ch}'`);
    });
  }
  if (errors.length) return { ok: false, errors };
  return { ok: true, sprite: { width, height: lines.length, rows: lines.map((l) => l.line) } };
}

/** 캔버스 ImageData에 바로 넣을 RGBA 바이트 */
export function toRGBA(sprite: Sprite, palette: Palette): Uint8ClampedArray<ArrayBuffer> {
  const colors = new Map(palette.map((c) => [c.key, rgb(c.hex)]));
  const out = new Uint8ClampedArray(sprite.width * sprite.height * 4);
  sprite.rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch === TRANSPARENT) return;
      out.set([...colors.get(ch)!, 255], (y * sprite.width + x) * 4);
    }),
  );
  return out;
}
