"use client";

import { useEffect, useRef, useState } from "react";
import { createState, DT, PLAYER_X, restY, score, SCREEN, step, type State } from "@/game/engine.ts";
import type { Game } from "@/game/spec.ts";
import { toRGBA } from "@/pixel/grid.ts";
import { DEFAULT_PALETTE, type Palette } from "@/pixel/palette.ts";

type Phase = "ready" | "playing" | "over";
const SKY = "#3b2f4a"; // 팔레트 D (깊은 그늘)
const FLOOR = "#1a1423"; // 팔레트 K

/** 320×180 화면을 정수 배로 키워 그린다. 엔진은 고정 틱으로 돌리고, 화면 갱신 속도와 상관없다 */
export function GamePlayer({ game, palettes }: { game: Game; palettes?: Record<string, Palette> }) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [scale, setScale] = useState(3);
  const [phase, setPhase] = useState<Phase>("ready");
  const [points, setPoints] = useState(0);
  const jump = useRef(false);
  const seed = useRef(1);
  // 루프 안에서 읽는 값은 ref에 둔다. 상태가 바뀌어도 루프를 다시 만들지 않아 판이 초기화되지 않는다
  const state = useRef<State>(createState(game, 1));
  const phaseRef = useRef<Phase>("ready");

  // 들어가는 가장 큰 정수 배 (최소 1)
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const fit = () => setScale(Math.max(1, Math.floor(el.clientWidth / SCREEN.width)));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // 그림은 한 번만 1배 캔버스로 만든다. 게임이 바뀌면 부모가 key를 바꿔 새로 마운트한다(판 초기화)
  const images = useRef<Record<string, OffscreenCanvas>>({});
  useEffect(() => {
    images.current = Object.fromEntries(
      Object.entries(game.sprites).map(([name, [s]]) => {
        const c = new OffscreenCanvas(s.width, s.height);
        c.getContext("2d")!.putImageData(new ImageData(toRGBA(s, palettes?.[name] ?? DEFAULT_PALETTE), s.width, s.height), 0, 0);
        return [name, c];
      }),
    );
  }, [game, palettes]);

  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    let raf = 0, last = performance.now(), acc = 0;

    const draw = () => {
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = SKY;
      ctx.fillRect(0, 0, SCREEN.width, SCREEN.height);
      ctx.fillStyle = FLOOR;
      ctx.fillRect(0, SCREEN.ground, SCREEN.width, SCREEN.height - SCREEN.ground);
      for (const o of state.current.obstacles) {
        const img = images.current[o.sprite];
        if (img) ctx.drawImage(img, Math.round(o.x), restY(game.sprites[o.sprite][0]));
      }
      const hero = images.current[game.spec.player.sprite];
      if (hero) ctx.drawImage(hero, PLAYER_X, Math.round(state.current.player.y));
    };

    const loop = (now: number) => {
      acc += Math.min(now - last, 250) / 1000; // 탭이 멈췄다 돌아와도 한꺼번에 돌리지 않는다
      last = now;
      if (phaseRef.current === "playing") {
        while (acc >= DT && !state.current.over) {
          state.current = step(game, state.current, { jump: jump.current });
          jump.current = false;
          acc -= DT;
        }
        setPoints(score(state.current));
        if (state.current.over) {
          phaseRef.current = "over";
          setPhase("over");
        }
      } else acc = 0;
      draw();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [game, scale]);

  const press = () => {
    if (phaseRef.current === "playing") {
      jump.current = true;
      return;
    }
    if (phaseRef.current === "over") seed.current += 1; // 새 판은 다른 배치
    state.current = createState(game, seed.current);
    jump.current = false;
    phaseRef.current = "playing";
    setPoints(0);
    setPhase("playing");
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space" && e.code !== "ArrowUp") return;
      if (document.activeElement instanceof HTMLTextAreaElement) return; // 격자 코드 입력 중에는 무시
      e.preventDefault();
      press();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const message = { ready: "스페이스·↑·화면 누르기로 시작", playing: "스페이스·↑·화면 누르기로 점프", over: "게임 오버 · 다시 누르면 새 판" }[phase];

  return (
    <div ref={wrap} className="flex flex-col items-center gap-3">
      <canvas
        ref={canvas}
        width={SCREEN.width * scale}
        height={SCREEN.height * scale}
        onPointerDown={press}
        role="img"
        aria-label={`${game.spec.title} 게임 화면`}
        className="max-w-full cursor-pointer touch-none rounded-2xl"
      />
      <div className="flex w-full items-center justify-between text-sm" style={{ maxWidth: SCREEN.width * scale }}>
        <p aria-live="polite" className="text-steel">
          <span className="sr-only">상태: </span>
          {message}
        </p>
        <p className="font-mono font-semibold" aria-label="점수">
          {String(points).padStart(5, "0")}
        </p>
      </div>
    </div>
  );
}

