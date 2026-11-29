import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { checkArt } from "./checkArt.ts";
import { parseGrid, type Sprite } from "./grid.ts";
import { DEFAULT_PALETTE } from "./palette.ts";

const sprite = (text: string): Sprite => {
  const r = parseGrid(text, DEFAULT_PALETTE);
  if (!r.ok) throw new Error(r.errors.join("\n"));
  return r.sprite;
};
const rules = (s: Sprite, size = { width: s.width, height: s.height }) =>
  checkArt(s, DEFAULT_PALETTE, size).map((i) => `${i.level}:${i.rule}`);

describe("checkArt", () => {
  it("합격 예시(주인공)는 문제가 하나도 없다", () => {
    const hero = sprite(readFileSync(new URL("./fixtures/hero.txt", import.meta.url), "utf8"));
    expect(checkArt(hero, DEFAULT_PALETTE, { width: 16, height: 16 })).toEqual([]);
  });

  it("가로나 세로 한쪽만 달라도 불합격 (변이 테스트로 찾은 빈틈, #13)", () => {
    expect(rules(sprite("KK\nKK"), { width: 2, height: 3 })).toContain("fail:size");
    expect(rules(sprite("KK\nKK"), { width: 3, height: 2 })).toContain("fail:size");
  });

  it("모두 투명한 그림은 비었다고 불합격하고 다른 규칙은 보지 않는다 (#13)", () => {
    expect(checkArt(sprite("..\n.."), DEFAULT_PALETTE, { width: 2, height: 2 })).toEqual([{ rule: "empty", level: "fail", message: "불투명 칸이 하나도 없다" }]);
  });

  it("크기가 다르면 불합격", () => {
    const [issue] = checkArt(sprite("KK\nKK"), DEFAULT_PALETTE, { width: 16, height: 16 });
    expect(issue).toEqual({ rule: "size", level: "fail", message: "크기 2×2 (기대 16×16)" });
  });

  it("바깥 테두리가 어두운 색이 아니면 불합격 (외곽선 없음)", () => {
    expect(rules(sprite("BBBB\nBbbB\nBbbB\nBBBB"))).toContain("fail:outline");
  });

  it("명암 없는 큰 단색 덩어리는 불합격 (외곽선 색은 세지 않는다)", () => {
    const flat = sprite(["KKKKKKKK", ...Array(6).fill("KBBBBBBK"), "KKKKKKKK"].join("\n"));
    expect(rules(flat)).toEqual(["fail:blob"]);
  });

  it("외곽선이 두 칸 두께로 뭉친 곳(더블 픽셀)은 경고", () => {
    const thick = sprite(["KK.", "KKK", "KBK", "KKK"].join("\n"));
    expect(rules(thick)).toContain("warn:double-pixel");
  });

  it("오른쪽 아래가 왼쪽 위보다 밝으면 빛 방향 경고", () => {
    const backlit = sprite(["KKKKKK", "KbbbbK", "KbBBWK", "KbBWWK", "KbWWWK", "KKKKKK"].join("\n"));
    expect(rules(backlit)).toContain("warn:light");
  });

  it("체크무늬 디더링이 많으면 경고", () => {
    const dither = sprite(["KKKKKKKKK", ...Array(3).fill(["KBWBWBWBK", "KWBWBWBWK"]).flat(), "KKKKKKKKK"].join("\n"));
    expect(rules(dither)).toContain("warn:dither");
  });

  it("홀로 떨어진 밝은 픽셀은 경고, 어두운 점(눈)은 세지 않는다", () => {
    const lone = sprite(["KKKKK", "KBBBK", "KBWBK", "KBKBK", "KBBBK", "KKKKK"].join("\n"));
    expect(rules(lone)).toContain("warn:lone");
    expect(checkArt(lone, DEFAULT_PALETTE, { width: 5, height: 6 }).find((i) => i.rule === "lone")?.message).toBe(
      "외톨이 픽셀 1개 (첫 위치 3칸 3줄)",
    );
  });
});
