import { describe, expect, it } from "vitest";
import { RULES } from "../pixel/checkArt.ts";
import { DEFAULT_PALETTE } from "../pixel/palette.ts";
import { buildPrescribeText, isPrescription, PRESCRIBE_LIMITS, PRESCRIPTION_SCHEMA, SYSTEM_PROMPT, validatePrescribeInput } from "./prescribe.ts";

const input = {
  name: "주인공",
  palette: DEFAULT_PALETTE,
  rows: ["KK.", ".KK"],
  before: { width: 215, height: 215, colors: 16332, semiTransparent: 4626, offPalette: 19547, cell: 12.4 },
  issues: [{ rule: "lone", level: "warn", message: "외톨이 픽셀 3개 (첫 위치 6칸 11줄)" }],
};

describe("validatePrescribeInput", () => {
  it("교정한 그림·진단·검사 결과를 받는다 (이미지는 선택)", () => {
    const r = validatePrescribeInput(input);
    expect(r.ok).toBe(true);
    expect(validatePrescribeInput({ ...input, image: "iVBORw0KGgo=" }).ok).toBe(true);
  });

  it.each([
    ["그림 검증 실패(팔레트에 없는 글자)", { ...input, rows: ["KZ"] }, "rows"],
    ["진단 숫자가 아님", { ...input, before: { ...input.before, colors: "많음" } }, "before.colors"],
    ["검사 결과가 21개", { ...input, issues: Array(21).fill(input.issues[0]) }, "issues"],
    ["검사 메시지 301자", { ...input, issues: [{ ...input.issues[0], message: "가".repeat(301) }] }, "issues"],
    ["모르는 수준", { ...input, issues: [{ ...input.issues[0], level: "info" }] }, "issues"],
    ["PNG가 아닌 이미지", { ...input, image: "R0lGODlh" }, "image"],
    ["너무 큰 이미지", { ...input, image: "iVBORw0KGgo" + "A".repeat(PRESCRIBE_LIMITS.imageChars) }, "image"],
  ])("%s는 거절한다", (_, body, field) => {
    const r = validatePrescribeInput(body);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.join(" ")).toContain(field);
  });
});

describe("buildPrescribeText", () => {
  it("진단·검사 결과·팔레트·격자 코드를 넣는다", () => {
    const r = validatePrescribeInput(input);
    if (!r.ok) throw new Error();
    const text = buildPrescribeText(r.input);
    expect(text).toContain("215×215");
    expect(text).toContain("16,332색");
    expect(text).toContain("외톨이 픽셀 3개");
    expect(text).toContain("K #1a1423 외곽선");
    expect(text).toContain("KK.\n.KK");
  });

  it("큰 그림(64×64 초과)은 격자 코드를 빼서 토큰을 아낀다", () => {
    const big = validatePrescribeInput({ ...input, rows: Array(65).fill("K".repeat(65)) });
    if (!big.ok) throw new Error();
    expect(buildPrescribeText(big.input)).not.toContain("K".repeat(65));
  });
});

describe("시스템 프롬프트와 스키마", () => {
  it("검사 기준 숫자를 코드(RULES)에서 가져온다", () => {
    expect(SYSTEM_PROMPT).toContain(`${RULES.minOutlineRatio * 100}%`);
    expect(SYSTEM_PROMPT).toContain(`${RULES.maxBlobRatio * 100}%`);
  });

  it("프롬프트의 색은 받은 팔레트 hex만 쓰라고 한다 (#22)", () => {
    expect(SYSTEM_PROMPT).toContain("받은 팔레트에 있는 hex만");
  });

  it("처방은 요약·다시 생성 프롬프트·피할 것·손볼 곳을 모두 요구한다", () => {
    expect(PRESCRIPTION_SCHEMA.required).toEqual(["summary", "prompt", "avoid", "fixes"]);
  });
});

describe("isPrescription (Claude 응답 모양 확인, PR #21 리뷰)", () => {
  const ok = { summary: "s", prompt: "p", avoid: "a", fixes: [{ where: "w", problem: "p", how: "h" }] };
  it("모양이 맞으면 참", () => expect(isPrescription(ok)).toBe(true));
  it.each([
    ["fixes 없음", { ...ok, fixes: undefined }],
    ["fixes 항목이 글자", { ...ok, fixes: ["지우세요"] }],
    ["prompt가 숫자", { ...ok, prompt: 1 }],
    ["null", null],
  ])("%s면 거짓", (_, v) => expect(isPrescription(v)).toBe(false));
});
