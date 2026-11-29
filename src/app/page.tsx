import { readFileSync } from "node:fs";
import { join } from "node:path";
import { AgentStudio } from "@/components/AgentStudio";
import { CheckPlayground } from "@/components/CheckPlayground";
import { GamePlayer } from "@/components/GamePlayer";
import caveRunner from "@/game/fixtures/cave-runner.json" with { type: "json" };
import { checkPlay } from "@/game/play.ts";
import { validateSpec } from "@/game/spec.ts";

// 빌드할 때 한 번 읽는다 (검사기 테스트의 합격 예시와 같은 파일)
const hero = readFileSync(join(process.cwd(), "src/pixel/fixtures/hero.txt"), "utf8").trimEnd();

// 예시 게임도 에이전트가 만든 게임과 같은 관문을 지난다: 스펙 검증 → 플레이 검사 (빌드할 때 한 번)
const example = (() => {
  const r = validateSpec(caveRunner);
  if (!r.ok) throw new Error(`예시 스펙 오류: ${r.errors.join(", ")}`);
  return { game: r.game, play: checkPlay(r.game) };
})();

const steps = [
  { title: "글 입력", desc: "만들고 싶은 게임을 한두 문장으로 적는다", done: true },
  { title: "기획", desc: "장르 유형을 고르고 등장물과 수치를 정한다", done: true },
  { title: "스프라이트 생성", desc: "주인공·장애물·타일을 격자 코드로 그린다", done: true },
  { title: "아트 검사 ① ②", desc: "그림 한 장과 애니메이션 묶음을 숫자로 판정한다", done: true },
  { title: "게임 스펙 생성", desc: "엔진이 읽을 JSON을 만든다", done: true },
  { title: "플레이 검사 ③", desc: "고정 시드로 봇이 20판 플레이한다", done: true },
  { title: "플레이", desc: "통과한 게임을 브라우저에서 바로 플레이한다", done: true },
];

const cards = [
  { tag: "RULES", title: "픽셀아트 규칙을 숫자로 판정", body: "외곽선 비율, 단색 덩어리, 발 기준선 0px", bg: "from-[#ff5530] to-[#ff7a4d]" },
  { tag: "DATA ONLY", title: "코드가 아니라 데이터를 만든다", body: "그림은 격자 코드, 게임은 스펙 JSON", bg: "from-[#ea5ec1] to-[#f283d1]" },
  { tag: "SELF-CHECK", title: "통과할 때까지 스스로 고친다", body: "실패하면 어느 칸, 몇 px인지 돌려준다", bg: "from-[#1456f0] to-[#3b82f6]" },
  { tag: "SAME CHECKER", title: "개발 에이전트도 같은 검사기", body: "pnpm check:art 하나로 둘 다 검사", bg: "from-[#a855f7] to-[#c084fc]" },
];

export default function Home() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-20 px-4 pb-24 sm:px-6">
      <header className="flex items-center justify-between py-6">
        <div className="flex items-center gap-2 text-lg font-bold">
          <span aria-hidden className="relative inline-block size-5 bg-ink after:absolute after:left-[7px] after:top-[7px] after:size-1.5 after:bg-white" />
          도트공방
        </div>
        <a
          href="https://github.com/Dawit-lee/dotgongbang"
          className="rounded-full border border-hairline px-4 py-1.5 text-sm font-semibold text-charcoal hover:border-ink"
        >
          GitHub
        </a>
      </header>

      <section className="relative overflow-hidden rounded-[32px] bg-gradient-to-br from-[#ff5530] via-[#ea5ec1] to-[#a855f7] px-8 py-14 text-white sm:px-14 sm:py-20">
        <div
          aria-hidden
          className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,.13)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.13)_1px,transparent_1px)] bg-[size:24px_24px]"
        />
        <div className="relative flex flex-wrap gap-2 text-xs font-semibold">
          {["AI 에이전트", "픽셀아트 게임", "자기 검증"].map((t) => (
            <span key={t} className="rounded-full bg-white/20 px-3 py-1">{t}</span>
          ))}
        </div>
        <h1 className="relative mt-10 text-6xl font-extrabold tracking-tight sm:text-8xl">도트공방</h1>
        <p className="relative mt-6 max-w-xl text-lg leading-relaxed text-white/95">
          글로 적은 게임을 픽셀아트 게임으로.
          <br />
          규칙에 맞을 때까지 에이전트가 스스로 검사하고 고친다.
        </p>
        <a href="#make" className="relative mt-10 inline-block rounded-full bg-ink px-6 py-3 text-sm font-semibold text-white hover:bg-charcoal">
          게임 만들어 보기
        </a>
      </section>

      <section id="make" aria-labelledby="make-title" className="scroll-mt-8">
        <h2 id="make-title" className="text-3xl font-bold tracking-tight sm:text-4xl">게임 만들기</h2>
        <p className="mb-8 mt-2 text-steel">만들고 싶은 게임을 한 줄로 적으세요. 에이전트가 그리고, 검사하고, 떨어지면 스스로 고칩니다 (최대 3번).</p>
        <AgentStudio />
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        {cards.map((c) => (
          <div key={c.tag} className={`rounded-[32px] bg-gradient-to-br ${c.bg} p-7 text-white`}>
            <span className="rounded-full bg-white/20 px-3 py-0.5 text-xs font-semibold">{c.tag}</span>
            <h2 className="mt-4 text-2xl font-extrabold tracking-tight">{c.title}</h2>
            <p className="mt-2 text-sm text-white/90">{c.body}</p>
          </div>
        ))}
      </section>

      <section aria-labelledby="flow-title">
        <h2 id="flow-title" className="text-3xl font-bold tracking-tight sm:text-4xl">에이전트 흐름</h2>
        <p className="mt-2 text-steel">위에서 아래로 진행합니다. 검사에서 실패하면 숫자로 된 이유를 받아 고칩니다.</p>
        <ol className="mt-8 flex flex-col gap-2">
          {steps.map((s, i) => (
            <li key={s.title} className="flex items-center gap-4 rounded-2xl border border-hairline p-4">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-ink text-sm font-bold text-white">{i + 1}</span>
              <div className="flex-1">
                <p className="font-semibold">{s.title}</p>
                <p className="text-sm text-steel">{s.desc}</p>
              </div>
              <span className={`rounded-full px-3 py-0.5 text-xs font-bold ${s.done ? "bg-ink text-white" : "border border-hairline text-stone"}`}>
                {s.done ? "작동 중" : "준비 중"}
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="game-title">
        <h2 id="game-title" className="text-3xl font-bold tracking-tight sm:text-4xl">예시 게임: {example.game.spec.title}</h2>
        <p className="mb-8 mt-2 text-steel">손으로 만든 예시 스펙입니다. 에이전트가 만든 게임과 같은 검사를 통과해야 화면에 올라옵니다.</p>
        <GamePlayer game={example.game} />
        <dl className="mt-6 grid grid-cols-2 border-y border-hairline sm:grid-cols-4">
          {[
            ["점프 높이", `${example.play.stats.jumpHeight}px`, `가장 높은 장애물 ${example.play.stats.tallest}px`],
            ["공중 이동", `${example.play.stats.airDistance}px`, `넘어야 하는 폭 ${example.play.stats.widest}px`],
            ["봇 생존", `${Math.round(example.play.stats.survival * 100)}%`, "시드 1~20, 30초씩"],
            ["10초 장애물", `${example.play.stats.obstaclesPer10s}개`, `가만히 있으면 ${example.play.stats.idleDeathSeconds}초에 끝`],
          ].map(([k, v, sub]) => (
            <div key={k} className="p-4 [&:not(:first-child)]:border-l [&:not(:first-child)]:border-hairline">
              <dt className="text-xs text-steel">{k}</dt>
              <dd className="text-2xl font-semibold tracking-tight">{v}</dd>
              <dd className="text-xs text-stone">{sub}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-sm text-steel">
          플레이 검사 결과: {example.play.issues.length === 0 ? "문제 없음" : example.play.issues.map((i) => i.message).join(" / ")}
        </p>
      </section>

      <section id="playground" aria-labelledby="playground-title" className="scroll-mt-8">
        <h2 id="playground-title" className="text-3xl font-bold tracking-tight sm:text-4xl">검사기 직접 써 보기</h2>
        <p className="mb-8 mt-2 text-steel">에이전트가 받는 것과 같은 검사 결과입니다. 견본을 고르거나 격자 코드를 직접 고쳐 보세요.</p>
        <CheckPlayground hero={hero} />
      </section>
    </div>
  );
}
