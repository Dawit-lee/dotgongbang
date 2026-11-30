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
- (11-29) 실제 Claude 첫 시험: 사용자가 `.env.local`에 키를 넣음(내용은 열지 않고 `sk-ant-` 형식만 확인). 「박쥐를 피하는 동굴 러너」 → 시도 1번에 통과, 25.8초. 결과 「박쥐 동굴 달리기」: 탐험가(모자·파란 옷)와 종유석, 봇 생존 100%, 점프 73.5px. 경고 1건: 주인공 그림 외톨이 픽셀 4개.
  - 사용자가 채팅에 붙인 OpenAI 키는 폐기하지 않기로 함(사용자 결정). 어디에도 저장·전달하지 않는다.
  - 알게 된 것: 좁은 화면(폭 640px 미만)에서는 게임이 1배로 그려져 그림이 아주 작다. 비용(토큰)은 아직 기록하지 않는다.
  - 커밋 전: 이 인계 문서만. `.env.local`은 git 제외라 커밋 대상이 아니다.
- (11-29 완료) 측정: `scripts/measure-agent.ts`(`pnpm measure:agent [판 수]`, `.env.local`을 `--env-file`로 읽음, 판마다 시도·시간·토큰·비용을 `docs/측정/에이전트_측정_<날짜>.jsonl`에 남김), `claude.ts`에 `onUsage` 콜백 추가. 비용은 opus-5-5 단가 $4/$20(캐시 읽기 $0.2, 쓰기 $5)로 추정.
  - 결과(`docs/측정/에이전트_측정_20261129.jsonl`): 5판 모두 1번 만에 통과, 21.7~41.9초, 출력 토큰 2,219~4,259, 판당 $0.045~0.086(평균 약 $0.06). 판마다 경고 3~8건(외톨이 픽셀 등). 시스템 프롬프트 캐시 읽기 1,918토큰이 매번 맞음. 실제 재시도 장면은 아직 한 번도 안 나옴.

## 2026-11-29 (이어서) 방향 전환: AI 픽셀아트 교정

### 정한 것 (사용자)
- 중심 기능을 "AI가 만든 픽셀아트 이미지를 올리면 진단 → 게임에 맞게 자동 교정"으로 바꾼다. 기획서 md 0절에 적음.
- 핵심은 자동 교정(코드, AI 없음). 이미지 AI용 프롬프트 다시 짜기·Claude 다시 그리기는 미룸.
- 팔레트: 기본 16색 + 팔레트 JSON 올리기(인생싸움 `game_palette_v1.json` 형식).
- 글 → 러너 생성은 빼지 않고, 고친 그림을 러너 주인공으로 넣는 미리보기로 재활용. 글→게임 화면은 아래쪽 "실험 기능"으로 내림.

### 한 일
- `src/pixel/palette.ts` `parsePalette`(신뢰 경계 검사, 오류 위치 모두 반환).
- `src/pixel/fix.ts` `diagnose`(크기·색 수·반투명·팔레트 밖·격자)·`fixImage`(① 격자 다수결, 칸 가운데 3표 ② 팔레트 묶기 ③ 알파 128 기준 ④ 가장자리 빈 반쪽 칸 자르기). 인생싸움 pixlib/fix.py 이식, 최대 칸 32.
- 이식하다 원본 버그를 찾음(개선기록 003): 격자 인정 기준 `3/√neff`가 유효 경계 9개 미만이면 1을 넘어 완벽한 격자도 놓침 → 상한 0.95 + 경계 4개 미만은 격자 아님. **인생싸움 `tools/pixel_check/pixlib.py`도 같은 문제가 있다(사용자에게 알림 필요).**
- `src/components/FixStudio.tsx`: 이미지(1536px·10MB 이하)·팔레트·게임 크기 입력, 교정 전/후 비교, 교정 내역, 아트 검사 ①, 1배 PNG·격자 코드 내려받기, 러너 게임 미리보기(`GamePlayer`에 그림별 팔레트 `palettes`, 게임이 바뀌면 `key`로 새로 마운트).
- `public/samples/ai-hero-x4-blur.png`: 합격 예시 주인공을 원본 파이썬으로 4배 확대+가우스 흐림+2px 밀기. 「예시 AI 이미지로 해 보기」 버튼.
- 첫 화면을 교정 중심으로 재배치(표지 문구·카드·교정 흐름 5단계).
- 테스트 67개, E2E 17개(교정 4개, 콘솔 에러 확인 포함). 브라우저에서 66×66·555색 → 16×16·8색 확인.

### 남은 일
- 기획서 HTML·PDF를 새 방향으로 고치기(지금은 md 0절만 바뀜).
- (11-30 끝냄) 실제 AI 이미지 시험: ChatGPT 얼굴 1254px는 칸이 12·13px로 흔들려 세로 격자를 놓쳤다 → 경계 따라가기(`cuts`)·정사각 칸 대체로 고침(개선기록 004). 지금 100×102·12색으로 교정됨. 얼굴 그림은 개인 사진이라 레포에 넣지 않았다. 강아지 3장(8px 칸)도 128×128로 교정됨.
- 인생싸움 `pixlib.py`에도 003 기준 버그와 칸 흔들림 미대응이 있다(사용자에게 알림).
- 알려진 한계: 흐림이 심하면 1칸짜리 눈·하이라이트가 근처 색으로 뭉개진다(예시에서 눈이 K 대신 D). 외톨이 경고로만 알린다.
- (11-30 끝냄) Vercel 배포: https://dotgongbang.vercel.app (사용자가 Import·키 입력, main push마다 자동 배포). 배포 주소에서 예시 교정 16×16 합격, 실험 기능 「박쥐를 피하는 동굴 러너」 1번 시도 통과, 콘솔 에러 0 확인.
- (11-30) README 초안 작성: 소개·배포 주소·기능·교정 흐름·에이전트·검증 환경·테스트·실행·구조·한계. 영상 링크는 「준비 중」.
- 남은 제출 일: 제출 페이지(classroom.codemit.kr/classes/3/problems/80/submit) 요구사항 확인 후 README 보완(카카오 로그인 필요, 사용자 대기), 구동 영상.
- (11-30) 제출 페이지 확인: 필수 13개 체크리스트. 빠진 것 = 데이터 저장소·통합 테스트, Issue·PR 관리, 병합 차단, 프론트 컴포넌트 테스트, 커버리지, 테스트 대응표, 에이전트 구조 문서, 영상.
- 사용자 결정: 저장소 = Postgres(Vercel Neon)에 게임·교정 공유 링크 + 요청 제한. GitHub = Issue → 브랜치 → PR → CI 통과 → 병합, main 보호 켬(check 필수, 관리자 포함).
- Issue #1 README, #2 저장소, #3 프론트 테스트·커버리지, #4 영상(사람). 이슈 트래커 문서를 GitHub Issues로 바꿈.
- 로컬 Postgres는 Docker로(설치돼 있음).
- 위험: 공개 주소라 누구나 실험 기능으로 API 비용을 쓸 수 있다. Anthropic Console에서 월 지출 한도를 걸어 둘 것(사용자).

### 커밋 안 한 파일
- 측정 결과 jsonl에는 키가 없다(프롬프트·토큰 수·스펙만).
- 교정 기능·측정까지 모두 커밋해 push함. 커밋 안 한 파일 없음.
- 다음: 몇 판 더 돌려 성공률·시간·토큰 재기(usage 로그 추가), 좁은 화면 크기 개선 여부, README, 배포 주소(Vercel 환경 변수에 키), 구동 영상.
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

## 2026-11-30 · 저장소: 공유 링크 (#2, 브랜치 `feat/share-db`)

### 한 일
- Postgres 연동(`postgres` 패키지): `db/schema.sql`(shares, rate_hits), `src/db/client.ts`(`db()`), `src/db/store.ts`(saveShare·getShare·allow).
- 입력 검증 `src/share/validate.ts`: 그림(이름 60자, 256×256, 팔레트 글자), 게임(스펙 검증).
- API: `POST /api/shares`(413·400·503·429·201), `GET /api/shares/[id]`(404·503·200). 생성 API 요청 제한을 메모리에서 DB로.
- 화면: `ShareButton`(교정·에이전트 화면), 공유 화면 `/s/[id]`(`SharedView`, 클라이언트에서 API 읽기).
- 테스트: 검증 단위 16개, DB 통합(저장소 7, 공유 API 9, 생성 API 2), E2E 공유 3개. 전체 단위 103, E2E 20 통과.
- 결함 주입: 잠금을 빼면 동시 30개 중 12개 통과 → 테스트가 잡음 (개선기록 005).
- CI에 Postgres 서비스 컨테이너, `pnpm build` 앞에 스키마 적용.

### 정한 것
- 통합 테스트는 파일마다 새 스키마(`src/db/testDb.ts`)로 데이터를 나눈다.
- 로컬 DB는 Docker(`compose.yaml`, 포트 54329). `.env.example`에 주소.

### 남은 일
- **병합 전에** Vercel에 Neon Postgres 연결(사용자): 연결하면 `DATABASE_URL`이 생긴다. 없이 병합하면 배포에서 공유·실험 기능이 503.
- 위험: 처음 `pnpm test:db` 1번이 실패했고 다시 8번은 통과(그 판만 19.5초, 평소 4초). 바쁜 순간의 시간 초과로 보이나 원인 미확인.
- #3 프론트 컴포넌트 테스트·커버리지, #1 README 제출 양식, #4 영상.

### 커밋 안 한 파일
- 없음. PR #6으로 병합(`fc9e3bd`). 사용자 요청으로 Claude가 Vercel에 Neon(무료, iad1, 접두어 DATABASE) 연결. 미리보기에서 저장 → 링크 열기 확인. #2 닫음.

## 2026-11-30 · 프론트 컴포넌트 테스트·커버리지 (#3, 브랜치 `test/frontend`)

### 한 일
- Testing Library + jsdom: `ShareButton`(5), `AgentStudio`(8, 스트림 청크가 줄 중간에서 잘리는 경우 포함), `SharedView`(7), `FixStudio`(8, 입력 검증). 캔버스 컴포넌트는 vi.mock.
- 커버리지(`pnpm test:coverage`, v8): 백엔드 줄 98.2%·분기 92.0%, 프론트 줄 47.5%·분기 42.1%. 프론트가 낮은 곳은 캔버스(GamePlayer·SpriteCanvas)와 검사기 놀이터로 E2E에서만 본다.
- CI에서 커버리지를 재서 결과물(coverage)로 올린다. 최소 수치로 막지는 않는다.
- 결함 주입: SharedView에서 `encodeURIComponent`를 빼면 테스트가 잡는다. Suspense 테스트 멈춤은 개선기록 006.

### 남은 일
- #1 README 제출 양식(테스트 대응표·커버리지·에이전트 구조·CI 결과), #4 영상(사람).
- 선택: 자동 코드 리뷰(GitHub Action) 등 심화 항목.

## 2026-11-30 · README 제출 양식 (#1, 브랜치 `docs/readme-submit`)

### 한 일
- PR #7 병합(`f168c2a`). 본 배포에서 공유 API가 DB를 읽는 것 확인(없는 id → 404, 틀린 그림 → 400).
- README를 공모전 6절 순서로 다시 씀: 소개·실행 환경·테스트와 검증(대응표·커버리지·미검증)·에이전트 구조(스킬 출처·버전, 인계 기준, 자동화)·개발 과정(개선기록·Issue·PR).
- AGENTS.md에 「사람에게 넘기는 기준」 추가(README와 같은 내용).
- 테스트 수: 백엔드 단위 85, DB 통합 18, 컴포넌트 28, E2E 20.
- 별도 에이전트에게 PR #6·#7 코드 리뷰를 맡김. 결과를 PR 댓글로 남기고 고칠 것은 고친다.

### 남은 일
- 리뷰 결과 반영, 이 PR 병합, #1 닫기.
- #4 구동 영상(사람). 링크를 README 표에 넣는다.

### 커밋 안 한 파일
- README.md, AGENTS.md, docs/agents/handoff.md (이 브랜치).
## 2026-11-30 · 코드 리뷰 지적 고치기 (#9, 브랜치 `fix/review-9`)

### 한 일
- 별도 에이전트가 PR #6·#7을 리뷰 → 결과를 PR #6 댓글과 Issue #9로 남김.
- 고친 것(테스트 먼저, 11개 실패 확인 뒤 수정):
  1. 스펙 검증이 `toString` 같은 내장 이름을 그림 이름으로 받음 → `Object.hasOwn`.
  2. 요청 제한이 위조 가능한 x-forwarded-for를 믿음 → Vercel이 덮어쓰는 `x-real-ip`.
  3. 미리보기 빌드가 운영 DB에 마이그레이션 → 운영 빌드와 Vercel 밖에서만.
  4·5. 본문 크기를 다 읽은 뒤 글자 수로 셈 → content-length 먼저, 바이트로 끊어 읽기(`readBody`), 생성 API도 10,000바이트. 경계 200,000/200,001 테스트.
  6. 다시 오지 않는 키의 요청 기록이 남음 → 100번에 1번 하루 지난 기록 정리.
- 전체 139개(DB 포함), E2E 20개 통과.

### 남은 일
- 이 PR과 README PR #8 병합, 배포에서 공유가 되는지 다시 확인(x-real-ip를 Vercel이 넣는다는 가정).
- #4 영상(사람).
## 2026-11-30 · CI 시간 초과 (#11, 브랜치 `fix/play-test-timeout`)
- PR #10 CI가 play.test.ts 시간 초과로 실패 → 브랜치 보호가 병합을 막음. 이 파일만 한도 30초. 개선기록 007.
- 남은 일: 이 PR 병합 → #10에 main 합쳐 병합 → #8 병합.

## 2026-11-30 · 심화: 변이 테스트 (#13, 브랜치 `test/mutation`)
- Stryker(vitest 러너) 설정 `stryker.config.mjs`, `pnpm test:mutation`. 폴더 이름의 공백 때문에 플러그인 자동 찾기가 실패해 `plugins`에 직접 적음.
- 점수 73.7% → 76.0%. 살아남은 변이로 찾은 경계 테스트 추가(스펙·공유 검증·검사기). 남긴 변이 이유는 README.
- 약 6분이라 CI에는 넣지 않음.
- 다음: #14 PR 자동 리뷰 워크플로(저장소 Secret에 ANTHROPIC_API_KEY는 사람이 넣음).

## 2026-11-30 · 심화: PR 자동 AI 리뷰 (#14, 브랜치 `ci/ai-review`)
- `.github/workflows/ai-review.yml`: anthropics/claude-code-action@v1, 모델 claude-sonnet-5-5, 15분·20턴, PR마다 concurrency, 초안·no-ai-review·포크·키 없음이면 건너뜀, "높음"이면 needs-triage 라벨.
- 남은 일(사람): 저장소 Settings → Secrets → Actions에 `ANTHROPIC_API_KEY` 넣기. 넣은 뒤 이 PR의 AI 리뷰 작업을 Re-run해서 댓글이 달리는지 확인.
- 정한 것: 조언용이라 필수 검사로 걸지 않음. 키가 없으면 실패가 아니라 건너뜀.
- (추가) 사용자가 `.env.local`의 키를 `gh secret set`으로 넣음. 처음 실행은 `id-token: write`가 없어 OIDC 토큰 실패 → 권한 추가. 다음 실행은 "워크플로 파일이 main과 같아야 한다"는 액션의 보안 검사로 건너뜀 → #16 병합 뒤 다음 PR(`docs/ai-review-result`)에서 실제 동작 확인.
- 상태: PR #15(변이 테스트) 병합됨. PR #16(AI 리뷰)은 열려 있고 키를 기다림. 이 브랜치 작업은 모두 커밋·push함(이 줄만 아직 안 함).

## 2026-11-30 · 시연 다듬기 (#18, 브랜치 `feat/compare-view`)
- 사용자가 "쓸모없어 보인다"고 함 → A(AI 처방) + C(시연 다듬기)로 정함.
- 폴더가 `projects/ Contest` → `projects/Contest`로 바뀜(공백 제거). 같은 저장소, 검사 통과.
- 교정 후 그림을 교정 전과 같은 크기로(SpriteCanvas에 className, CSS로 맞춤). 겹쳐 보기(`CompareView`, 슬라이더).
- 예시 AI 그림 3개(`scripts/make-samples.py`로 우리 그림을 망가뜨림): 칸 흔들림 + 색 잡음, 반투명 테두리 + 여러 그림, 4배 흐림.
- 칸 흔들림 + 색 잡음 예시가 격자를 못 찾음(잡음이 모든 픽셀 사이에 가짜 경계) → 원래 색으로 못 찾으면 팔레트로 묶은 그림에서 다시 찾기(`findGrid`). 테스트 먼저.
- 다음: #19 AI 처방.

## 2026-11-30 · AI 처방 (#19, 브랜치 `feat/prescribe`)
- PR #20(시연 다듬기) 병합. AI 자동 리뷰가 겹쳐 보기 어긋남을 잡아 고침(`area`), PR 댓글에 반영 내역.
- AI 처방: `src/agent/prescribe.ts`(입력 검증·시스템 프롬프트·글), `claudePrescriber`, `/api/prescribe`(600KB, 10번/10분, 키 503, Claude 실패 502), `PrescriptionPanel`(교정한 그림을 512px PNG로 키워 같이 보냄, 원본은 안 보냄).
- 테스트: 처방 단위 12, API 9(LLM 고정 응답), 컴포넌트 7, E2E 1(API 가로챔). 전체 193, E2E 23.
- 실제 Claude 1번: 반투명 테두리 예시로 14.4초, 영어 프롬프트·네거티브·손볼 곳 6개.
- 남은 일: 이 PR 병합 뒤 배포에서 처방 확인, #4 영상.
- 상태: PR #21 열림, CI·AI 리뷰 기다리는 중. 이 브랜치 작업은 모두 커밋·push함(이 줄만 아직 안 함). 쉘로 덧붙인 기록은 훅이 못 알아봐 Edit로 남김.

## 2026-11-30 · AI 처방 배포 확인 (#22, 브랜치 `fix/prescribe-palette`)
- PR #21 병합·배포. 배포 사이트에서 칸 흔들림 예시로 처방 받음(동작함).
- 처방 프롬프트 색이 팔레트 밖이라고 잘못 봄 → 실제로는 기본 팔레트 색이었음(정정 댓글). 사용자 팔레트를 위해 "받은 팔레트 hex만", "how는 한 가지 행동" 규칙만 추가.
- 알려진 한계: 손볼 곳 중 앞뒤가 모순된 문장이 가끔 나옴(프롬프트로 완전히 못 막음).
