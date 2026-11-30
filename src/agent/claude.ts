import Anthropic from "@anthropic-ai/sdk";
import { DRAFT_SCHEMA, SYSTEM_PROMPT } from "./draft.ts";
import { FatalError, type Designer } from "./loop.ts";
import { buildPrescribeText, PRESCRIPTION_SCHEMA, SYSTEM_PROMPT as PRESCRIBE_PROMPT, type PrescribeInput, type Prescription } from "./prescribe.ts";

export const MODEL = "claude-opus-5-5";

/**
 * Claude 디자이너. 한 게임을 만드는 동안 대화를 이어 가서, 검사 결과를 받으면 앞 초안을 고친다.
 * - 구조화 출력(json_schema)으로 초안 모양을 보장하고, 숫자 범위·그림 규칙은 우리 검사기가 본다.
 * - 거절되면 서버 쪽 대체 모델로 이어서 받는다(fallbacks: "default").
 * - 응답이 길 수 있어 스트리밍으로 받는다(HTTP 시간 초과 방지).
 */
// 키·권한·요청 모양 문제는 다시 물어도 같다. 429·5xx·연결 오류는 SDK가 이미 재시도했다
function fatal(e: unknown): never {
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError)
    throw new FatalError("API 키가 틀렸거나 이 모델을 쓸 권한이 없습니다");
  if (e instanceof Anthropic.BadRequestError) {
    console.error("Claude 요청 거부:", e.message); // 원문(모델·요청 구조)은 서버 로그에만 남긴다
    throw new FatalError("Claude가 요청을 거부했습니다. 다른 그림이나 설명으로 다시 해 주세요");
  }
  throw e;
}

export function claudeDesigner(client = new Anthropic(), onUsage?: (u: Anthropic.Beta.BetaUsage) => void): Designer {
  const messages: Anthropic.Beta.BetaMessageParam[] = [];
  return async (text) => {
    messages.push({ role: "user", content: text });
    const res = await client.beta.messages
      .stream({
        model: MODEL,
        max_tokens: 32000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
        output_config: { effort: "medium", format: { type: "json_schema", schema: DRAFT_SCHEMA } },
        messages,
      })
      .finalMessage()
      .catch(fatal);
    onUsage?.(res.usage);
    // 생각 블록까지 그대로 돌려줘야 다음 턴에 이어진다
    messages.push({ role: "assistant", content: res.content });
    if (res.stop_reason === "refusal") throw new Error("모델이 요청을 거절했다");
    if (res.stop_reason === "max_tokens") throw new Error("응답이 max_tokens에서 잘렸다");
    const json = res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    return JSON.parse(json);
  };
}

/** AI 처방: 교정한 그림(이미지가 있으면 같이)과 검사 결과를 보고 다시 생성할 프롬프트·손볼 곳을 받는다. 한 번 묻고 끝 */
export function claudePrescriber(client = new Anthropic()) {
  return async (input: PrescribeInput): Promise<Prescription> => {
    const content: Anthropic.Beta.BetaContentBlockParam[] = [
      ...(input.image ? [{ type: "image" as const, source: { type: "base64" as const, media_type: "image/png" as const, data: input.image } }] : []),
      { type: "text", text: buildPrescribeText(input) },
    ];
    const res = await client.beta.messages
      .stream({
        model: MODEL,
        max_tokens: 8000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        system: [{ type: "text", text: PRESCRIBE_PROMPT, cache_control: { type: "ephemeral" } }],
        output_config: { effort: "low", format: { type: "json_schema", schema: PRESCRIPTION_SCHEMA } },
        messages: [{ role: "user", content }],
      })
      .finalMessage()
      .catch(fatal);
    if (res.stop_reason === "refusal") throw new FatalError("AI가 이 그림의 처방을 거절했습니다");
    if (res.stop_reason === "max_tokens") throw new Error("응답이 max_tokens에서 잘렸다");
    return JSON.parse(res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join(""));
  };
}
