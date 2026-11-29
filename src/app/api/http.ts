// API 라우트가 같이 쓰는 응답·요청 도우미
export const NO_DB = () =>
  Response.json({ error: "서버에 저장소(DATABASE_URL)가 설정되지 않았습니다. 로컬은 pnpm db:up 뒤 .env.local, 배포는 Vercel 환경 변수에 넣어 주세요" }, { status: 503 });

/** Vercel은 x-forwarded-for 첫 값이 실제 접속 IP다 */
export const clientIp = (req: Request) => req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
