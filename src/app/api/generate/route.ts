import { claudeDesigner } from "@/agent/claude.ts";
import { PROMPT_LIMIT, runAgent } from "@/agent/loop.ts";
import { db } from "@/db/client.ts";
import { allow } from "@/db/store.ts";
import { clientIp, NO_DB, readBody } from "../http.ts";

export const maxDuration = 300; // 3번 시도까지 기다린다

// 공개 주소라 누구나 API 비용을 쓸 수 있다. IP마다 10분에 5번까지 (DB에 세서 서버 인스턴스끼리 공유한다)
const PER_10MIN = 5;

export async function POST(req: Request) {
  const read = await readBody(req, 10_000); // 설명은 200자까지라 넉넉하다
  if ("error" in read) return read.error;
  let body: unknown = null;
  try {
    body = JSON.parse(read.text);
  } catch {
    // 아래 길이 검사에서 400
  }
  const raw = typeof body === "object" && body !== null && "prompt" in body ? body.prompt : undefined;
  const prompt = typeof raw === "string" ? raw.trim() : "";
  if (prompt.length < PROMPT_LIMIT.min || prompt.length > PROMPT_LIMIT.max)
    return Response.json({ error: `게임 설명은 ${PROMPT_LIMIT.min}~${PROMPT_LIMIT.max}자로 적어 주세요` }, { status: 400 });

  if (!process.env.ANTHROPIC_API_KEY)
    return Response.json({ error: "서버에 ANTHROPIC_API_KEY가 설정되지 않았습니다. 로컬은 .env.local, 배포는 Vercel 환경 변수에 넣어 주세요" }, { status: 503 });

  const sql = db();
  if (!sql) return NO_DB();
  if (!(await allow(sql, `generate:${clientIp(req)}`, PER_10MIN, 10 * 60_000))) return Response.json({ error: "요청이 너무 많습니다. 10분 뒤에 다시 해 주세요" }, { status: 429 });

  // 진행 상황을 한 줄에 하나씩(NDJSON) 흘려보낸다
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (e: unknown) => {
        try {
          controller.enqueue(encoder.encode(JSON.stringify(e) + "\n"));
        } catch {
          // 사용자가 페이지를 떠나 연결이 닫혔다. 남은 기록은 버린다
        }
      };
      try {
        await runAgent(prompt, claudeDesigner(), send);
      } catch (e) {
        send({ type: "error", attempt: 0, message: e instanceof Error ? e.message : String(e) });
      }
      controller.close();
    },
  });
  return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" } });
}
