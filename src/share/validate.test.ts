import { describe, expect, it } from "vitest";
import caveRunner from "../game/fixtures/cave-runner.json" with { type: "json" };
import { DEFAULT_PALETTE } from "../pixel/palette.ts";
import { SHARE_LIMITS, validateShare } from "./validate.ts";

const sprite = { kind: "sprite", name: "주인공", palette: DEFAULT_PALETTE, rows: ["KK.", ".KK"] };

describe("validateShare 통과", () => {
  it("교정한 그림: 이름·팔레트·격자 줄", () => {
    const r = validateShare(sprite);
    expect(r).toEqual({ ok: true, kind: "sprite", data: { name: "주인공", palette: DEFAULT_PALETTE, rows: ["KK.", ".KK"] } });
  });

  it("내 팔레트 글자로 그린 그림도 받는다", () => {
    const palette = [{ key: "a", hex: "#102030", role: "외곽선" }];
    expect(validateShare({ ...sprite, palette, rows: ["aa", "a."] }).ok).toBe(true);
  });

  it("게임: 스펙 검증을 통과한 스펙만 저장한다", () => {
    expect(validateShare({ kind: "game", spec: caveRunner })).toEqual({ ok: true, kind: "game", data: { spec: caveRunner } });
  });

  it("경계값: 이름 60자, 256×256 그림", () => {
    const row = "K".repeat(SHARE_LIMITS.side);
    expect(validateShare({ ...sprite, name: "가".repeat(SHARE_LIMITS.name), rows: Array(SHARE_LIMITS.side).fill(row) }).ok).toBe(true);
  });
});

describe("validateShare 경계 (변이 테스트로 찾은 빈틈, #13)", () => {
  it("이름은 앞뒤 공백을 지우고 저장하고, 1글자도 받는다", () => {
    const r = validateShare({ ...sprite, name: "  가  " });
    expect(r.ok && r.kind === "sprite" && r.data.name).toBe("가");
  });

  it.each([
    ["배열 본문", []],
    ["공백뿐인 이름", { ...sprite, name: "   " }],
    ["글자 아닌 것이 섞인 줄", { ...sprite, rows: ["K", 1] }],
    ["둘째 줄만 257칸", { ...sprite, rows: ["K", "K".repeat(257)] }],
    ["빈 줄", { ...sprite, rows: ["K", ""] }],
    ["; 주석 줄", { ...sprite, rows: ["K", "; 메모"] }],
  ])("%s는 거절한다", (_, input) => {
    expect(validateShare(input).ok).toBe(false);
  });
});

describe("validateShare 거절", () => {
  it.each([
    ["객체가 아님", "그림", "객체"],
    ["모르는 종류", { kind: "video" }, "kind"],
    ["이름 없음", { ...sprite, name: "" }, "name"],
    ["이름 61자", { ...sprite, name: "가".repeat(61) }, "name"],
    ["줄 없음", { ...sprite, rows: [] }, "rows"],
    ["글자가 아닌 줄", { ...sprite, rows: [1, 2] }, "rows"],
    ["257줄", { ...sprite, rows: Array(257).fill("K") }, "rows"],
    ["257칸 줄", { ...sprite, rows: ["K".repeat(257)] }, "rows"],
    ["줄 길이가 다름", { ...sprite, rows: ["KK", "K"] }, "rows"],
    ["팔레트에 없는 글자", { ...sprite, rows: ["KZ"] }, "Z"],
    ["틀린 팔레트", { ...sprite, palette: [{ key: "AB", hex: "#000000" }] }, "palette"],
    ["스펙 검증 실패", { kind: "game", spec: { ...caveRunner, world: { gravity: 1, speed: 100 } } }, "world.gravity"],
  ])("%s", (_, input, hint) => {
    const r = validateShare(input);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.join(" ")).toContain(hint);
  });
});
