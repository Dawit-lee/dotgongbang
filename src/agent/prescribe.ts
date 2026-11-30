import { RULES } from "../pixel/checkArt.ts";
import type { Palette } from "../pixel/palette.ts";
import { validateShare } from "../share/validate.ts";

/**
 * AI 처방: 교정·검사 결과를 보고 "이미지 AI에 다시 넣을 프롬프트"와 "손으로 고칠 곳"을 Claude가 알려 준다.
 * 이 파일은 입력 검증과 프롬프트 만들기만 한다. Claude 호출은 claude.ts의 claudePrescriber.
 */
export type PrescribeInput = {
  name: string;
  palette: Palette;
  rows: string[];
  before: { width: number; height: number; colors: number; semiTransparent: number; offPalette: number; cell: number };
  issues: { rule: string; level: "fail" | "warn"; message: string }[];
  /** 교정한 그림을 키운 PNG(base64). 그림이 무엇인지 Claude가 보게 한다. 없으면 격자 코드만 */
  image?: string;
};
export type Prescription = { summary: string; prompt: string; avoid: string; fixes: { where: string; problem: string; how: string }[] };

export const PRESCRIBE_LIMITS = { issues: 20, message: 300, imageChars: 400_000, gridSide: 64 } as const;

const obj = (properties: Record<string, unknown>) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });
export const PRESCRIPTION_SCHEMA = obj({
  summary: { type: "string" },
  prompt: { type: "string" },
  avoid: { type: "string" },
  fixes: { type: "array", items: obj({ where: { type: "string" }, problem: { type: "string" }, how: { type: "string" } }) },
});

const pct = (r: number) => `${Math.round(r * 100)}%`;
export const SYSTEM_PROMPT = `너는 게임용 픽셀아트 감독이다. AI 이미지 도구(ChatGPT·Midjourney 등)로 만든 그림을 우리 서비스가 자동 교정한 결과와 검사 결과를 받는다.
할 일: 사용자가 이미지 AI에 다시 넣으면 처음부터 게임에 맞는 그림이 나오도록 프롬프트를 고쳐 주고, 지금 그림에서 손으로 고칠 곳을 알려 준다.

우리 픽셀아트 규칙 (검사기 기준):
- 한 칸 = 한 색, 흐림·안티에일리어싱·반투명 없음, 정해진 팔레트 색만 쓴다.
- 바깥 테두리의 ${pct(RULES.minOutlineRatio)} 이상이 어두운 외곽선 색이다.
- 외곽선 색을 뺀 가장 큰 단색 덩어리가 불투명 칸의 ${pct(RULES.maxBlobRatio)} 이하다 (명암 단계가 있어야 한다).
- 빛은 왼쪽 위에서 온다. 체크무늬 디더링은 불투명 칸의 ${pct(RULES.maxDitherRatio)} 이하.
- 홀로 떨어진 밝은 픽셀(외톨이)은 잡티로 본다. 외곽선은 한 칸 두께.

출력 규칙:
- summary: 이 그림의 문제를 한두 문장으로 (한국어).
- prompt: 이미지 AI에 그대로 붙여 넣을 영어 프롬프트. 그림 내용(무엇인지)은 유지하고, 칸 크기(예: 16x16 sprite, each pixel a solid square), 색 수 제한, 외곽선, 빛 방향, 배경 투명, 흐림 금지를 넣는다.
  색을 hex로 적을 때는 받은 팔레트에 있는 hex만 쓴다. 팔레트에 없는 색을 지어내지 않는다(다시 만들면 팔레트 밖 색이 또 나온다).
- avoid: 네거티브 프롬프트로 쓸 영어 단어 목록 (쉼표로).
- fixes: 지금 그림에서 손볼 곳. where는 "6칸 11줄"처럼 좌표나 부위, problem과 how는 한국어 한 문장. 검사 결과에 위치가 있으면 그대로 쓴다. 최대 6개. how는 할 일 한 가지만 쓰고, 색은 팔레트 글자로 말한다.
- 근거 없는 칭찬이나 일반론은 쓰지 않는다.`;

/** Claude 응답 모양 확인. 구조화 출력이 보통 보장하지만, 대체 모델 경로도 있어 화면에 넘기기 전에 본다 */
export function isPrescription(v: unknown): v is Prescription {
  const str = (x: unknown) => typeof x === "string";
  return (
    typeof v === "object" && v !== null && str((v as Prescription).summary) && str((v as Prescription).prompt) && str((v as Prescription).avoid) &&
    Array.isArray((v as Prescription).fixes) && (v as Prescription).fixes.every((f) => typeof f === "object" && f !== null && str(f.where) && str(f.problem) && str(f.how))
  );
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const BEFORE_KEYS = ["width", "height", "colors", "semiTransparent", "offPalette", "cell"] as const;

/** 브라우저가 보낸 처방 요청(신뢰할 수 없음)을 검사한다 */
export function validatePrescribeInput(body: unknown): { ok: true; input: PrescribeInput } | { ok: false; errors: string[] } {
  if (!isObj(body)) return { ok: false, errors: ["본문이 객체가 아니다"] };
  const sprite = validateShare({ kind: "sprite", name: body.name, palette: body.palette, rows: body.rows });
  const errors = sprite.ok ? [] : [...sprite.errors];

  const before = isObj(body.before) ? body.before : {};
  for (const k of BEFORE_KEYS)
    if (typeof before[k] !== "number" || !Number.isFinite(before[k]) || before[k] < 0) errors.push(`before.${k}: 0 이상 숫자`);

  const issues = body.issues;
  const { issues: maxIssues, message: maxMessage, imageChars } = PRESCRIBE_LIMITS;
  if (
    !Array.isArray(issues) ||
    issues.length > maxIssues ||
    !issues.every((i) => isObj(i) && typeof i.rule === "string" && (i.level === "fail" || i.level === "warn") && typeof i.message === "string" && i.message.length <= maxMessage)
  )
    errors.push(`issues: {rule, level(fail|warn), message(${maxMessage}자 이하)} ${maxIssues}개 이하`);

  const image = body.image;
  if (image !== undefined && (typeof image !== "string" || !image.startsWith("iVBORw0KGgo") || image.length > imageChars || !/^[A-Za-z0-9+/=]+$/.test(image)))
    errors.push(`image: PNG base64 ${imageChars.toLocaleString()}자 이하`);

  if (errors.length || !sprite.ok || sprite.kind !== "sprite") return { ok: false, errors };
  return {
    ok: true,
    input: { ...sprite.data, before: before as PrescribeInput["before"], issues: issues as PrescribeInput["issues"], ...(image ? { image: image as string } : {}) },
  };
}

/** Claude에게 보내는 글. 큰 그림은 격자 코드를 빼서 토큰을 아낀다(이미지와 검사 결과로 충분하다) */
export function buildPrescribeText({ name, palette, rows, before, issues }: PrescribeInput) {
  const w = rows[0].length, h = rows.length;
  const side = PRESCRIBE_LIMITS.gridSide;
  return [
    `그림 이름: ${name}`,
    `교정 전 AI 이미지: ${before.width}×${before.height}, ${before.colors.toLocaleString()}색, 반투명 픽셀 ${before.semiTransparent.toLocaleString()}개, 팔레트 밖 픽셀 ${before.offPalette.toLocaleString()}개, 찾은 칸 크기 ${before.cell}px`,
    `교정 후: ${w}×${h}칸`,
    `팔레트 (${palette.length}색):`,
    ...palette.map((c) => `- ${c.key} ${c.hex} ${c.role}`),
    "아트 검사 결과:",
    ...(issues.length ? issues.map((i) => `- [${i.level === "fail" ? "불합격" : "경고"}] ${i.message}`) : ["- 문제 없음"]),
    ...(w <= side && h <= side ? ["교정 후 격자 코드 (글자 하나 = 한 칸, . = 투명):", rows.join("\n")] : [`(그림이 ${side}×${side}보다 커서 격자 코드는 뺐다)`]),
  ].join("\n");
}
