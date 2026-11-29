import type { Issue } from "./checkArt.ts";
import { TRANSPARENT, type Sprite } from "./grid.ts";

export type Motion = "idle" | "run";

// 기준은 docs/기획서.md 3-2절 ② (인생싸움 픽셀애니 일관성 가이드). 1번 프레임이 기준이다.
export const ANIMATION_RULES = {
  idle: { center: 0.5, height: 1 }, // 숨쉬기: 가로 중심(불투명 칸 평균 x) 0px, 몸 키 1px 이하
  run: { center: 1, height: 2 }, // 달리기: 가로 중심 ±1px, 몸 키 2px 이하
} as const;

type Shape = { top: number; bottom: number; centerX: number; colors: Set<string> };

function shape({ rows }: Sprite): Shape {
  let top = Infinity, bottom = -1, sumX = 0, count = 0;
  const colors = new Set<string>();
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch === TRANSPARENT) return;
      top = Math.min(top, y);
      bottom = y;
      sumX += x;
      count++;
      colors.add(ch);
    }),
  );
  return { top, bottom, centerX: count ? sumX / count : 0, colors };
}

const diff = (a: Sprite, b: Sprite) =>
  a.rows.reduce((n, row, y) => n + [...row].filter((ch, x) => ch !== b.rows[y][x]).length, 0);

export function checkAnimation(frames: Sprite[], motion: Motion): Issue[] {
  if (frames.length < 2) return [{ rule: "frames", level: "fail", message: `프레임 ${frames.length}장 (2장 이상 필요)` }];

  const [base] = frames;
  const wrong = frames.findIndex((f) => f.width !== base.width || f.height !== base.height);
  if (wrong >= 0) {
    const f = frames[wrong];
    return [{ rule: "canvas", level: "fail", message: `${wrong + 1}번 프레임 크기 ${f.width}×${f.height} (기준 ${base.width}×${base.height})` }];
  }

  const limit = ANIMATION_RULES[motion];
  const ref = shape(base);
  const issues: Issue[] = [];
  frames.slice(1).forEach((f, i) => {
    const no = i + 2, s = shape(f);
    if (s.bottom !== ref.bottom)
      issues.push({ rule: "baseline", level: "fail", message: `${no}번 프레임 발 기준선 ${s.bottom + 1}줄 (기준 ${ref.bottom + 1}줄, 차이 ${Math.abs(s.bottom - ref.bottom)}px, 허용 0px)` });
    const dx = Math.abs(s.centerX - ref.centerX);
    if (dx > limit.center)
      issues.push({ rule: "center", level: "fail", message: `${no}번 프레임 가로 중심 차이 ${dx.toFixed(1)}px (허용 ${limit.center}px)` });
    const dh = Math.abs(s.bottom - s.top - (ref.bottom - ref.top));
    if (dh > limit.height)
      issues.push({ rule: "height", level: "fail", message: `${no}번 프레임 몸 키 차이 ${dh}px (허용 ${limit.height}px)` });
    const extra = [...s.colors].filter((c) => !ref.colors.has(c));
    if (extra.length)
      issues.push({ rule: "palette", level: "warn", message: `${no}번 프레임에 기준 프레임에 없던 색 ${extra.join(", ")}` });
  });

  // 반복 이음새: 마지막 → 첫 프레임 차이가 프레임 사이 최대 차이보다 크면 튄다
  const steps = frames.slice(1).map((f, i) => diff(frames[i], f));
  const seam = diff(frames[frames.length - 1], base);
  if (seam > Math.max(...steps))
    issues.push({ rule: "loop", level: "warn", message: `마지막 → 첫 프레임 차이 ${seam}칸 (프레임 사이 최대 ${Math.max(...steps)}칸). 반복할 때 튄다` });

  return issues;
}
