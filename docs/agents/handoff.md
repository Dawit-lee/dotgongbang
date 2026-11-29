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
- 공개 GitHub 레포 만들기와 첫 push (사용자 확인 필요).
- Vercel 연결과 첫 배포 (사용자가 Vercel 로그인 필요, `vercel` CLI 없음).
- 12/1: 팔레트, 격자 코드 파서·렌더러, 아트 검사 ① (TDD).
- LLM이 16×16 격자 코드를 얼마나 잘 그리는지 몇 장 시험. `ANTHROPIC_API_KEY`는 사용자가 `.env.local`에 넣는다.
- 정할 것: 팔레트, 서비스 이름.

### 커밋 안 한 파일
- `git init`만 했고 커밋은 아직 없다. 모든 파일이 커밋 전.
