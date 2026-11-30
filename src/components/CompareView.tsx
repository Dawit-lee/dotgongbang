"use client";

import { useState } from "react";
import type { Sprite } from "@/pixel/grid.ts";
import type { Palette } from "@/pixel/palette.ts";
import { SpriteCanvas } from "./SpriteCanvas";

/** 교정 전 이미지와 교정 후 그림을 한 칸에 겹치고, 슬라이더로 경계를 옮겨 비교한다 */
export function CompareView({ src, sprite, palette }: { src: string; sprite: Sprite; palette: Palette }) {
  const [at, setAt] = useState(50);
  const fit = "absolute inset-0 h-full w-full object-contain [image-rendering:pixelated]";
  return (
    <section aria-label="겹쳐 보기" className="flex flex-col gap-3 rounded-2xl border border-hairline p-5">
      <h3 className="font-semibold">겹쳐 보기</h3>
      <div className="relative mx-auto aspect-square w-full max-w-xl overflow-hidden rounded-xl bg-surface">
        {/* eslint-disable-next-line @next/next/no-img-element -- 사용자가 올린 로컬 파일 */}
        <img src={src} alt="교정 전 (겹쳐 보기)" className={fit} />
        <div className="absolute inset-0" style={{ clipPath: `inset(0 0 0 ${at}%)` }}>
          <SpriteCanvas sprite={sprite} palette={palette} scale={Math.max(1, Math.ceil(640 / Math.max(sprite.width, sprite.height)))} label="교정 후 (겹쳐 보기)" className={fit} />
        </div>
        <div aria-hidden className="absolute inset-y-0 w-0.5 bg-ink" style={{ left: `${at}%` }} />
        <span className="absolute left-2 top-2 rounded-full bg-white/80 px-2 py-0.5 text-xs font-semibold">교정 전</span>
        <span className="absolute right-2 top-2 rounded-full bg-ink px-2 py-0.5 text-xs font-semibold text-white">교정 후</span>
      </div>
      <label className="mx-auto flex w-full max-w-xl items-center gap-3 text-sm text-steel">
        경계
        <input type="range" min={0} max={100} value={at} onChange={(e) => setAt(Number(e.target.value))} className="flex-1" aria-label="비교 경계 위치" />
      </label>
    </section>
  );
}
