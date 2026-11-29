import { describe, expect, it } from "vitest";
import { parsePalette } from "./palette.ts";

describe("parsePalette (인생싸움 game_palette_v1.json 형식)", () => {
  it("colors 배열을 읽고 hex를 소문자로 맞춘다", () => {
    expect(parsePalette({ version: 1, colors: [{ key: "A", hex: "#2B1D1A", role: "외곽선" }, { key: "b", hex: "f4f1e8" }] })).toEqual({
      ok: true,
      palette: [
        { key: "A", hex: "#2b1d1a", role: "외곽선" },
        { key: "b", hex: "#f4f1e8", role: "" },
      ],
    });
  });

  it("틀린 곳을 몇 번째 색인지와 함께 모두 알려 준다", () => {
    expect(parsePalette({ colors: [{ key: "AB", hex: "#000000" }, { key: ".", hex: "#000000" }, { key: "C", hex: "#12" }, { key: "D", hex: "#000000" }, { key: "D", hex: "#ffffff" }] })).toEqual({
      ok: false,
      errors: [
        "1번째 색: key는 한 글자여야 한다 (받은 값 \"AB\")",
        "2번째 색: key는 한 글자여야 한다 (받은 값 \".\")",
        "3번째 색: hex는 #rrggbb여야 한다 (받은 값 \"#12\")",
        "5번째 색: key 'D'가 겹친다",
      ],
    });
  });

  it("colors가 없거나 비면 오류", () => {
    expect(parsePalette({})).toEqual({ ok: false, errors: ["colors 배열에 색이 1개 이상 필요"] });
    expect(parsePalette("팔레트")).toEqual({ ok: false, errors: ["colors 배열에 색이 1개 이상 필요"] });
  });
});
