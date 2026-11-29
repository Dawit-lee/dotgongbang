# 006. Suspense 안 컴포넌트 테스트가 대체 화면에서 멈췄다

날짜: 2026-11-30

## 실패
공유 화면 `SharedView` 테스트 7개가 모두 1초 시간 초과로 실패했다.
DOM에는 Suspense 대체 화면만 있었고 `fetch`는 한 번도 불리지 않았다.

```
+ <div>FALLBACK</div> calls=0
```

## 원인
`SharedView`는 `use(params)`로 주소의 id를 기다린다.
Testing Library는 React를 "act 환경"으로 켠다. 이때 promise가 풀린 뒤의 다시 그리기는 act 대기열에 들어가고, act 밖에서는 흘러가지 않는다.
그래서 컴포넌트가 끝내 다시 그려지지 않았다.

## 수정
`await act(async () => render(...))`로 그린다. act가 끝날 때 대기열을 비워 promise가 풀린 화면이 나온다.

## 통과
공유 화면 7개 포함 컴포넌트 테스트 28개 통과.
결함 주입: `encodeURIComponent`를 빼면 "id를 주소에 넣을 때 이스케이프한다"가 실패한다.

## 배운 점
`use(promise)`를 쓰는 컴포넌트는 act 안에서 그린다. 실패 시 DOM을 찍어 대체 화면에 머무는지 먼저 본다.
