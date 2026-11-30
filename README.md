# 도트공방

AI가 만든 픽셀아트를 게임에 바로 넣을 수 있게 고쳐 주는 웹 서비스입니다.

| | |
|---|---|
| 서비스 주소 | https://dotgongbang.vercel.app |
| 구동 영상 | (녹화 중, [#4](https://github.com/Dawit-lee/dotgongbang/issues/4)) |
| 테스트 계정 | 필요 없습니다. 로그인 없이 바로 씁니다 |
| CI | [GitHub Actions](https://github.com/Dawit-lee/dotgongbang/actions/workflows/ci.yml) · 설정 [`.github/workflows/ci.yml`](.github/workflows/ci.yml) |

목차: [1. 서비스 소개](#1-서비스-소개) · [2. 실행 환경](#2-실행-환경) · [3. 테스트와 검증](#3-테스트와-검증) · [4. 에이전트 개발 구조](#4-에이전트-개발-구조) · [5. 개발 과정과 검증 결과](#5-개발-과정과-검증-결과)

---

## 1. 서비스 소개

### 해결할 문제

GPT·Midjourney가 만든 "픽셀아트"는 그대로 게임에 넣을 수 없습니다.
한 칸이 12~13px로 흔들리고, 색이 수만 개이고, 가장자리가 반투명으로 번져 있습니다.
손으로 고치면 그림 한 장에 수십 분이 걸립니다.

### 대상 사용자

AI로 게임 그림을 뽑는 1인·소규모 인디 게임 개발자입니다.
자기 게임 팔레트와 칸 크기가 정해져 있고, 그 규칙에 맞는 그림이 필요합니다.

### 핵심 기능

| 기능 | 하는 일 |
|---|---|
| 진단 | 크기, 색 수, 반투명 픽셀, 팔레트 밖 색, 확대 배율(격자)을 숫자로 잽니다 |
| 자동 교정 | 격자를 찾아 한 칸 = 한 색으로 줄이고, 팔레트 색으로 묶고, 반투명을 없앱니다 |
| 내 팔레트 | 내 게임 팔레트(JSON)를 올리면 그 색으로 교정합니다 |
| 아트 검사 | 외곽선, 단색 덩어리, 빛 방향, 디더링, 외톨이 픽셀을 판정하고 위치를 알려 줍니다 |
| **AI 처방** | Claude가 진단 결과를 보고 이미지 AI에 다시 넣을 프롬프트(영어)·네거티브 프롬프트와, 지금 그림에서 손볼 곳(좌표·이유·방법)을 알려 줍니다 |
| 겹쳐 보기 | 교정 전·후를 같은 자리에 겹치고 슬라이더로 경계를 옮겨 비교합니다 |
| 내려받기 | 1배 PNG와 격자 코드(텍스트)로 내려받습니다 |
| 게임 미리보기 | 고친 그림을 러너 게임의 주인공으로 넣어 실제 크기로 플레이합니다 |
| 공유 링크 | 고친 그림이나 만든 게임을 저장하고 링크(`/s/<id>`)로 엽니다 |
| 실험 기능 | 한 줄 글로 러너 게임을 만듭니다. Claude가 그리고, 검사에 떨어지면 스스로 고칩니다(최대 3번) |

### 주요 시나리오

```mermaid
flowchart TD
  A[AI 픽셀아트 이미지 올리기] --> B[진단: 크기·색 수·반투명·격자]
  B --> C[자동 교정: 격자 → 한 칸 한 색 → 팔레트 → 투명]
  C --> D[아트 검사: 불합격이면 위치를 알려 줌]
  D --> E[PNG·격자 코드 내려받기]
  D --> F[러너 게임 미리보기]
  D --> G[공유 링크 만들기 → 링크로 열기]
  D --> P[AI 처방: Claude가 다시 생성할 프롬프트와 손볼 곳]
  P --> A
```

실제 ChatGPT 그림(1254×1254)을 넣은 결과입니다.

| 항목 | 교정 전 | 교정 후 |
|---|---|---|
| 크기 | 1254×1254 | 100×102 |
| 색 수 | 66,118색 | 12색 (기본 16색 팔레트) |
| 격자 | 칸 12·13px 섞임 | 한 칸 = 한 색 |

### 사용 방법

1. 첫 화면 「AI 픽셀아트 교정」에 이미지를 올립니다. 예시 버튼(칸 흔들림 + 색 잡음, 반투명 테두리, 4배 흐림)으로 바로 볼 수도 있습니다.
2. 「겹쳐 보기」에서 슬라이더로 교정 전·후 경계를 옮겨 비교합니다.
3. 필요하면 팔레트 JSON(`{"colors":[{"key":"K","hex":"#1a1423"}]}`)과 게임 크기(예: `16x16`)를 넣습니다.
4. 교정 결과와 아트 검사를 보고 PNG나 격자 코드를 내려받습니다.
5. 「AI 처방 받기」를 누르면 이미지 AI에 다시 넣을 프롬프트와 손볼 곳이 나옵니다. 「프롬프트 복사」로 ChatGPT·Midjourney에 붙여 넣고 다시 만들면 됩니다.
6. 「공유 링크 만들기」로 링크를 받습니다.

### 알려진 제한

- 이미지는 1536px·10MB까지입니다. 교정은 서버가 아니라 브라우저에서 하기 때문입니다.
- 흐림이 심하면 1칸짜리 눈·하이라이트가 근처 색으로 뭉개집니다. 외톨이 픽셀 경고로만 알립니다.
- 외곽선·명암 같은 그림 자체의 문제는 자동으로 고치지 않습니다. 위치를 알려 주면 손으로 고치거나 다시 생성합니다.
- 공유 링크는 아는 사람 누구나 열 수 있습니다(추측하기 어려운 10글자 id). 지우는 기능은 없습니다.
- AI 처방을 누르면 교정한 그림(512px 안으로 키운 PNG)과 진단 결과가 서버를 거쳐 Claude에게 갑니다. 원본 이미지는 보내지 않습니다.
- Claude API 비용 때문에 IP마다 10분에 AI 처방 10번, 실험 기능 5번으로 제한합니다. 공유 저장은 10분에 20번입니다.

---

## 2. 실행 환경

| 구분 | 도구와 버전 |
|---|---|
| 런타임 | Node.js 24, pnpm 12 |
| 프론트엔드 | Next.js 16.4 (App Router, Cache Components), React 19.3, Tailwind CSS 4 |
| 백엔드 | Next.js Route Handler (`src/app/api/`), postgres.js 4 |
| 데이터 저장소 | PostgreSQL 17 (로컬·CI: Docker, 배포: Vercel의 Neon) |
| LLM | Anthropic SDK, `claude-opus-5-5` (실험 기능만) |
| 테스트 | Vitest 5 + Testing Library + jsdom, Playwright 1.65, v8 커버리지 |
| 배포 | Vercel (main 병합마다 자동 배포, PR마다 미리보기 배포) |

### 설치와 환경 변수

```bash
pnpm install
```

```bash
cp .env.example .env.local
```

| 변수 | 필요한 곳 | 값 |
|---|---|---|
| `DATABASE_URL` | 공유 링크, 요청 제한 | 로컬은 `.env.example`의 값 그대로 |
| `ANTHROPIC_API_KEY` | AI 처방, 실험 기능(글 → 게임) | 직접 발급. 없으면 두 기능만 503 |

교정 기능은 환경 변수 없이 동작합니다.

### 데이터 저장소 준비

Docker가 필요합니다.

| 명령 | 하는 일 |
|---|---|
| `pnpm db:up` | Postgres를 띄우고(포트 54329) `db/schema.sql`을 적용합니다 |
| `pnpm db:reset` | 데이터를 모두 지우고 다시 띄웁니다 |
| `pnpm db:down` | 끕니다 |
| `pnpm db:migrate` | `DATABASE_URL`에 스키마를 적용합니다. 멱등이라 `pnpm build`가 매번 먼저 부릅니다 |

테스트 데이터는 따로 만들지 않습니다.
통합 테스트는 파일마다 새 스키마를 만들어 쓰고 끝나면 지웁니다([`src/db/testDb.ts`](src/db/testDb.ts)).

### 시작과 종료

```bash
pnpm db:up
```

```bash
pnpm dev
```

http://localhost:3000 에서 엽니다. 개발 서버는 Ctrl+C로 끄고, DB는 `pnpm db:down`으로 끕니다.

---

## 3. 테스트와 검증

### 명령

| 명령 | 범위 |
|---|---|
| `pnpm check` | lint + 타입 검사 + 단위·컴포넌트 테스트. 커밋 전에 반드시 통과 (`TEST_DATABASE_URL`이 없으면 DB 테스트는 건너뜀) |
| `pnpm test:db` | DB 통합 테스트까지 포함한 전체 (Docker Postgres를 스스로 띄움) |
| `pnpm test:coverage` | `test:db` + 커버리지 (`coverage/index.html`) |
| `pnpm test:e2e` | Playwright E2E (개발 서버를 스스로 띄움, DB 필요) |
| `pnpm test:mutation` | 변이 테스트 (약 6분, `reports/mutation/index.html`) |
| `pnpm build` | 스키마 적용 + 프로덕션 빌드 |

### 테스트 결과 (2026-11-30)

| 종류 | 개수 | 결과 |
|---|---|---|
| 백엔드 단위 (검사기·교정·엔진·에이전트 루프·처방 입력·API 입력 검증) | 124 | 통과 |
| 백엔드 통합 (API ↔ 실제 Postgres) | 31 | 통과 |
| 프론트엔드 컴포넌트 (jsdom) | 38 | 통과 |
| E2E (실제 브라우저 + 개발 서버 + Postgres) | 23 | 통과 |

### 요구사항별 테스트 대응표

| 요구사항 | 단위·통합 | 컴포넌트 | E2E |
|---|---|---|---|
| 격자 찾기·한 칸 한 색·팔레트·투명 교정 | `src/pixel/fix.test.ts` (흔들리는 칸, 흐림, 경계 수 4개 미만) | | `e2e/fix.spec.ts` 66×66 → 16×16 |
| 아트 검사 규칙(외곽선·덩어리·빛·디더링·외톨이·크기) | `checkArt.test.ts` (통과·불합격 예시 둘 다) | | `e2e/playground.spec.ts` |
| 애니메이션 검사 | `checkAnimation.test.ts` | | |
| 팔레트 JSON 검증 | `palette.test.ts` | `FixStudio.test.tsx` 오류 표시·기본값 유지 | `e2e/fix.spec.ts` |
| 이미지 입력 검증(형식·10MB·1536px·깨진 파일) | | `FixStudio.test.tsx` (10MB+1바이트 경계) | `e2e/fix.spec.ts` |
| 공유 저장 입력 검증(이름 60자·256칸·팔레트 글자·스펙) | `src/share/validate.test.ts` (경계값 60/61자, 256/257칸) | | |
| 공유 API 저장·조회 (201·400·404·413·429·503, 본문 200,000/200,001바이트 경계, IP 헤더 위조) | `src/app/api/shares/route.db.test.ts` | `ShareButton.test.tsx`, `SharedView.test.tsx` | `e2e/share.spec.ts` |
| 저장소: 저장·조회·id 중복 없음·kind 제약 | `src/db/store.db.test.ts` | | |
| 요청 제한(창 경계, 키별, 동시 요청 30개, 오래된 기록 정리) | `store.db.test.ts`, `generate/route.db.test.ts` | | |
| 게임 스펙 검증 (`toString` 같은 내장 이름 거절 포함) | `src/game/spec.test.ts` | | |
| 엔진 물리·점프 높이 | `src/game/engine.test.ts` | | `e2e/game.spec.ts` |
| 플레이 검사(봇 생존율·넘을 수 있는 장애물) | `src/game/play.test.ts` | | `e2e/game.spec.ts` |
| 에이전트 루프(떨어지면 이유를 주고 재시도, 최대 3번) | `src/agent/loop.test.ts` (고정 응답, LLM 안 부름) | `AgentStudio.test.tsx` 스트림·오류 | `e2e/agent.spec.ts` (API 가로챔) |
| AI 처방 (입력 검증, 413·400·503·429·502, 기준 숫자는 RULES에서) | `src/agent/prescribe.test.ts`, `src/app/api/prescribe/route.db.test.ts` (Claude는 고정 응답) | `PrescriptionPanel.test.tsx` | `e2e/fix.spec.ts` (API 가로챔) |
| 겹쳐 보기 정렬 (교정 영역 `area`) | `fix.test.ts` | `CompareView.test.tsx` | `e2e/fix.spec.ts` |
| 색 잡음 낀 AI 그림의 격자 | `fix.test.ts` (팔레트로 묶어 다시 찾기) | | `e2e/fix.spec.ts` |
| 생성 API 입력·키·저장소 확인 | `generate/route.test.ts`, `route.db.test.ts` | | |
| 화면이 콘솔 에러 없이 뜸 | | | `e2e/home.spec.ts`, `fix.spec.ts`, `share.spec.ts` |

### 커버리지 (`pnpm test:coverage`, v8)

| 범위 | 줄 | 분기 | 함수 |
|---|---|---|---|
| 백엔드 (`src/pixel`·`game`·`agent`·`share`·`db`·`app/api`) | 98.3% | 92.0% | 98.3% |
| 프론트엔드 (`src/components`) | 47.5% | 42.1% | 44.0% |
| 전체 | 82.9% | 77.6% | 82.1% |

측정에서 뺀 것과 이유:

| 뺀 것 | 이유 |
|---|---|
| `*.test.*`, `fixtures/`, `testDb.ts`, `test-setup.ts` | 테스트 코드와 고정 데이터 |
| `src/app/**/page.tsx`, `layout.tsx` | 화면 뼈대. E2E에서 봅니다 |
| `src/agent/claude.ts` | 실제 Claude 호출. 테스트에서 LLM을 부르지 않는다는 원칙 때문입니다. 실제 호출은 `pnpm measure:agent`로 따로 쟀습니다 |
| `src/pixel/cli.ts` | 개발용 명령줄 도구 |

프론트엔드가 낮은 이유: `GamePlayer`·`SpriteCanvas`는 캔버스를 쓰는데 jsdom에는 캔버스가 없습니다. 이 둘과 검사기 놀이터(`CheckPlayground`)는 E2E(실제 브라우저)에서만 검증합니다.

### 변이 테스트 (`pnpm test:mutation`, Stryker)

코드를 자동으로 조금씩 바꿔(변이) 보고, 테스트가 그 변화를 잡는지 잽니다. 커버리지가 "실행됐는가"라면 변이 점수는 "틀리면 잡는가"입니다.
대상은 신뢰할 수 없는 입력을 막는 검증과 핵심 로직입니다. 한 번에 약 6분이 걸려 CI에는 넣지 않고 손으로 돌립니다.

| 파일 | 처음 | 테스트 보강 뒤 |
|---|---|---|
| `src/game/spec.ts` (게임 스펙 검증) | 82.4% | 89.2% |
| `src/share/validate.ts` (공유 입력 검증) | 86.2% | 89.0% |
| `src/pixel/checkArt.ts` (아트 검사) | 73.3% | 76.9% |
| `src/pixel/fix.ts` (자동 교정) | 68.0% | 68.0% |
| 전체 (694개 잡음 / 220개 살아남음) | 73.7% | 76.0% |

살아남은 변이를 보고 더한 테스트: 이름 앞뒤 공백·1글자, 제목 1·40·41글자, `Infinity`, 프레임 없는 그림, 장애물 간격 최소 = 최대, 가로만 다른 크기, 모두 투명한 그림([#13](https://github.com/Dawit-lee/dotgongbang/issues/13)).

남긴 변이와 이유:

- 결과가 같은 변이: 이웃 칸 방향은 대칭이라 `x + dx`를 `x - dx`로 바꿔도 결과가 같습니다.
- 겹 검사: 공유 검증의 줄 형식 검사를 꺼도 뒤의 `parseGrid`가 같은 입력을 막습니다. 거절 여부는 같고 메시지만 달라집니다.
- 교정(`fix.ts`)의 문턱 숫자: 경계 세기·주기 추정 기준을 조금 바꿔도 시험 그림의 결과가 같습니다. 잡으려면 문턱 근처의 그림이 더 필요합니다.

### 미검증 영역과 알려진 한계

- 캔버스 그리기 결과(픽셀 값)는 E2E에서 그림이 보이는지와 크기만 확인합니다. 픽셀 하나하나는 단위 테스트의 교정 결과로 봅니다.
- 실제 Claude 호출(`claude.ts`)은 자동 테스트가 없습니다. 실험 기능은 실제 5판 측정(아래 5절), AI 처방은 실제 1번 확인(14.4초, 처방 6개)만 했습니다.
- 모바일 화면 크기는 손으로만 봤습니다.
- JPG 압축 잡음이 낀 AI 그림, 칸이 16~32px인 큰 그림은 시험하지 않았습니다.
- 변이 테스트는 위 4개 파일만 했습니다.
- 부하 테스트는 하지 않았습니다. 요청 제한의 동시성(30개 동시 요청)만 통합 테스트로 확인합니다.

### CI

- 위치: [`.github/workflows/ci.yml`](.github/workflows/ci.yml)
- 순서: Postgres 서비스 컨테이너 → `pnpm check`(DB 포함) → 커버리지 → `pnpm build` → E2E.
- 실패하면 Playwright 리포트를, 매번 커버리지 리포트를 결과물로 올립니다.
- main 브랜치 보호: PR로만 병합하고, CI `check`가 통과해야 병합됩니다(관리자도 예외 없음).
- 결과 확인: [Actions 탭](https://github.com/Dawit-lee/dotgongbang/actions/workflows/ci.yml) 또는 각 PR 아래의 체크.

---

## 4. 에이전트 개발 구조

### 사용한 에이전트와 도구

| 구분 | 내용 |
|---|---|
| 코딩 에이전트 | Claude Code (데스크톱 앱), 모델 Claude Opus 5.5 |
| 작업 지침 | [`AGENTS.md`](AGENTS.md) (`CLAUDE.md`가 불러옴): 원칙, 명령, 완료 기준, 배운 점 |
| 인계 문서 | [`docs/agents/handoff.md`](docs/agents/handoff.md): 날짜별 한 일·정한 것·남은 일·커밋 안 한 파일 |
| 이슈 트래커 규칙 | [`docs/agents/issue-tracker.md`](docs/agents/issue-tracker.md), 분류 라벨 [`triage-labels.md`](docs/agents/triage-labels.md) |
| 실행 환경 | `.claude/launch.json`(개발 서버), `compose.yaml`(Postgres), `.env.example` |
| 브라우저 확인 | Claude Code 내장 브라우저로 배포 주소·미리보기 배포를 직접 눌러 보고 콘솔 에러를 읽음 |
| 훅(로컬) | 파일을 고치고 인계 문서를 안 고치면 턴을 끝내지 못하게 막는 Stop 훅 |

### 사용한 외부 스킬

| 스킬 | 출처 | 버전·커밋 | 쓴 곳 | 바꾼 것 |
|---|---|---|---|---|
| mattpocock-skills (`setup-matt-pocock-skills`, `tdd`, `code-review`) | [mattpocock/skills](https://github.com/mattpocock/skills) (claude-plugins-official 마켓플레이스) | 1.3.1 · `49dd158` | `docs/agents/` 셋업, 테스트 먼저 쓰기, PR 리뷰 | 이슈 트래커를 로컬 마크다운에서 GitHub Issues로 바꿈, 문서를 한국어로 |
| ponytail | ponytail 마켓플레이스 | 5.3.3 · `96608e0` | 가장 작은 변경으로 구현, 지름길에 `shortcut:` 주석 | 없음 |

### Issue에서 PR 병합까지

```mermaid
flowchart TD
  I[Issue: 무엇 + 완료 조건 + 라벨] --> B[브랜치: feat/·test/·docs/]
  B --> T[테스트 먼저 작성 → 실패 확인]
  T --> C[구현 → pnpm check, test:db, test:e2e]
  C -->|실패| L[실패 로그 읽기 → 원인 → 수정]
  L --> C
  C -->|통과| P[PR: Closes #N, 확인한 것·못 한 것]
  P --> R[AI 코드 리뷰: GitHub Actions가 PR마다 자동으로 diff를 읽고 댓글로]
  R --> CI[CI: Postgres + check + 커버리지 + build + E2E]
  CI -->|실패| L
  CI -->|통과| M[병합 → Vercel 배포 → 배포 주소에서 다시 확인]
```

### 실패를 보고 고치는 방식

- 에이전트는 테스트 출력을 직접 읽고 실패한 단언과 값을 근거로 원인을 찾습니다.
- 원인이 안 보이면 중간 상태를 찍어 봅니다(예: DOM을 찍어 Suspense 대체 화면에 멈춘 것을 찾음, 개선기록 006).
- 고친 뒤에는 같은 명령으로 다시 돌려 통과를 확인합니다.
- 배운 것은 `docs/개선기록/`에 "실패 → 원인 → 수정 → 통과"로 남기고, `AGENTS.md` 「배운 점」에 한 줄 더합니다.
- 테스트가 진짜 결함을 잡는지 의심되면 코드를 일부러 고장 내 봅니다(결함 주입, 개선기록 005).

### 작업 완료 조건 (`AGENTS.md` 「완료 기준」)

- 새 로직은 테스트를 먼저 씁니다. 검사기는 통과 예시와 불합격 예시를 둘 다 둡니다.
- `pnpm check`가 통과합니다. 화면을 바꿨으면 `pnpm test:e2e`도, DB를 건드렸으면 `pnpm test:db`도 통과합니다.
- 콘솔 에러가 하나라도 있으면 실패입니다.
- 보고는 "확인한 것"과 "못 한 것"을 나눠 씁니다.

### 사람에게 넘기는 기준

| 상황 | 하는 일 |
|---|---|
| 같은 실패를 세 번 고쳐도 통과하지 못함 | 멈추고 시도한 것과 로그를 보고 |
| 비밀 값이 필요함(API 키, DB 비밀번호) | 사람이 직접 넣음. 에이전트는 `.env.local`을 읽지 않음 |
| 계정·약관·결제가 걸린 일(Vercel·Neon 연결) | 사람의 명시적 동의를 받은 뒤에만 진행 |
| 되돌리기 어려운 일(병합, 배포 설정, 브랜치 보호) | 사람이 정한 흐름 안에서만 진행 |
| 사람만 할 수 있는 일(구동 영상 녹화) | Issue에 `ready-for-human` 라벨 |
| 기획 방향을 바꾸는 결정 | 선택지를 주고 사람이 고름 |

### 자동화한 부분

AI 코드 리뷰의 첫 실제 실행: [PR #17 댓글](https://github.com/Dawit-lee/dotgongbang/pull/17). 처음 두 번은 실패하거나 건너뛰었고(`id-token` 권한 누락, 워크플로 변경 PR은 건너뜀), 고친 뒤 동작했습니다.

| 무엇 | 시작 조건 | 재시도·중복 방지 | 사람의 개입 |
|---|---|---|---|
| CI 검사 | PR 열기·push, main push | 실패 시 E2E만 1번 재시도. 같은 브랜치의 새 push가 오면 새 실행 | 실패하면 병합이 막힘 |
| AI 코드 리뷰 ([`ai-review.yml`](.github/workflows/ai-review.yml)) | PR 열기·새 커밋·초안 해제. 초안·`no-ai-review` 라벨·포크 PR·키 없음이면 건너뜀 | PR마다 하나만 실행, 새 커밋이 오면 앞 실행 취소. 15분·20턴 한도, 자동 재시도 없음. 같은 PR에는 댓글 하나를 고쳐 씀 | 심각도 "높음"이 있으면 `needs-triage` 라벨을 달아 사람에게 넘김. 병합을 막지는 않음(조언용). 보안상 워크플로 파일이 main과 같을 때만 돌아, 워크플로를 바꾸는 PR에서는 건너뜀 |
| 배포 | main 병합 | Vercel이 커밋마다 1번 | 환경 변수는 사람이 넣음 |
| 서비스 안 에이전트(실험 기능) | 사용자가 「게임 만들기」 | 검사에 떨어지면 이유를 주고 최대 3번, 재시도해도 안 되는 오류는 즉시 중단 | 3번 실패하면 사용자에게 설명을 바꿔 보라고 안내 |

---

## 5. 개발 과정과 검증 결과

### 흐름

1. 공모전 공고를 읽고 주제를 정했습니다. 처음에는 글로 러너 게임을 만드는 에이전트였습니다.
2. 픽셀아트 규칙을 숫자로 판정하는 검사기 ①(그림) ②(애니메이션) ③(플레이)을 TDD로 만들었습니다.
3. 결정적 러너 엔진과 봇 플레이 검사, Claude 에이전트 루프를 붙였습니다.
4. 실제 Claude로 5판을 돌려 쟀습니다(아래 표).
5. 사용자와 상의해 방향을 "AI 픽셀아트 진단·자동 교정"으로 바꿨습니다(`docs/기획서.md` 0절). 글 → 게임은 실험 기능으로 남겼습니다.
6. 실제 AI 그림으로 시험해 칸 흔들림 문제를 찾고 고쳤습니다(개선기록 004).
7. 공모전 요건에 맞춰 Issue·PR 흐름, 브랜치 보호, Postgres 저장소, 컴포넌트 테스트, 커버리지를 더했습니다.

### 실험 기능 실측 (`pnpm measure:agent`, 원본 [`docs/측정/`](docs/측정))

| 항목 | 결과 |
|---|---|
| 통과 | 5판 중 5판, 모두 첫 시도 |
| 평균 시간 | 31.6초 |
| 평균 비용 | 약 0.06달러 |

### 테스트 실패와 수정 (개선기록)

| 기록 | 실패 | 원인 | 수정 |
|---|---|---|---|
| [001](docs/개선기록/001-주인공-외톨이-픽셀.md) | 손으로 그린 합격 예시가 검사기에 떨어짐 | 예시에 외톨이 픽셀 | 예시도 검사기를 통과시켜 둠 |
| [002](docs/개선기록/002-점프-높이-3px-모자람.md) | 점프가 검사 공식보다 3px 낮음 | 엔진 틱 적분 순서 | 등가속도 공식으로 바꿈 |
| [003](docs/개선기록/003-격자-추정-기준이-1을-넘음.md) | 4배 확대 그림에서 가로 격자를 놓침 | 옮겨 온 원본 코드의 기준이 1을 넘음 | 상한 0.95, 경계 4개 미만은 격자 아님 |
| [004](docs/개선기록/004-AI-그림-칸-크기가-흔들림.md) | 실제 ChatGPT 그림이 102×1254로 찌그러짐 | AI 그림은 칸이 12·13px로 흔들림 | 경계를 따라 자르기, 정사각 칸 대체 |
| [005](docs/개선기록/005-요청-제한-동시성-결함-주입.md) | (결함 주입) 잠금을 빼자 한도 5에 12개 통과 | 세기와 기록이 두 문장 | 키별 advisory 잠금 |
| [006](docs/개선기록/006-Suspense-컴포넌트-테스트가-멈춤.md) | 공유 화면 테스트 7개가 대체 화면에서 멈춤 | `use(promise)` 갱신이 act 밖에서 안 흐름 | `await act(...)`로 그림 |
| [007](docs/개선기록/007-플레이-검사-테스트-시간-초과.md) | CI 커버리지 단계에서 플레이 검사 테스트 시간 초과, 브랜치 보호가 병합을 막음 | 봇 40판 시뮬레이션 × 2가 계측으로 느려짐 | 이 파일만 한도 30초 |

### 코드 리뷰에서 고치기까지 (실제 사례)

1. PR #6·#7을 병합한 뒤, 구현에 관여하지 않은 별도 에이전트에게 diff와 연결 코드를 리뷰시켰습니다.
2. 지적 6개를 [PR #6 댓글](https://github.com/Dawit-lee/dotgongbang/pull/6#issuecomment-7258858441)과 Issue #9로 남겼습니다. 가장 중요한 것은 게임 이름에 `toString`을 넣으면 검증을 통과해 공유 화면이 깨지는 결함이었습니다.
3. 지적마다 재현 테스트를 먼저 써서 11개가 실패하는 것을 확인한 뒤 고쳤습니다(PR #10).
4. PR #10의 CI가 다른 이유(플레이 검사 시간 초과)로 실패했고, 브랜치 보호가 병합을 막았습니다.
5. 실패 로그를 읽어 원인을 찾고, Issue #11과 PR #12로 고친 뒤 #10을 다시 돌려 병합했습니다(개선기록 007).

결함 주입은 하나 더 했습니다. `SharedView`에서 id 이스케이프(`encodeURIComponent`)를 빼면 컴포넌트 테스트가 실패합니다.

### Issue와 PR

| Issue | 내용 | PR |
|---|---|---|
| [#1](https://github.com/Dawit-lee/dotgongbang/issues/1) | README를 제출 양식에 맞추기 | [#5](https://github.com/Dawit-lee/dotgongbang/pull/5), 이 문서의 PR |
| [#2](https://github.com/Dawit-lee/dotgongbang/issues/2) | 데이터 저장소: 공유 링크 | [#6](https://github.com/Dawit-lee/dotgongbang/pull/6) |
| [#3](https://github.com/Dawit-lee/dotgongbang/issues/3) | 프론트 컴포넌트 테스트·커버리지 | [#7](https://github.com/Dawit-lee/dotgongbang/pull/7) |
| [#4](https://github.com/Dawit-lee/dotgongbang/issues/4) | 구동 영상 (사람) | |
| [#9](https://github.com/Dawit-lee/dotgongbang/issues/9) | 코드 리뷰 지적 6개 고치기 | [#10](https://github.com/Dawit-lee/dotgongbang/pull/10) |
| [#11](https://github.com/Dawit-lee/dotgongbang/issues/11) | CI 시간 초과 | [#12](https://github.com/Dawit-lee/dotgongbang/pull/12) |

Issue·PR 흐름은 2026-11-30부터 썼습니다. 그 전 작업(검사기·엔진·에이전트·교정)은 main에 바로 커밋했고, 기록은 커밋 메시지와 개선기록 001~004에 있습니다.

### 기존 개발 환경을 다른 작은 작업에 적용한 사례

같은 지침·검사·인계 구조로 다음 작업들을 이어서 했습니다.

- 교정 기능 이식: 인생싸움 프로젝트의 파이썬 pixel_check를 TypeScript로 옮기고, 원본과 같은 입력으로 맞대 보다 원본 버그를 찾음(003).
- 저장소 추가: 같은 TDD 흐름으로 검증 → 저장소 → API → 화면 → E2E 순서로 붙임(#6).
- 컴포넌트 테스트: 기존 `pnpm check`에 jsdom 테스트를 더하고, 막힌 곳은 개선기록으로 남김(#7, 006).

### CI 검증 결과

- main의 최근 실행은 [Actions](https://github.com/Dawit-lee/dotgongbang/actions/workflows/ci.yml)에서 봅니다.
- PR #5·#6·#7·#10·#12는 모두 CI 통과 뒤 병합했습니다. PR #10은 한 번 CI에 떨어져 병합이 막혔고, 원인을 고친 뒤 병합했습니다.

---

## 구조

```
src/pixel/       진단·교정(fix.ts), 아트 검사, 애니메이션 검사, 팔레트, 격자 코드
src/game/        러너 엔진, 스펙 검증, 플레이 검사(봇)
src/agent/       에이전트 루프, Claude 호출, 스펙 초안 스키마
src/share/       공유 저장 입력 검증
src/db/          Postgres 연결, 저장·조회·요청 제한
src/app/api/     /api/prescribe, /api/generate, /api/shares, /api/shares/[id]
src/app/         첫 화면, 공유 화면 /s/[id]
src/components/  교정 화면, 게임 화면, 공유 버튼·화면, 검사기 놀이터, 에이전트 화면
db/schema.sql    스키마
e2e/             Playwright 테스트
docs/            기획서, 개선기록, 측정, 에이전트 문서
```

## 출처

- 교정 알고리즘(경계 에너지·주기 추정·칸 다수결)은 내 다른 프로젝트 인생싸움의 `tools/pixel_check`(파이썬)를 TypeScript로 옮겼습니다. 기준 상한, 칸 흔들림 대응(경계 따라가기, 정사각 칸 대체)은 여기서 새로 더했습니다.
- 픽셀아트 규칙은 내 게임 프로젝트들(인생싸움, OnyxRift, MOlG 등)의 기준을 모았습니다(`docs/기획서.md` 3-2절).
