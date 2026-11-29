// API 라우트가 같이 쓰는 응답·요청 도우미
export const NO_DB = () =>
  Response.json({ error: "서버에 저장소(DATABASE_URL)가 설정되지 않았습니다. 로컬은 pnpm db:up 뒤 .env.local, 배포는 Vercel 환경 변수에 넣어 주세요" }, { status: 503 });

/** 요청 제한에 쓰는 접속 IP. x-forwarded-for는 클라이언트가 지어 보낼 수 있어 쓰지 않는다
 * shortcut: x-real-ip는 Vercel이 덮어쓰는 값이라 믿는다. 다른 곳에 직접 띄우면 앞단 프록시가 이 헤더를 덮어써야 한다 */
export const clientIp = (req: Request) => req.headers.get("x-real-ip")?.trim() || "local";

const TOO_BIG = (max: number) => Response.json({ error: `본문이 너무 큽니다 (${max.toLocaleString()}바이트 이하)` }, { status: 413 });

/** 본문을 max바이트(UTF-8)까지만 읽는다. 넘으면 413 응답을 돌려준다 */
export async function readBody(req: Request, max: number): Promise<{ text: string } | { error: Response }> {
  if (Number(req.headers.get("content-length") ?? 0) > max) return { error: TOO_BIG(max) };
  const reader = req.body?.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const r = await reader?.read();
    if (!r || r.done) break;
    size += r.value.byteLength;
    if (size > max) {
      await reader!.cancel();
      return { error: TOO_BIG(max) };
    }
    chunks.push(r.value);
  }
  return { text: new TextDecoder().decode(Buffer.concat(chunks)) };
}
