# Issue tracker: GitHub Issues

요구사항과 작업은 GitHub Issues(`Dawit-lee/dotgongbang`)로 관리한다. 2026-11-30부터 (그전에는 `.scratch/` 로컬 마크다운).

## 흐름

1. Issue에 무엇과 완료 조건을 적는다. 분류 라벨은 `triage-labels.md`.
2. 브랜치를 만든다: `<종류>/<짧은-이름>` (예: `feat/share-db`, `docs/readme`).
3. 테스트를 먼저 쓰고(TDD) 구현한다. `pnpm check`가 통과해야 커밋한다.
4. PR 본문에 `Closes #N`, 확인한 것·못 한 것을 적는다.
5. 코드 리뷰(`/code-review`) 결과를 PR 댓글로 남기고, 고친 것은 같은 PR에 커밋한다.
6. CI `check`가 통과해야 병합된다(main 브랜치 보호, 관리자도 예외 없음).

## 스킬이 "이슈 트래커에 올려라"라고 하면

`gh issue create -R Dawit-lee/dotgongbang -t <제목> -l <라벨> -b <본문>`

## 스킬이 "티켓을 가져와라"라고 하면

`gh issue view <번호> -R Dawit-lee/dotgongbang --comments`
