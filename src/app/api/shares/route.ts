import { db } from "@/db/client.ts";
import { allow, saveShare } from "@/db/store.ts";
import { validateShare } from "@/share/validate.ts";
import { clientIp, NO_DB } from "../http.ts";

const MAX_BODY = 200_000; // 256×256 그림 + 팔레트가 넉넉히 들어가는 크기
const PER_10MIN = 20;

export async function POST(req: Request) {
  const text = await req.text();
  if (text.length > MAX_BODY) return Response.json({ error: `본문이 너무 큽니다 (${MAX_BODY.toLocaleString()}자 이하)` }, { status: 413 });
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return Response.json({ error: "JSON 본문이 필요합니다", errors: ["JSON이 아니다"] }, { status: 400 });
  }
  const v = validateShare(body);
  if (!v.ok) return Response.json({ error: "저장할 수 없는 내용입니다", errors: v.errors }, { status: 400 });

  const sql = db();
  if (!sql) return NO_DB();
  if (!(await allow(sql, `share:${clientIp(req)}`, PER_10MIN, 10 * 60_000)))
    return Response.json({ error: "저장 요청이 너무 많습니다. 10분 뒤에 다시 해 주세요" }, { status: 429 });

  const id = await saveShare(sql, v.kind, v.data);
  return Response.json({ id, url: `/s/${id}` }, { status: 201 });
}
