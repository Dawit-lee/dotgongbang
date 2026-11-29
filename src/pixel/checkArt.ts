import { TRANSPARENT, type Sprite } from "./grid.ts";
import { luminance, type Palette } from "./palette.ts";

export type Issue = { rule: string; level: "fail" | "warn"; message: string };

// 기준은 docs/기획서.md 3-2절 ①. 숫자를 바꾸면 기획서도 같이 고친다.
export const RULES = {
  darkLuminance: 50, // 이보다 어두우면 외곽선 색 (OnyxRift 기준표)
  minOutlineRatio: 0.6, // 바깥 테두리 중 어두운 칸 비율. 선택적 외곽선을 허용해 1보다 낮게 둔다
  maxBlobRatio: 0.5, // 외곽선 색을 뺀 최대 단색 덩어리 / 불투명 칸 (인생싸움 금지 ①)
  maxDitherRatio: 0.1, // 체크무늬 칸 / 불투명 칸 (MOlG 6규칙)
} as const;

const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
const N8 = [...N4, [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;
const pos = (x: number, y: number) => `${x + 1}칸 ${y + 1}줄`;
const pct = (r: number) => `${Math.round(r * 100)}%`;

export function checkArt(sprite: Sprite, palette: Palette, size: { width: number; height: number }): Issue[] {
  const { width: w, height: h, rows } = sprite;
  if (w !== size.width || h !== size.height)
    return [{ rule: "size", level: "fail", message: `크기 ${w}×${h} (기대 ${size.width}×${size.height})` }];

  const lum = new Map(palette.map((c) => [c.key, luminance(c.hex)]));
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? TRANSPARENT : rows[y][x]);
  const isDark = (ch: string) => ch !== TRANSPARENT && lum.get(ch)! < RULES.darkLuminance;
  const isBorder = (x: number, y: number) => N4.some(([dx, dy]) => at(x + dx, y + dy) === TRANSPARENT);

  const opaque: [number, number][] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (at(x, y) !== TRANSPARENT) opaque.push([x, y]);
  if (opaque.length === 0) return [{ rule: "empty", level: "fail", message: "불투명 칸이 하나도 없다" }];

  const issues: Issue[] = [];

  // 외곽선: 실루엣 바깥 테두리 칸이 대부분 어두운 색
  const border = opaque.filter(([x, y]) => isBorder(x, y));
  const outlineRatio = border.filter(([x, y]) => isDark(at(x, y))).length / border.length;
  if (outlineRatio < RULES.minOutlineRatio)
    issues.push({ rule: "outline", level: "fail", message: `바깥 테두리 중 어두운 칸 ${pct(outlineRatio)} (기준 ${pct(RULES.minOutlineRatio)} 이상)` });

  // 단색 덩어리: 외곽선 색을 뺀 가장 큰 4방향 연결 같은 색 영역
  const seen = new Set<number>();
  let blob = { size: 0, ch: "" };
  for (const [sx, sy] of opaque) {
    const ch = at(sx, sy);
    if (isDark(ch) || seen.has(sy * w + sx)) continue;
    let count = 0;
    const stack = [[sx, sy]];
    seen.add(sy * w + sx);
    while (stack.length) {
      const [x, y] = stack.pop()!;
      count++;
      for (const [dx, dy] of N4) {
        const nx = x + dx, ny = y + dy;
        if (at(nx, ny) !== ch || seen.has(ny * w + nx)) continue;
        seen.add(ny * w + nx);
        stack.push([nx, ny]);
      }
    }
    if (count > blob.size) blob = { size: count, ch };
  }
  const blobRatio = blob.size / opaque.length;
  if (blobRatio > RULES.maxBlobRatio)
    issues.push({ rule: "blob", level: "fail", message: `'${blob.ch}' 단색 덩어리가 ${pct(blobRatio)} (기준 ${pct(RULES.maxBlobRatio)} 이하). 명암을 넣는다` });

  // 더블 픽셀: 테두리에 걸친 2×2 어두운 덩어리
  const doubles: [number, number][] = [];
  for (let y = 0; y < h - 1; y++)
    for (let x = 0; x < w - 1; x++) {
      const block = [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]] as const;
      if (block.every(([bx, by]) => isDark(at(bx, by))) && block.some(([bx, by]) => isBorder(bx, by))) doubles.push([x, y]);
    }
  if (doubles.length)
    issues.push({ rule: "double-pixel", level: "warn", message: `외곽선이 두 칸 두께인 곳 ${doubles.length}개 (첫 위치 ${pos(...doubles[0])})` });

  // 빛 방향: 왼쪽 위가 오른쪽 아래보다 밝다
  const meanLum = (inQuad: (x: number, y: number) => boolean) => {
    const ls = opaque.filter(([x, y]) => inQuad(x, y)).map(([x, y]) => lum.get(at(x, y))!);
    return ls.length ? ls.reduce((a, b) => a + b, 0) / ls.length : 0;
  };
  const tl = meanLum((x, y) => x < w / 2 && y < h / 2), br = meanLum((x, y) => x >= w / 2 && y >= h / 2);
  if (tl < br)
    issues.push({ rule: "light", level: "warn", message: `왼쪽 위 밝기 ${Math.round(tl)} < 오른쪽 아래 ${Math.round(br)}. 빛은 왼쪽 위에서 온다` });

  // 디더링: 상하좌우가 모두 같은 다른 색인 칸(체크무늬). 어두운 점(눈)은 뺀다
  const checker = opaque.filter(([x, y]) => {
    const ch = at(x, y);
    const ns = N4.map(([dx, dy]) => at(x + dx, y + dy));
    return !isDark(ch) && ns[0] !== TRANSPARENT && ns[0] !== ch && ns.every((n) => n === ns[0]);
  });
  const ditherRatio = checker.length / opaque.length;
  if (ditherRatio > RULES.maxDitherRatio)
    issues.push({ rule: "dither", level: "warn", message: `체크무늬 칸 ${pct(ditherRatio)} (기준 ${pct(RULES.maxDitherRatio)} 이하). 지저분해 보인다` });

  // 외톨이: 8방향에 같은 색이 없는 밝은 칸. 어두운 점(눈)은 뺀다
  const lone = opaque.filter(([x, y]) => !isDark(at(x, y)) && N8.every(([dx, dy]) => at(x + dx, y + dy) !== at(x, y)));
  if (lone.length)
    issues.push({ rule: "lone", level: "warn", message: `외톨이 픽셀 ${lone.length}개 (첫 위치 ${pos(...lone[0])})` });

  // shortcut: 재기(계단) 검사는 판정이 어려워 아직 없다. 그림 품질 불만이 계단에서 나오면 추가한다
  return issues;
}
