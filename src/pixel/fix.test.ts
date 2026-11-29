import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { diagnose, fixImage, type Rgba } from "./fix.ts";
import { parseGrid, toRGBA } from "./grid.ts";
import { DEFAULT_PALETTE } from "./palette.ts";

const hero = (() => {
  const r = parseGrid(readFileSync(new URL("./fixtures/hero.txt", import.meta.url), "utf8"), DEFAULT_PALETTE);
  if (!r.ok) throw new Error(r.errors.join());
  return r.sprite;
})();
const original: Rgba = { width: 16, height: 16, data: toRGBA(hero, DEFAULT_PALETTE) };

/** AI 이미지 흉내: n배 최근접 확대 → 가우스 흐림(σ≈1, 이항 [1,4,6,4,1]) → 왼쪽 위로 pad칸 밀기 (인생싸움 selftest와 같은 방식) */
function fakeAiImage(src: Rgba, n: number, pad: number): Rgba {
  const W = src.width * n + pad, H = src.height * n + pad;
  let img = new Uint8ClampedArray(W * H * 4);
  for (let y = pad; y < H; y++)
    for (let x = pad; x < W; x++) {
      const s = (Math.floor((y - pad) / n) * src.width + Math.floor((x - pad) / n)) * 4;
      img.set(src.data.subarray(s, s + 4), (y * W + x) * 4);
    }
  const K = [1, 4, 6, 4, 1];
  for (const [dx, dy] of [[1, 0], [0, 1]]) {
    const out = new Uint8ClampedArray(img.length);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++)
        for (let c = 0; c < 4; c++) {
          let sum = 0, wsum = 0;
          K.forEach((k, i) => {
            const xx = x + (i - 2) * dx, yy = y + (i - 2) * dy;
            if (xx < 0 || yy < 0 || xx >= W || yy >= H) return;
            sum += img[(yy * W + xx) * 4 + c] * k;
            wsum += k;
          });
          out[(y * W + x) * 4 + c] = Math.round(sum / wsum);
        }
    img = out;
  }
  return { width: W, height: H, data: img };
}
const fake = fakeAiImage(original, 4, 2);

describe("diagnose (교정 전 진단)", () => {
  it("깨끗한 픽셀 그림: 격자 없음(1배), 반투명·팔레트 밖 색 0", () => {
    expect(diagnose(original, DEFAULT_PALETTE)).toMatchObject({
      width: 16,
      height: 16,
      colors: 7,
      semiTransparent: 0,
      offPalette: 0,
      grid: { cellX: 1, cellY: 1 },
    });
  });

  it("AI 흉내 그림: 4×4 격자와 오프셋 2를 찾고, 흐림으로 생긴 색·반투명을 센다", () => {
    const d = diagnose(fake, DEFAULT_PALETTE);
    expect(d.grid).toMatchObject({ cellX: 4, cellY: 4, offsetX: 2, offsetY: 2 });
    expect(d.colors).toBeGreaterThan(30);
    expect(d.semiTransparent).toBeGreaterThan(0);
    expect(d.offPalette).toBeGreaterThan(0);
  });
});

describe("격자 추정의 한계", () => {
  it("경계가 적은 단순한 그림(색 경계 3개)은 우연히 주기에 맞아도 격자로 보지 않는다", () => {
    // 가로 12칸: KKK BBB KKK BBB → 세로 경계 3개, 3칸 주기에 딱 맞는다
    const row = "KKKBBBKKKBBB";
    const d = new Uint8ClampedArray(toRGBA({ width: 12, height: 1, rows: [row] }, DEFAULT_PALETTE));
    expect(diagnose({ width: 12, height: 1, data: d }, DEFAULT_PALETTE).grid).toMatchObject({ cellX: 1, cellY: 1 });
  });
});

describe("fixImage (자동 교정)", () => {
  it("AI 흉내 그림을 원래 16×16 그림으로 97% 이상 되돌린다", () => {
    const { sprite, report } = fixImage(fake, DEFAULT_PALETTE);
    expect([sprite.width, sprite.height]).toEqual([16, 16]);
    const same = sprite.rows.join("").split("").filter((ch, i) => ch === hero.rows.join("")[i]).length;
    expect(same / 256).toBeGreaterThanOrEqual(0.97);
    expect(report).toMatchObject({ from: { width: 66, height: 66 }, cell: { x: 4, y: 4 } });
    // 흐림으로 수백 색이던 것이 팔레트 몇 색으로 줄어든다 (경계에서 한두 색이 섞여 원본 7색보다 조금 많을 수 있다)
    expect(report.colorsBefore).toBeGreaterThan(100);
    expect(report.colorsAfter).toBeLessThanOrEqual(9);
  });

  it("이미 깨끗한 그림은 그대로 둔다", () => {
    expect(fixImage(original, DEFAULT_PALETTE).sprite.rows).toEqual(hero.rows);
  });

  it("알파가 기준(128)보다 낮으면 투명, 높으면 불투명 팔레트 색", () => {
    const px = new Uint8ClampedArray([26, 20, 35, 127, 26, 20, 35, 128]);
    expect(fixImage({ width: 2, height: 1, data: px }, DEFAULT_PALETTE).sprite.rows).toEqual([".K"]);
  });
});
