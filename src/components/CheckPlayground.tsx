"use client";

import { useMemo, useState } from "react";
import { checkArt } from "@/pixel/checkArt.ts";
import { parseGrid } from "@/pixel/grid.ts";
import { DEFAULT_PALETTE } from "@/pixel/palette.ts";
import { SpriteCanvas } from "./SpriteCanvas";

const SIZE = { width: 16, height: 16 };

/** 합격 예시에서 일부러 규칙을 깬 견본을 만든다 */
function samples(hero: string) {
  const rows = hero.split("\n");
  return [
    { name: "합격 예시", text: hero },
    { name: "외곽선 없음", text: hero.replace(/K/g, "b") },
    { name: "잡티 한 점", text: rows.map((r, i) => (i === 11 ? r.slice(0, 5) + "W" + r.slice(6) : r)).join("\n") },
    { name: "칸 수 틀림", text: rows.map((r, i) => (i === 3 ? r.slice(0, -2) : r)).join("\n") },
  ];
}

export function CheckPlayground({ hero }: { hero: string }) {
  const presets = useMemo(() => samples(hero), [hero]);
  const [text, setText] = useState(hero);
  const parsed = useMemo(() => parseGrid(text, DEFAULT_PALETTE), [text]);
  const issues = parsed.ok ? checkArt(parsed.sprite, DEFAULT_PALETTE, SIZE) : [];
  const failed = !parsed.ok || issues.some((i) => i.level === "fail");

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="견본 그림">
          {presets.map((p) => (
            <button
              key={p.name}
              type="button"
              onClick={() => setText(p.text)}
              aria-pressed={text === p.text}
              className="rounded-full border border-hairline px-4 py-1.5 text-sm font-medium text-steel transition-colors hover:border-ink aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-white"
            >
              {p.name}
            </button>
          ))}
        </div>
        <label className="sr-only" htmlFor="grid-code">격자 코드</label>
        <textarea
          id="grid-code"
          value={text}
          onChange={(e) => setText(e.target.value)}
          spellCheck={false}
          rows={18}
          className="w-full resize-y rounded-2xl bg-ink p-5 font-mono text-sm leading-snug tracking-[0.18em] text-neutral-200 outline-none focus-visible:ring-2 focus-visible:ring-blue"
        />
        <p className="text-xs text-stone">팔레트 글자 한 개 = 픽셀 한 칸, <code>.</code>은 투명, <code>;</code>로 시작하는 줄은 주석. 16×16.</p>
      </div>

      <div className="flex flex-col gap-4">
        <div className="flex aspect-square items-center justify-center rounded-2xl bg-surface">
          {parsed.ok ? (
            <SpriteCanvas sprite={parsed.sprite} palette={DEFAULT_PALETTE} scale={12} label="검사 중인 그림" />
          ) : (
            <span className="text-sm text-stone">그림을 읽지 못했습니다</span>
          )}
        </div>

        <section aria-live="polite" aria-label="검사 결과" className="rounded-2xl border border-hairline p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-semibold">검사 결과</h3>
            <span className={`rounded-full px-3 py-0.5 text-xs font-bold ${failed ? "bg-red-50 text-red-600" : "bg-ok-bg text-ok"}`}>
              {failed ? "불합격" : issues.length ? "통과 (경고 있음)" : "통과"}
            </span>
          </div>
          <ul className="flex flex-col gap-2 text-sm">
            {!parsed.ok &&
              parsed.errors.map((e) => (
                <li key={e} className="text-charcoal"><Badge level="fail" /> {e}</li>
              ))}
            {issues.map((i) => (
              <li key={i.rule} className="text-charcoal"><Badge level={i.level} /> {i.message}</li>
            ))}
            {parsed.ok && issues.length === 0 && <li className="text-steel">모든 규칙을 지켰습니다.</li>}
          </ul>
        </section>
      </div>
    </div>
  );
}

function Badge({ level }: { level: "fail" | "warn" }) {
  return level === "fail" ? (
    <span className="mr-1 rounded-full bg-red-50 px-2 py-0.5 text-xs font-bold text-red-600">불합격</span>
  ) : (
    <span className="mr-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-700">경고</span>
  );
}
