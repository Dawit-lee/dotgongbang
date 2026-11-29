"use client";

import { useState } from "react";
import { PROMPT_LIMIT, type AgentEvent, type Stage } from "@/agent/loop.ts";
import { GamePlayer } from "./GamePlayer";
import { ShareButton } from "./ShareButton";

const EXAMPLES = ["박쥐를 피하는 동굴 러너", "눈 덮인 산을 달리는 펭귄", "선인장을 넘는 사막 여우"];
const STAGE: Record<Stage, string> = { spec: "스펙 검증", art: "그림 검사 ① ②", play: "플레이 검사 ③" };

/** 글을 받아 에이전트를 돌리고, 시도·검사 기록을 실시간으로 보여 준 뒤 통과한 게임을 띄운다 */
export function AgentStudio() {
  const [prompt, setPrompt] = useState("");
  const [events, setEvents] = useState<AgentEvent[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function make(text: string) {
    setBusy(true);
    setEvents([]);
    setError("");
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ prompt: text }),
      });
      if (!res.ok || !res.body) {
        setError((await res.json().catch(() => null))?.error ?? `서버 오류 (${res.status})`);
        return;
      }
      // NDJSON: 줄이 끝날 때마다 이벤트 하나
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += value;
        const lines = buf.split("\n");
        buf = lines.pop()!;
        const next = lines.filter(Boolean).map((l) => JSON.parse(l) as AgentEvent);
        setEvents((prev) => [...prev, ...next]);
      }
    } catch {
      setError("연결이 끊겼습니다. 다시 시도해 주세요");
    } finally {
      setBusy(false);
    }
  }

  const done = events.find((e): e is Extract<AgentEvent, { type: "done" }> => e.type === "done");
  const gaveUp = events.some((e) => e.type === "failed");

  return (
    <div className="flex flex-col gap-6">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy) make(prompt);
        }}
        className="flex flex-col gap-3 sm:flex-row"
      >
        <label htmlFor="game-prompt" className="sr-only">만들고 싶은 게임</label>
        <input
          id="game-prompt"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          minLength={PROMPT_LIMIT.min}
          maxLength={PROMPT_LIMIT.max}
          required
          placeholder="예: 박쥐를 피하는 동굴 러너"
          className="h-12 flex-1 rounded-full border border-hairline px-5 outline-none focus-visible:border-blue focus-visible:ring-2 focus-visible:ring-blue/30"
        />
        <button
          type="submit"
          disabled={busy}
          className="h-12 rounded-full bg-ink px-7 text-sm font-semibold text-white hover:bg-charcoal disabled:bg-hairline disabled:text-stone"
        >
          {busy ? "만드는 중…" : "게임 만들기"}
        </button>
      </form>
      <div className="flex flex-wrap gap-2">
        {EXAMPLES.map((x) => (
          <button key={x} type="button" onClick={() => setPrompt(x)} className="rounded-full border border-hairline px-3 py-1 text-sm text-steel hover:border-ink">
            {x}
          </button>
        ))}
      </div>

      {error && <p role="alert" className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}

      {events.length > 0 && (
        <ol aria-label="에이전트 기록" className="flex flex-col gap-2 rounded-2xl border border-hairline p-5 text-sm">
          {events.map((e, i) => (
            <li key={i}>
              <EventLine e={e} />
            </li>
          ))}
          {busy && <li className="text-stone">에이전트가 작업 중입니다…</li>}
        </ol>
      )}

      {done && (
        <div className="flex flex-col gap-3">
          <h3 className="text-2xl font-bold tracking-tight">{done.game.spec.title}</h3>
          <GamePlayer game={done.game} />
          <ShareButton key={done.game.spec.title} payload={{ kind: "game", spec: done.game.spec }} label="이 게임 공유 링크 만들기" />
        </div>
      )}
      {gaveUp && <p className="text-sm text-steel">검사를 통과하지 못했습니다. 설명을 조금 바꿔 다시 시도해 보세요.</p>}
    </div>
  );
}

function EventLine({ e }: { e: AgentEvent }) {
  switch (e.type) {
    case "attempt":
      return <p className="mt-2 font-semibold first:mt-0">시도 {e.attempt}</p>;
    case "error":
      return <p className="text-red-600">✗ 응답 오류: {e.message}</p>;
    case "failed":
      return <p className="font-semibold text-red-600">✗ {e.attempts}번 시도했지만 통과하지 못했습니다</p>;
    case "done":
      return <p className="font-semibold text-ok">✓ 통과 · 봇 생존 {Math.round(e.stats.survival * 100)}%, 점프 {e.stats.jumpHeight}px</p>;
    case "check": {
      const fails = e.issues.filter((i) => i.level === "fail");
      const warns = e.issues.filter((i) => i.level === "warn");
      return (
        <div>
          <p className={fails.length ? "text-red-600" : "text-charcoal"}>
            {fails.length ? "✗" : "✓"} {STAGE[e.stage]}
            {fails.length ? ` 불합격 ${fails.length}건` : warns.length ? ` 통과 (경고 ${warns.length}건)` : " 통과"}
          </p>
          {e.issues.length > 0 && (
            <ul className="ml-5 list-disc text-steel">
              {e.issues.map((i, k) => (
                <li key={k}>{i.message}</li>
              ))}
            </ul>
          )}
        </div>
      );
    }
  }
}
