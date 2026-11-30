<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# 도트공방 — 작업 규칙

AI가 만든 픽셀아트 이미지를 규칙으로 진단하고 게임에 맞게 자동 교정하는 웹 서비스 (2026-11-29 방향 전환, `docs/기획서.md` 0절).
교정은 `src/pixel/fix.ts`(인생싸움 pixel_check 이식)가 브라우저에서 한다. 이미지를 서버로 보내지 않는다.
글 → 러너 게임 생성(`src/agent/`)은 실험 기능으로 남겨 두었다.
기획은 `docs/기획서.md`, 이어받을 일은 `docs/agents/handoff.md`를 먼저 읽는다.
답·보고·문서는 한국어로 쓴다.

## 핵심 원칙

- 에이전트는 코드가 아니라 데이터(격자 코드 그림, 게임 스펙 JSON)를 만든다. 생성된 JS를 실행하지 않는다.
- 엔진과 검사기는 결정적으로 만든다. 난수는 `rand`를 주입받는다.
- 테스트에서는 LLM을 부르지 않는다. 고정 응답(fixture)을 쓴다.
- 픽셀아트 규칙은 `docs/기획서.md` 3-2절이 기준이다. 규칙을 바꾸면 검사기와 테스트를 같이 바꾼다.

## 명령

| 명령 | 하는 일 |
|---|---|
| `pnpm dev` | 개발 서버 (http://localhost:3000) |
| `pnpm check` | lint + 타입 검사 + 단위 테스트. 커밋 전에 반드시 통과 |
| `pnpm test:e2e` | Playwright E2E (개발 서버를 스스로 띄운다) |
| `pnpm check:art <그림.txt> [프레임.txt ...] [--size 16x16] [--motion idle\|run]` | 격자 코드 그림 검사 ①. 여러 장이면 애니메이션 검사 ②까지. 불합격이 있으면 종료 코드 1 |
| `pnpm db:up` / `pnpm db:down` / `pnpm db:reset` | 로컬 Postgres(Docker, 포트 54329) 켜기·끄기·비우기. 켤 때 스키마 적용 |
| `pnpm test:db` | DB 통합 테스트까지 포함한 전체 단위 테스트. `pnpm check`는 `TEST_DATABASE_URL`이 없으면 DB 테스트를 건너뛴다. DB를 건드렸으면 반드시 돌린다 |
| `pnpm test:coverage` | DB 포함 전체 단위 테스트 + 커버리지 (`coverage/index.html`) |
| `pnpm test:mutation` | 변이 테스트(Stryker, 약 6분). 검증·검사 로직을 바꿨으면 돌려서 살아남은 변이를 본다 |
| `pnpm build` | 스키마 적용(`DATABASE_URL`이 있을 때) + 프로덕션 빌드 |

## 에이전트 (LLM)

- `src/agent/loop.ts`가 시도 → 스펙 → 그림 → 플레이 검사를 돌린다. 떨어지면 이유를 돌려주고 최대 3번.
- AI 처방: `src/agent/prescribe.ts`(입력 검증·프롬프트) + `claudePrescriber`(claude.ts) + `/api/prescribe`. 한 번 묻고 끝, effort low.
- `src/agent/claude.ts`만 Claude API를 부른다. 모델 `claude-opus-5-5`, 구조화 출력(json_schema), 스트리밍, 거절 시 서버 쪽 대체 모델(`fallbacks: "default"`).
- 시스템 프롬프트의 규칙 숫자는 검사기 코드(`LIMITS`, 팔레트)에서 가져온다. 프롬프트에 숫자를 손으로 적지 않는다.
- 로컬 실행에는 `.env.local`에 `ANTHROPIC_API_KEY`가 필요하다. 키는 사용자가 넣는다.

## 완료 기준

- 새 로직은 테스트를 먼저 쓴다(TDD). 검사기는 통과 예시와 불합격 예시를 둘 다 둔다.
- `pnpm check`가 통과한다. 화면을 바꿨으면 `pnpm test:e2e`도 통과한다.
- 콘솔 에러가 하나라도 있으면 실패로 본다.
- 보고는 "확인한 것"과 "못 한 것"을 나눠 쓴다.
- 테스트 실패에서 배운 것은 `docs/개선기록/`에 "실패 → 원인 → 수정 → 통과"로 남긴다.
- DB를 건드렸으면 `pnpm test:db`도 통과한다.

## 사람에게 넘기는 기준

- 같은 실패를 세 번 고쳐도 통과하지 못하면 멈추고, 시도한 것과 로그를 보고한다.
- 비밀 값(API 키, DB 비밀번호)은 사람이 넣는다. `.env.local`은 읽지 않는다.
- 계정 만들기·약관 동의·결제가 걸린 일은 사람의 명시적 동의를 받은 뒤에만 한다.
- 병합·배포 설정·브랜치 보호처럼 되돌리기 어려운 일은 사람이 정한 흐름 안에서만 한다.
- 사람만 할 수 있는 일(영상 녹화 등)은 Issue에 `ready-for-human` 라벨을 단다.
- 기획 방향을 바꾸는 결정은 선택지를 주고 사람이 고른다.
- AI 자동 리뷰(`.github/workflows/ai-review.yml`)가 `needs-triage` 라벨을 달면, 사람이 지적을 읽고 고칠지 정한다.

## 배운 점

실수에서 배운 점을 한 줄씩 쌓는다. 쌓이면 합치고 중복을 지운다.

- 합격 예시 그림도 검사기를 통과시켜서 둔다. 손으로 그린 예시에 외톨이 픽셀이 있었다 (`docs/개선기록/001`).
- 엔진 물리는 검사 공식(v²/2g)과 같아야 한다. 틱 적분 순서 때문에 점프가 3px 낮았다 (`docs/개선기록/002`).
- 옮겨 온 코드는 원본과 같은 입력으로 맞대 본다. 원본 격자 추정은 유효 경계 9개 미만이면 기준이 1을 넘어 격자를 놓쳤다 (`docs/개선기록/003`).
- AI 그림은 칸 크기가 12·13px처럼 흔들린다. 고정 간격 대신 경계를 따라 자른다 (`docs/개선기록/004`).
- 동시성 코드는 테스트를 쓴 뒤 일부러 고장 내서 잡히는지 본다. 요청 제한에서 잠금을 빼면 한도 5에 12개가 통과했다 (`docs/개선기록/005`).
- 컴포넌트 테스트(`*.test.tsx`)는 첫 줄에 `// @vitest-environment jsdom`, `./test-setup.ts`를 import한다. 캔버스 컴포넌트는 vi.mock으로 바꾸고 E2E에서 본다. `use(promise)`를 쓰는 컴포넌트는 `await act(async () => render(...))`로 그린다 (`docs/개선기록/006`).
- 간헐 실패는 넘기지 말고 그 자리에서 어느 테스트인지 찾는다. 무거운 플레이 검사가 커버리지 계측에서 5초를 넘었다 (`docs/개선기록/007`).
- 검사기 기준 숫자는 `src/pixel/checkArt.ts`의 `RULES`, `checkAnimation.ts`의 `ANIMATION_RULES`에 있다. 바꾸면 기획서 3-2절도 같이 고친다.

## Agent skills

매트 포콕 스킬(mattpocock-skills) 흐름을 따른다.

### Issue tracker

GitHub Issues로 관리한다. Issue → 브랜치 → PR(코드 리뷰) → CI 통과 → 병합. main에 바로 push하지 않는다. See `docs/agents/issue-tracker.md`.

### Triage labels

기본 다섯 가지 역할 이름을 그대로 쓴다 (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

single-context: 루트의 `GLOSSARY.md`와 `docs/adr/`. See `docs/agents/domain.md`.
