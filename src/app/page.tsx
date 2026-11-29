import { readFileSync } from "node:fs";
import { join } from "node:path";
import { AgentStudio } from "@/components/AgentStudio";
import { CheckPlayground } from "@/components/CheckPlayground";
import { FixStudio } from "@/components/FixStudio";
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
  { title: "이미지 올리기", desc: "GPT·Midjourney 등으로 만든 픽셀아트, 내 팔레트, 게임 크기" },
  { title: "진단", desc: "크기, 색 수, 반투명, 팔레트 밖 색, 확대 배율(격자)을 숫자로 잰다" },
  { title: "자동 교정", desc: "① 격자를 찾아 한 칸 = 한 색 ② 팔레트 색으로 묶기 ③ 반투명 없애기" },
  { title: "아트 검사 ①", desc: "외곽선, 단색 덩어리, 빛 방향, 외톨이 픽셀을 판정한다" },
  { title: "내려받기·게임 미리보기", desc: "1배 PNG와 격자 코드, 러너 게임 안에서 실제 크기로 보기" },
];

const cards = [
  { tag: "DIAGNOSE", title: "AI 픽셀아트의 문제를 숫자로", body: "격자가 안 맞고 색이 수천 개인 그림을 잰다", bg: "from-[#ff5530] to-[#ff7a4d]" },
  { tag: "AUTO FIX", title: "격자·색·투명을 자동 교정", body: "내 게임 팔레트로 한 칸 = 한 색", bg: "from-[#ea5ec1] to-[#f283d1]" },
  { tag: "GAME READY", title: "게임 안에서 바로 확인", body: "정수 배·최근접으로 실제 화면 크기", bg: "from-[#1456f0] to-[#3b82f6]" },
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
          {["AI 픽셀아트", "자동 교정", "게임 검수"].map((t) => (
            <span key={t} className="rounded-full bg-white/20 px-3 py-1">{t}</span>
          ))}
        </div>
        <h1 className="relative mt-10 text-6xl font-extrabold tracking-tight sm:text-8xl">도트공방</h1>
        <p className="relative mt-6 max-w-xl text-lg leading-relaxed text-white/95">
          AI가 만든 픽셀아트를 게임에 맞게.
          <br />
          규칙으로 진단하고, 격자·색·투명을 자동으로 고친다.
        </p>
        <a href="#fix" className="relative mt-10 inline-block rounded-full bg-ink px-6 py-3 text-sm font-semibold text-white hover:bg-charcoal">
          이미지 교정하기
        </a>
      </section>

      <section id="fix" aria-labelledby="fix-title" className="scroll-mt-8">
        <h2 id="fix-title" className="text-3xl font-bold tracking-tight sm:text-4xl">AI 픽셀아트 교정</h2>
        <p className="mb-8 mt-2 text-steel">AI가 만든 픽셀아트를 올리면 문제를 진단하고 게임에 넣을 수 있게 고칩니다. 이미지는 서버로 보내지 않고 브라우저에서만 처리합니다.</p>
        <FixStudio example={example.game} />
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
        <h2 id="flow-title" className="text-3xl font-bold tracking-tight sm:text-4xl">교정 흐름</h2>
        <p className="mt-2 text-steel">위에서 아래로 진행합니다. 고칠 수 없는 그림 문제는 위치를 숫자로 알려 줍니다.</p>
        <ol className="mt-8 flex flex-col gap-2">
          {steps.map((s, i) => (
            <li key={s.title} className="flex items-center gap-4 rounded-2xl border border-hairline p-4">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-ink text-sm font-bold text-white">{i + 1}</span>
              <div className="flex-1">
                <p className="font-semibold">{s.title}</p>
                <p className="text-sm text-steel">{s.desc}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section id="playground" aria-labelledby="playground-title" className="scroll-mt-8">
        <h2 id="playground-title" className="text-3xl font-bold tracking-tight sm:text-4xl">검사기 직접 써 보기</h2>
        <p className="mb-8 mt-2 text-steel">에이전트가 받는 것과 같은 검사 결과입니다. 견본을 고르거나 격자 코드를 직접 고쳐 보세요.</p>
        <CheckPlayground hero={hero} />
      </section>
      <section id="make" aria-labelledby="make-title" className="scroll-mt-8">
        <h2 id="make-title" className="text-3xl font-bold tracking-tight sm:text-4xl">실험 기능: 글로 러너 게임 만들기</h2>
        <p className="mb-8 mt-2 text-steel">만들고 싶은 게임을 한 줄로 적으세요. 에이전트가 그리고, 검사하고, 떨어지면 스스로 고칩니다 (최대 3번).</p>
        <AgentStudio />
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

    </div>
  );
}
