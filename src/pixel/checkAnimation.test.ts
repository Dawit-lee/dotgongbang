import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { checkAnimation } from "./checkAnimation.ts";
import { parseGrid, type Sprite } from "./grid.ts";
import { DEFAULT_PALETTE } from "./palette.ts";

const hero = (() => {
  const r = parseGrid(readFileSync(new URL("./fixtures/hero.txt", import.meta.url), "utf8"), DEFAULT_PALETTE);
  if (!r.ok) throw new Error(r.errors.join());
  return r.sprite;
})();
const frame = (rows: string[]): Sprite => ({ width: rows[0].length, height: rows.length, rows });
const blank = ".".repeat(16);
const R = hero.rows;

// 숨쉬기 2프레임: 머리·몸통만 1칸 내려가고 다리·발은 그대로
const breathe = frame([blank, blank, ...R.slice(1, 10), ...R.slice(11)]);
// n번째 칸까지 'B'를 'b'로 바꾼 프레임 (픽셀 차이를 조절)
const shade = (n: number) => {
  let left = n;
  return frame(R.map((row) => row.replace(/B/g, (c) => (left-- > 0 ? "b" : c))));
};
const rules = (frames: Sprite[], motion: "idle" | "run") =>
  checkAnimation(frames, motion).map((i) => `${i.level}:${i.rule}`);

describe("checkAnimation", () => {
  it("합격 예시: 몸통만 1칸 움직이는 숨쉬기는 문제가 없다", () => {
    expect(checkAnimation([hero, breathe], "idle")).toEqual([]);
  });

  it("프레임이 2장보다 적으면 불합격", () => {
    expect(rules([hero], "idle")).toEqual(["fail:frames"]);
  });

  it("캔버스 크기가 다른 프레임은 몇 번째인지 알려 주고 불합격", () => {
    const [issue] = checkAnimation([hero, frame(["KK", "KK"])], "idle");
    expect(issue).toEqual({ rule: "canvas", level: "fail", message: "2번 프레임 크기 2×2 (기준 16×16)" });
  });

  it("발 기준선이 움직이면 불합격 (몸 전체가 떠오름)", () => {
    const floating = frame([...R.slice(1), blank]);
    expect(checkAnimation([hero, floating], "run")[0]).toEqual({
      rule: "baseline",
      level: "fail",
      message: "2번 프레임 발 기준선 14줄 (기준 15줄, 차이 1px, 허용 0px)",
    });
  });

  it("가로 중심이 1칸 밀리면 숨쉬기는 불합격, 달리기는 허용", () => {
    const right = frame(R.map((row) => "." + row.slice(0, -1)));
    expect(rules([hero, right], "idle")).toContain("fail:center");
    expect(rules([hero, right], "run")).not.toContain("fail:center");
  });

  it("몸 키가 2px 바뀌면 숨쉬기는 불합격, 달리기는 허용", () => {
    const shorter = frame([blank, blank, blank, R[1], ...R.slice(4)]);
    expect(rules([hero, shorter], "idle")).toContain("fail:height");
    expect(rules([hero, shorter], "run")).not.toContain("fail:height");
  });

  it("기준 프레임에 없던 색이 생기면 경고", () => {
    const recolor = frame(R.map((row) => row.replace(/B/g, "R")));
    expect(rules([hero, recolor], "run")).toContain("warn:palette");
  });

  it("마지막 → 첫 프레임 차이가 프레임 사이 차이보다 크면 반복할 때 튄다고 경고", () => {
    expect(rules([shade(0), shade(3), shade(6), shade(9)], "run")).toContain("warn:loop");
    expect(rules([shade(0), shade(3), shade(6), shade(3)], "run")).not.toContain("warn:loop");
  });
});
