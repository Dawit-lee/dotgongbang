"use client";

import { useMemo, useState } from "react";
import type { Game } from "@/game/spec.ts";
import { checkArt } from "@/pixel/checkArt.ts";
import { diagnose, fixImage, type Rgba } from "@/pixel/fix.ts";
import { toRGBA, type Sprite } from "@/pixel/grid.ts";
import { DEFAULT_PALETTE, parsePalette, type Palette } from "@/pixel/palette.ts";
import { CompareView } from "./CompareView";
import { GamePlayer } from "./GamePlayer";
import { PrescriptionPanel } from "./PrescriptionPanel";
import { ShareButton } from "./ShareButton";
import { SpriteCanvas } from "./SpriteCanvas";

// 올리는 파일 한도 (브라우저에서 바로 계산하므로 너무 크면 멈춘다)
const MAX_BYTES = 10 * 1024 * 1024;
const MAX_SIDE = 1536;
// 합격 예시 그림을 AI 이미지처럼 망가뜨린 것 (scripts/make-samples.py)
const SAMPLES = [
  { file: "ai-hero-drift.png", label: "칸 흔들림 + 색 잡음" },
  { file: "ai-scene-soft.png", label: "반투명 테두리 + 여러 그림" },
  { file: "ai-hero-x4-blur.png", label: "4배 흐림" },
];

type Source = { name: string; url: string; rgba: Rgba };

async function readImage(file: File): Promise<Rgba> {
  if (!file.type.startsWith("image/")) throw new Error("이미지 파일(PNG·JPG·WebP)만 올릴 수 있습니다");
  if (file.size > MAX_BYTES) throw new Error("10MB 이하 파일만 올릴 수 있습니다");
  const bmp = await createImageBitmap(file).catch(() => {
    throw new Error("이미지를 읽지 못했습니다");
  });
  if (bmp.width > MAX_SIDE || bmp.height > MAX_SIDE) throw new Error(`가로·세로 ${MAX_SIDE}px 이하로 줄여 올려 주세요 (지금 ${bmp.width}×${bmp.height})`);
  const c = new OffscreenCanvas(bmp.width, bmp.height);
  const ctx = c.getContext("2d")!;
  ctx.drawImage(bmp, 0, 0);
  bmp.close();
  return ctx.getImageData(0, 0, c.width, c.height);
}

function download(name: string, blob: Blob) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

async function spritePng(s: Sprite, palette: Palette) {
  const c = new OffscreenCanvas(s.width, s.height);
  c.getContext("2d")!.putImageData(new ImageData(toRGBA(s, palette), s.width, s.height), 0, 0);
  return c.convertToBlob({ type: "image/png" });
}

/** AI가 만든 픽셀아트를 올리면 진단 → 자동 교정 → 아트 검사 → 내려받기·게임 미리보기 */
export function FixStudio({ example }: { example: Game }) {
  const [src, setSrc] = useState<Source | null>(null);
  const [palette, setPalette] = useState<{ name: string; colors: Palette }>({ name: "기본 16색", colors: DEFAULT_PALETTE });
  const [target, setTarget] = useState("");
  const [error, setError] = useState("");

  const result = useMemo(() => {
    if (!src) return null;
    const size = /^(\d{1,3})\s*[x×]\s*(\d{1,3})$/.exec(target.trim());
    const before = diagnose(src.rgba, palette.colors);
    const { sprite, report } = fixImage(src.rgba, palette.colors);
    const want = size ? { width: Number(size[1]), height: Number(size[2]) } : { width: sprite.width, height: sprite.height };
    const issues = sprite.width ? checkArt(sprite, palette.colors, want) : [{ rule: "empty", level: "fail" as const, message: "그림이 비었습니다" }];
    return { before, sprite, report, issues };
  }, [src, palette, target]);

  // 고친 그림을 예시 러너의 주인공 자리에 넣어 게임 안에서 본다
  const preview = useMemo(() => {
    if (!result?.sprite.width) return null;
    const hero = example.spec.player.sprite;
    return {
      game: { ...example, sprites: { ...example.sprites, [hero]: [result.sprite] } },
      palettes: { [hero]: palette.colors },
    };
  }, [result, example, palette]);

  async function onImage(file?: File) {
    if (!file) return;
    setError("");
    try {
      const rgba = await readImage(file);
      if (src) URL.revokeObjectURL(src.url);
      setSrc({ name: file.name.replace(/\.[^.]+$/, ""), url: URL.createObjectURL(file), rgba });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function onPalette(file?: File) {
    if (!file) return;
    setError("");
    const json = await file.text().then(JSON.parse).catch(() => null);
    const r = parsePalette(json);
    if (r.ok) setPalette({ name: file.name, colors: r.palette });
    else setError(`팔레트 파일 오류: ${json === null ? "JSON이 아닙니다" : r.errors.join(" / ")}`);
  }

  const fails = result?.issues.filter((i) => i.level === "fail") ?? [];

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="flex cursor-pointer flex-col gap-1 rounded-2xl border border-dashed border-ink p-5 hover:bg-surface">
          <span className="font-semibold">① AI 픽셀아트 이미지</span>
          <span className="text-sm text-steel">PNG·JPG·WebP, {MAX_SIDE}px·10MB 이하</span>
          <input type="file" accept="image/*" className="text-sm" onChange={(e) => onImage(e.target.files?.[0])} aria-label="AI 픽셀아트 이미지 올리기" />
        </label>
        <label className="flex cursor-pointer flex-col gap-1 rounded-2xl border border-hairline p-5 hover:bg-surface">
          <span className="font-semibold">② 팔레트 (선택)</span>
          <span className="text-sm text-steel">지금: {palette.name} ({palette.colors.length}색)</span>
          <input type="file" accept="application/json,.json" className="text-sm" onChange={(e) => onPalette(e.target.files?.[0])} aria-label="팔레트 JSON 올리기" />
        </label>
        <label className="flex flex-col gap-1 rounded-2xl border border-hairline p-5">
          <span className="font-semibold">③ 게임 크기 (선택)</span>
          <span className="text-sm text-steel">예: 16x16. 비우면 교정 결과 크기</span>
          <input value={target} onChange={(e) => setTarget(e.target.value)} placeholder="16x16" className="rounded-full border border-hairline px-3 py-1" aria-label="게임 크기" />
        </label>
      </div>

      <div role="group" aria-label="예시 AI 이미지" className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-steel">예시 AI 이미지로 해 보기:</span>
        {SAMPLES.map((x) => (
          <button
            key={x.file}
            type="button"
            onClick={async () => {
              const blob = await fetch(`/samples/${x.file}`).then((r) => r.blob());
              onImage(new File([blob], `예시_${x.label.replaceAll(" ", "")}.png`, { type: "image/png" }));
            }}
            className="rounded-full border border-hairline px-4 py-1.5 text-sm text-steel hover:border-ink"
          >
            {x.label}
          </button>
        ))}
      </div>

      {error && <p role="alert" className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}

      {src && result && (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <section aria-label="교정 전" className="flex flex-col gap-3 rounded-2xl border border-hairline p-5">
              <h3 className="font-semibold">교정 전 · {src.name}</h3>
              <div className="flex aspect-square items-center justify-center rounded-xl bg-surface p-3">
                {/* eslint-disable-next-line @next/next/no-img-element -- 사용자가 올린 로컬 파일 미리보기 */}
                <img src={src.url} alt="올린 원본 이미지" className="h-full w-full object-contain [image-rendering:pixelated]" />
              </div>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                <dt className="text-steel">크기</dt><dd>{result.before.width}×{result.before.height}</dd>
                <dt className="text-steel">색 수</dt><dd>{result.before.colors.toLocaleString()}색</dd>
                <dt className="text-steel">반투명 픽셀</dt><dd>{result.before.semiTransparent.toLocaleString()}개</dd>
                <dt className="text-steel">팔레트 밖 픽셀</dt><dd>{result.before.offPalette.toLocaleString()}개</dd>
                <dt className="text-steel">찾은 격자</dt>
                <dd>{result.before.grid.cellX === 1 && result.before.grid.cellY === 1 ? "없음 (1배)" : `${result.before.grid.cellX}×${result.before.grid.cellY}칸 (시작 ${result.before.grid.offsetX},${result.before.grid.offsetY})`}</dd>
              </dl>
            </section>

            <section aria-label="교정 후" className="flex flex-col gap-3 rounded-2xl border border-hairline p-5">
              <h3 className="font-semibold">
                교정 후 · {result.sprite.width}×{result.sprite.height}{" "}
                <span className={`ml-1 rounded-full px-2 py-0.5 text-xs font-bold ${fails.length ? "bg-red-50 text-red-600" : "bg-ok-bg text-ok"}`}>{fails.length ? "불합격" : "게임에 넣을 수 있음"}</span>
              </h3>
              <div className="flex aspect-square items-center justify-center rounded-xl bg-surface p-3">
                {result.sprite.width > 0 && (
                  // 교정 전 이미지와 같은 크기로 보이게 칸을 꽉 채운다 (정수 배로 그린 뒤 CSS로 맞춤, 최근접)
                  <SpriteCanvas
                    sprite={result.sprite}
                    palette={palette.colors}
                    scale={Math.max(1, Math.ceil(640 / Math.max(result.sprite.width, result.sprite.height)))}
                    label="교정한 그림"
                    className="h-full w-full object-contain [image-rendering:pixelated]"
                  />
                )}
              </div>
              <ul className="text-sm text-charcoal">
                <li>① 격자 {result.report.cell.x}×{result.report.cell.y}칸 → {result.report.from.width}×{result.report.from.height}을 {result.sprite.width}×{result.sprite.height}으로</li>
                <li>② 색 {result.report.colorsBefore.toLocaleString()}색 → {result.report.colorsAfter}색 (팔레트 색으로 바뀐 픽셀 {result.report.movedPixels.toLocaleString()}개)</li>
                <li>③ 반투명 {result.report.semiTransparent.toLocaleString()}개 → 0개</li>
              </ul>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={async () => download(`${src.name}_교정.png`, await spritePng(result.sprite, palette.colors))} className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white hover:bg-charcoal">
                  PNG 내려받기 (1배)
                </button>
                <button
                  type="button"
                  onClick={() => download(`${src.name}_교정.txt`, new Blob([`; ${src.name} 교정 결과 (${palette.name})\n${result.sprite.rows.join("\n")}\n`], { type: "text/plain" }))}
                  className="rounded-full border border-ink px-4 py-2 text-sm font-semibold hover:bg-surface"
                >
                  격자 코드 내려받기
                </button>
              </div>
              {result.sprite.width > 0 && (
                <ShareButton key={`${src.url}|${palette.name}`} payload={{ kind: "sprite", name: src.name, palette: palette.colors, rows: result.sprite.rows }} />
              )}
            </section>
          </div>

          {result.sprite.width > 0 && <CompareView src={src.url} sprite={result.sprite} palette={palette.colors} report={result.report} />}

          <section aria-label="아트 검사 결과" className="rounded-2xl border border-hairline p-5">
            <h3 className="mb-2 font-semibold">아트 검사 ① {fails.length ? `불합격 ${fails.length}건` : result.issues.length ? `통과 (경고 ${result.issues.length}건)` : "통과"}</h3>
            <ul className="flex flex-col gap-1 text-sm">
              {result.issues.map((i) => (
                <li key={i.rule}>
                  <span className={`mr-1 rounded-full px-2 py-0.5 text-xs font-bold ${i.level === "fail" ? "bg-red-50 text-red-600" : "bg-amber-50 text-amber-700"}`}>{i.level === "fail" ? "불합격" : "경고"}</span>
                  {i.message}
                </li>
              ))}
              {result.issues.length === 0 && <li className="text-steel">모든 규칙을 지켰습니다.</li>}
            </ul>
            <p className="mt-2 text-xs text-stone">외톨이 픽셀·명암 같은 그림 자체의 문제는 자동으로 고치지 않습니다. 위치를 보고 손으로 고치거나 다시 생성하세요.</p>
          </section>

          {result.sprite.width > 0 && (
            <PrescriptionPanel
              key={`${src.url}|${palette.name}|${target}`}
              request={{
                name: src.name,
                palette: palette.colors,
                rows: result.sprite.rows,
                before: { width: result.before.width, height: result.before.height, colors: result.before.colors, semiTransparent: result.before.semiTransparent, offPalette: result.before.offPalette, cell: result.before.grid.cellX },
                issues: result.issues,
              }}
            />
          )}

          {preview && (
            <section aria-label="게임 미리보기" className="flex flex-col gap-3">
              <h3 className="text-xl font-bold tracking-tight">게임 안에서 보기</h3>
              <p className="text-sm text-steel">고친 그림을 예시 러너의 주인공 자리에 넣었습니다. 화면 1칸 = 그림 1칸입니다.</p>
              <GamePlayer key={`${src.url}|${palette.name}|${target}`} game={preview.game} palettes={preview.palettes} />
            </section>
          )}
        </>
      )}
    </div>
  );
}
