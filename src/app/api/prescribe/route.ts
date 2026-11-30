import { claudePrescriber } from "@/agent/claude.ts";
import { FatalError } from "@/agent/loop.ts";
import { isPrescription, validatePrescribeInput } from "@/agent/prescribe.ts";
import { db } from "@/db/client.ts";
import { allow } from "@/db/store.ts";
import { clientIp, NO_DB, readBody } from "../http.ts";

export const maxDuration = 120;

const MAX_BODY = 600_000; // 바이트. 키운 PNG(base64 400,000자) + 256×256 격자 코드
const PER_10MIN = 10; // Claude 비용이 든다

/** 교정·검사 결과를 받아 Claude가 다시 생성할 프롬프트와 손볼 곳을 돌려준다 */
export async function POST(req: Request) {
  const read = await readBody(req, MAX_BODY);
  if ("error" in read) return read.error;
  let body: unknown;
  try {
    body = JSON.parse(read.text);
  } catch {
    return Response.json({ error: "JSON 본문이 필요합니다", errors: ["JSON이 아니다"] }, { status: 400 });
  }
  const v = validatePrescribeInput(body);
  if (!v.ok) return Response.json({ error: "처방할 수 없는 내용입니다", errors: v.errors }, { status: 400 });

  if (!process.env.ANTHROPIC_API_KEY)
    return Response.json({ error: "서버에 ANTHROPIC_API_KEY가 설정되지 않았습니다. 로컬은 .env.local, 배포는 Vercel 환경 변수에 넣어 주세요" }, { status: 503 });
  const sql = db();
  if (!sql) return NO_DB();
  if (!(await allow(sql, `prescribe:${clientIp(req)}`, PER_10MIN, 10 * 60_000)))
    return Response.json({ error: "처방 요청이 너무 많습니다. 10분 뒤에 다시 해 주세요" }, { status: 429 });

  const RETRY = "AI 처방을 받지 못했습니다. 잠시 뒤에 다시 해 주세요";
  try {
    const p = await claudePrescriber()(v.input);
    if (!isPrescription(p)) return Response.json({ error: RETRY }, { status: 502 });
    return Response.json(p);
  } catch (e) {
    // FatalError 메시지는 우리가 쓴 고정 문구다. 그 밖의 원문(외부 API 오류)은 사용자에게 보이지 않는다
    return Response.json({ error: e instanceof FatalError ? e.message : RETRY }, { status: 502 });
  }
}
