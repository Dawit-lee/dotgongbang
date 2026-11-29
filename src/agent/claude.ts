import Anthropic from "@anthropic-ai/sdk";
import { DRAFT_SCHEMA, SYSTEM_PROMPT } from "./draft.ts";
import { FatalError, type Designer } from "./loop.ts";

export const MODEL = "claude-opus-5-5";

/**
 * Claude 디자이너. 한 게임을 만드는 동안 대화를 이어 가서, 검사 결과를 받으면 앞 초안을 고친다.
 * - 구조화 출력(json_schema)으로 초안 모양을 보장하고, 숫자 범위·그림 규칙은 우리 검사기가 본다.
 * - 거절되면 서버 쪽 대체 모델로 이어서 받는다(fallbacks: "default").
 * - 응답이 길 수 있어 스트리밍으로 받는다(HTTP 시간 초과 방지).
 */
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
      .catch((e: unknown) => {
        // 키·권한·요청 모양 문제는 다시 물어도 같다
        if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError)
          throw new FatalError("API 키가 틀렸거나 이 모델을 쓸 권한이 없습니다");
        if (e instanceof Anthropic.BadRequestError) throw new FatalError(`요청이 거부됐습니다: ${e.message}`);
        throw e; // 429·5xx·연결 오류는 SDK가 이미 재시도했다. 루프가 한 번 더 묻는다
      });
    onUsage?.(res.usage);
    // 생각 블록까지 그대로 돌려줘야 다음 턴에 이어진다
    messages.push({ role: "assistant", content: res.content });
    if (res.stop_reason === "refusal") throw new Error("모델이 요청을 거절했다");
    if (res.stop_reason === "max_tokens") throw new Error("응답이 max_tokens에서 잘렸다");
    const json = res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    return JSON.parse(json);
  };
}
