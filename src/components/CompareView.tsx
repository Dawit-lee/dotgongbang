"use client";

import { useState } from "react";
import type { FixReport } from "@/pixel/fix.ts";
import type { Sprite } from "@/pixel/grid.ts";
import type { Palette } from "@/pixel/palette.ts";
import { SpriteCanvas } from "./SpriteCanvas";

/**
 * 교정 전 이미지와 교정 후 그림을 한 칸에 겹치고, 슬라이더로 경계를 옮겨 비교한다.
 * 칸은 교정 결과가 차지하는 원본 영역(area)과 같은 비율이고, 원본은 그 영역만 보이게 옮겨 놓아 같은 자리끼리 겹친다.
 */
export function CompareView({ src, sprite, palette, report }: { src: string; sprite: Sprite; palette: Palette; report: Pick<FixReport, "from" | "area"> }) {
  const [at, setAt] = useState(50);
  const { from, area } = report;
  const pct = (v: number, of: number) => `${(v / of) * 100}%`;
  return (
    <section aria-label="겹쳐 보기" className="flex flex-col gap-3 rounded-2xl border border-hairline p-5">
      <h3 className="font-semibold">겹쳐 보기</h3>
      <div
        className="relative mx-auto overflow-hidden rounded-xl bg-surface"
        style={{ aspectRatio: `${area.width} / ${area.height}`, width: `min(100%, calc(36rem * ${area.width / area.height}))` }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- 사용자가 올린 로컬 파일 */}
        <img
          src={src}
          alt="교정 전 (겹쳐 보기)"
          className="absolute max-w-none [image-rendering:pixelated]"
          style={{ width: pct(from.width, area.width), height: pct(from.height, area.height), left: pct(-area.x, area.width), top: pct(-area.y, area.height) }}
        />
        <div data-testid="after-layer" className="absolute inset-0" style={{ clipPath: `inset(0 0 0 ${at}%)` }}>
          <SpriteCanvas
            sprite={sprite}
            palette={palette}
            scale={Math.max(1, Math.ceil(640 / Math.max(sprite.width, sprite.height)))}
            label="교정 후 (겹쳐 보기)"
            className="h-full w-full [image-rendering:pixelated]"
          />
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
