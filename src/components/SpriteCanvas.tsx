"use client";

import { useEffect, useRef } from "react";
import { toRGBA, type Sprite } from "@/pixel/grid.ts";
import type { Palette } from "@/pixel/palette.ts";

/** 격자 코드 그림을 정수 배로 키워 최근접 필터로 그린다 (기획서 3.3 표시 규칙) */
export function SpriteCanvas({ sprite, palette, scale, label, className }: { sprite: Sprite; palette: Palette; scale: number; label: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    const src = new OffscreenCanvas(sprite.width, sprite.height);
    src.getContext("2d")!.putImageData(new ImageData(toRGBA(sprite, palette), sprite.width, sprite.height), 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.drawImage(src, 0, 0, sprite.width * scale, sprite.height * scale);
  }, [sprite, palette, scale]);

  return <canvas ref={ref} role="img" aria-label={label} width={sprite.width * scale} height={sprite.height * scale} className={className} />;
}
