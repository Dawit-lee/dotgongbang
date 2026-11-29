import { claudeDesigner } from "@/agent/claude.ts";
import { PROMPT_LIMIT, runAgent } from "@/agent/loop.ts";

export const maxDuration = 300; // 3번 시도까지 기다린다

// 공개 주소라 누구나 API 비용을 쓸 수 있다. IP마다 10분에 5번까지.
// shortcut: 서버 인스턴스 메모리에만 세서 인스턴스끼리 공유하지 않는다. 공개 시연 뒤 남용이 보이면 KV 저장소로 옮긴다
const WINDOW_MS = 10 * 60 * 1000;
const PER_WINDOW = 5;
const hits = new Map<string, number[]>();
function allow(ip: string, now = Date.now()) {
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= PER_WINDOW) return false;
  hits.set(ip, [...recent, now]);
  return true;
}

export async function POST(req: Request) {
  const body: unknown = await req.json().catch(() => null);
  const raw = typeof body === "object" && body !== null && "prompt" in body ? body.prompt : undefined;
  const prompt = typeof raw === "string" ? raw.trim() : "";
  if (prompt.length < PROMPT_LIMIT.min || prompt.length > PROMPT_LIMIT.max)
    return Response.json({ error: `게임 설명은 ${PROMPT_LIMIT.min}~${PROMPT_LIMIT.max}자로 적어 주세요` }, { status: 400 });

  if (!process.env.ANTHROPIC_API_KEY)
    return Response.json({ error: "서버에 ANTHROPIC_API_KEY가 설정되지 않았습니다. 로컬은 .env.local, 배포는 Vercel 환경 변수에 넣어 주세요" }, { status: 503 });

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  if (!allow(ip)) return Response.json({ error: "요청이 너무 많습니다. 10분 뒤에 다시 해 주세요" }, { status: 429 });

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
