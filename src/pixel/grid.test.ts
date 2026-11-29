import { describe, expect, it } from "vitest";
import { DEFAULT_PALETTE } from "./palette.ts";
import { parseGrid, toRGBA } from "./grid.ts";

describe("DEFAULT_PALETTE", () => {
  it("key는 한 글자이고 겹치지 않으며 '.'을 쓰지 않는다", () => {
    const keys = DEFAULT_PALETTE.map((c) => c.key);
    expect(keys.every((k) => k.length === 1 && k !== ".")).toBe(true);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("parseGrid", () => {
  it("줄마다 한 행으로 읽고, 빈 줄과 ';' 주석 줄은 건너뛴다", () => {
    const r = parseGrid("; 하트 일부\n.KK.\n\nKRRK\n", DEFAULT_PALETTE);
    expect(r).toEqual({ ok: true, sprite: { width: 4, height: 2, rows: [".KK.", "KRRK"] } });
  });

  it("줄 길이가 다르면 원문 줄 번호와 함께 알려 준다", () => {
    const r = parseGrid("; 주석\nKKK\nKK\n", DEFAULT_PALETTE);
    expect(r).toEqual({ ok: false, errors: ["3번 줄: 길이 2 (기대 3)"] });
  });

  it("팔레트에 없는 글자를 줄·칸 위치와 함께 모두 알려 준다", () => {
    const r = parseGrid("K?K\nKK#\n", DEFAULT_PALETTE);
    expect(r).toEqual({
      ok: false,
      errors: ["1번 줄 2칸: 팔레트에 없는 글자 '?'", "2번 줄 3칸: 팔레트에 없는 글자 '#'"],
    });
  });

  it("빈 입력은 오류", () => {
    expect(parseGrid("; 주석만\n", DEFAULT_PALETTE)).toEqual({ ok: false, errors: ["그림이 비어 있다"] });
  });
});

describe("toRGBA", () => {
  it("팔레트 색은 불투명, '.'은 완전 투명으로 바꾼다", () => {
    const r = parseGrid("K.", DEFAULT_PALETTE);
    if (!r.ok) throw new Error(r.errors.join());
    const k = DEFAULT_PALETTE.find((c) => c.key === "K")!.hex;
    const [R, G, B] = [1, 3, 5].map((i) => parseInt(k.slice(i, i + 2), 16));
    expect([...toRGBA(r.sprite, DEFAULT_PALETTE)]).toEqual([R, G, B, 255, 0, 0, 0, 0]);
  });
});
