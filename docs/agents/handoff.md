# 인계

## 2026-11-29

### 한 일
- 공모전 브리핑, 주제를 **픽셀아트 게임 개발 에이전트(가제 도트공방)**로 정함.
- 기획서 `docs/기획서.md` 작성. 규칙 출처는 인생싸움, OnyxRift, MOlG, shrouding, EFSCPs, For The King 3 (기획서 2절 표).
- 프로젝트 셋업:
  - Next.js 16 (App Router, TS, Tailwind, src/), pnpm.
  - Vitest(`src/**/*.test.ts`), Playwright(`e2e/`, 첫 화면 스모크 테스트 1개).
  - 스크립트: `pnpm check`(lint + `next typegen && tsc` + vitest), `pnpm test:e2e`.
  - GitHub Actions `.github/workflows/ci.yml`: check → build → E2E.
  - 매트 포콕 셋업: `docs/agents/` 세 파일, `AGENTS.md`에 작업 규칙과 「## Agent skills」. `CLAUDE.md`는 `@AGENTS.md` 한 줄.
- 로컬 확인: `pnpm check`(빈 .next에서), `pnpm build`, `CI=1 pnpm test:e2e` 모두 통과.

### 정한 것
- 스택: Next.js 한 레포, LLM은 Claude API.
- 에이전트는 데이터(격자 코드 + 게임 스펙 JSON)만 만든다. 검사는 아트 → 애니메이션 → 봇 플레이 세 겹.
- 이슈 트래커: 로컬 마크다운(`.scratch/`) — 추천값(미확정). 공개 GitHub 레포를 만들면 GitHub Issues로 바꾸는 것을 검토.

### 남은 일
- (완료) 공개 레포 https://github.com/Dawit-lee/dotgongbang 생성, 첫 커밋 `656f22c` push, 첫 CI 통과 (1분 17초).
  - CI 경고: checkout·setup-node·pnpm action v4가 Node 20 대상이라 deprecated 경고가 뜬다. 지금은 통과하므로 나중에 새 버전으로 올린다.
- Vercel 연결과 첫 배포 (사용자가 Vercel 로그인 필요, `vercel` CLI 없음).
- (11-29 완료) 아트 검사 ① 1차: `src/pixel/` — `palette.ts`(시작용 16색, 미확정), `grid.ts`(파서·RGBA 렌더), `checkArt.ts`(크기·외곽선·단색 덩어리 = 불합격, 더블 픽셀·빛 방향·디더링·외톨이 = 경고), `cli.ts`(`pnpm check:art`). 테스트 14개. 첫 개선기록 `docs/개선기록/001`.
  - 빠진 것: 재기(계단) 검사(코드에 shortcut 주석), 색 수 검사(팔레트가 16색이라 지금은 의미 없음).
  - `package.json`에 `"type": "module"`, tsconfig에 `allowImportingTsExtensions` 추가(Node가 TS를 바로 실행하도록). `src/pixel` 안은 `.ts` 확장자로 import한다.
- (11-29 완료) MiniMax 디자인 기획서: `docs/기획서/dotgongbang-plan.html` → `도트공방_기획서_초안.pdf`(11쪽). 디자인 원본 `~/Downloads/DESIGN-minimax (2).md`(크루런 기획서와 같은 파일, 레포에는 넣지 않음). 다시 만들기 `node docs/기획서/render.mjs [캡처 폴더]`. 내용은 `docs/기획서.md`와 맞춰 둠.
- (11-29 완료) 애니메이션 검사 ②: `src/pixel/checkAnimation.ts`. 1번 프레임 기준으로 캔버스·발 기준선·가로 중심(평균 x)·몸 키 = 불합격, 새 색·반복 이음새 = 경고. 이음새는 "마지막→첫 차이 > 프레임 사이 최대 차이"로 판정. CLI는 파일 여러 개 + `--motion idle|run`. 테스트 22개.
- (11-29 완료) 첫 화면: `src/app/page.tsx`(MiniMax 토큰, 소개·핵심 4카드·에이전트 흐름 7단계, 검사 ①②만 「작동 중」), `src/components/CheckPlayground.tsx`(격자 코드 입력 → 그림·검사 결과, 견본 4개), `SpriteCanvas.tsx`(정수 배·최근접). E2E 6개. 미리보기 `.claude/launch.json`의 `dev`.
  - 정한 것: 아직 없는 기능은 화면에 「준비 중」으로 표시한다(된 것처럼 보이지 않게). 한국어 줄바꿈은 `word-break: keep-all`.
- (11-29 완료) 게임 스펙과 러너 엔진: `src/game/spec.ts`(`validateSpec`: LLM 출력 검증, 오류는 경로·범위·받은 값을 모두 모아 반환, 그림은 프레임별 줄 배열), `engine.ts`(320×180, 고정 틱 1/60초, mulberry32 시드를 상태에 들고 다님, 불투명 칸 hitbox, 등가속도 점프), 예시 `fixtures/cave-runner.json`(주인공·바위·수정, 그림 모두 아트 검사 통과). 테스트 38개. 개선기록 002(점프 3px 모자람).
  - 정한 것: 스펙의 그림은 프레임마다 줄(문자열) 배열로 받는다(LLM이 줄 단위로 쓰기 쉬움). 장애물은 바닥에만 둔다(MVP). 엔진은 화면에 아직 연결하지 않았다.
- (11-29 완료) 플레이 검사 ③: `src/game/play.ts` `checkPlay(game)` → `{issues, stats}`. 닿는가·건너가는가·봇 생존(시드 1~20 × 30초)·부딪히는가·너무 쉬운가·점수. 예시 스펙 40판 약 0.3초. 테스트 44개.
  - 정한 것: 봇이 자주 죽으면 "물리적으로 불가능"이 아니라 "사람에게 너무 어렵거나 불공평"으로 본다. 봇은 바로 앞 장애물 하나만 본다(코드에 shortcut 주석).
  - 테스트는 구현 뒤에 썼다(여러 스펙을 먼저 돌려 보고 기준을 정함). 기준 숫자는 `PLAY_RULES`.
- (11-29 완료) 엔진 화면 연결: `src/components/GamePlayer.tsx`(320×180을 들어가는 최대 정수 배로, 고정 틱 누적 루프, 게임 상태는 ref에 두어 다시 그려도 판이 초기화되지 않음, 스페이스·↑·화면 누르기). 첫 화면에 「예시 게임: 동굴 러너」와 플레이 검사 숫자(빌드할 때 `checkPlay`). 엔진 `restY`를 export해 그리기에도 씀. E2E 10개. 브라우저에서 시작·점프·게임 오버를 직접 확인.
  - 정한 것: 예시 게임도 에이전트가 만든 게임과 같은 관문(스펙 검증 → 플레이 검사)을 지나야 화면에 올린다. 판마다 시드를 1씩 바꿔 배치가 달라진다.
- (11-29 완료) 에이전트 루프: `src/agent/draft.ts`(LLM 초안 모양·JSON 스키마·시스템 프롬프트, 규칙 숫자는 LIMITS·팔레트에서), `loop.ts`(`runAgent`: 시도마다 스펙 → 그림 ①② → 플레이 ③, 떨어지면 `[그림] hero 1번 프레임: …`처럼 돌려주고 최대 3번, 앞 단계 불합격이면 뒤 단계 생략), `claude.ts`(claude-opus-5-5, json_schema 구조화 출력, 스트리밍, effort medium, `fallbacks: "default"`, 대화 이어 감), `src/app/api/generate/route.ts`(입력 2~200자 검사, IP마다 10분 5번 메모리 제한, NDJSON 스트림), `src/components/AgentStudio.tsx`(입력·예시·기록·게임). 테스트 56개, E2E 13개(가짜 /api/generate).
  - 정한 것: Managed Agents가 아니라 Messages API. 루프와 검사를 우리 코드가 쥐는 워크플로라서. zod는 넣지 않고 JSON 스키마를 직접 씀.
  - 지금은 러너 장르만 만든다. "건물쌓기"처럼 다른 장르를 적어도 러너로 만든다(시스템 프롬프트가 러너로 고정).
  - 사용자가 키 없이 직접 눌러 봤더니 영어 SDK 오류가 3번 반복됐다 → 키가 없으면 서버가 503과 한국어 안내를 바로 돌려주고, 틀린 키·권한·잘못된 요청은 `FatalError`로 재시도 없이 끝내게 고침(테스트 2개 추가, 58개).
  - 확인 못 한 것: 실제 Claude 호출. 이 컴퓨터에 API 키도 `ant` 로그인도 없다. 시스템 프롬프트 품질과 비용·시간은 키를 받은 뒤 재야 한다.
  - 위험: 요청 제한이 서버 인스턴스 메모리라 배포 환경에서는 약하다(코드에 shortcut 주석). Console에서 지출 한도를 걸어 두는 게 안전하다. Vercel 무료 요금제는 함수 실행 시간 제한이 있어 3번 시도가 끊길 수 있다(`maxDuration = 300`).
  - 개발 중 SDK를 설치하면 개발 서버 캐시가 꼬여 `/`가 에러를 낸다. `.next`를 지우고 서버를 다시 켜면 된다.
- 다음: API 키를 받아 실제로 몇 판 돌려 보고 프롬프트·기준 숫자 조정. README, 배포 주소, 구동 영상.
- 사용자가 Vercel 인증까지 함(11-29). Import → Deploy 뒤 주소를 받아 README에 넣는다.
- LLM이 16×16 격자 코드를 얼마나 잘 그리는지 몇 장 시험. `ANTHROPIC_API_KEY`는 사용자가 `.env.local`에 넣는다.
- 정할 것: 팔레트, 서비스 이름.

### 커밋 안 한 파일
- 검사기 작업은 커밋 `6d10887`로 push, CI 통과.
- 기획서는 `f83f4f4`로 push.
- 애니메이션 검사 ②는 `91c1efd`로 push.
- 첫 화면은 `44539ba`로 push.
- 엔진 작업은 `1ac8b33`으로 push.
- 플레이 검사 ③은 `c482662`로 push.
- 게임 화면 연결은 `322dbb7`로 push.
- 에이전트 루프도 커밋해 push함. 커밋 안 한 파일 없음.
- 알아 둘 것: 미리보기 서버(3000)가 켜져 있으면 `CI=1 pnpm test:e2e`는 포트 충돌로 실패한다. 그때는 `pnpm test:e2e`로 돌린다.
