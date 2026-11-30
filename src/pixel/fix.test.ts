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
  const img = new Uint8ClampedArray(W * H * 4);
  for (let y = pad; y < H; y++)
    for (let x = pad; x < W; x++) {
      const s = (Math.floor((y - pad) / n) * src.width + Math.floor((x - pad) / n)) * 4;
      img.set(src.data.subarray(s, s + 4), (y * W + x) * 4);
    }
  return blur({ width: W, height: H, data: img });
}

/** 가우스형 흐림(σ≈1, 이항 [1,4,6,4,1]) */
function blur({ width: W, height: H, data }: Rgba): Rgba {
  let img = data;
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

/** AI 이미지처럼 칸 크기가 들쭉날쭉: 칸마다 widths를 돌려 가며 쓰고(평균 12.5px), 가우스 흐림 */
function driftingAiImage(src: Rgba, widths: number[], heights: number[]): Rgba {
  const xs = [0], ys = [0];
  for (let i = 0; i < src.width; i++) xs.push(xs[i] + widths[i % widths.length]);
  for (let i = 0; i < src.height; i++) ys.push(ys[i] + heights[i % heights.length]);
  const W = xs.at(-1)!, H = ys.at(-1)!;
  const data = new Uint8ClampedArray(W * H * 4);
  for (let cy = 0; cy < src.height; cy++)
    for (let cx = 0; cx < src.width; cx++)
      for (let y = ys[cy]; y < ys[cy + 1]; y++)
        for (let x = xs[cx]; x < xs[cx + 1]; x++) data.set(src.data.subarray((cy * src.width + cx) * 4, (cy * src.width + cx) * 4 + 4), (y * W + x) * 4);
  return blur({ width: W, height: H, data });
}

describe("실제 AI 이미지처럼 칸 크기가 들쭉날쭉할 때 (docs/개선기록/004)", () => {
  const drifting = driftingAiImage(original, [12, 13, 12, 13, 13], [13, 12, 12, 13]);

  it("경계를 따라가며 칸을 나눠 원래 16×16으로 95% 이상 되돌린다", () => {
    const { sprite } = fixImage(drifting, DEFAULT_PALETTE);
    expect([sprite.width, sprite.height]).toEqual([16, 16]);
    const same = sprite.rows.join("").split("").filter((ch, i) => ch === hero.rows.join("")[i]).length;
    expect(same / 256).toBeGreaterThanOrEqual(0.95);
  });

  it("한 방향만 격자를 찾아도 칸은 정사각형이라 다른 방향에 같은 크기를 쓴다", () => {
    const g = diagnose(drifting, DEFAULT_PALETTE).grid;
    expect(g.cellX).toBeGreaterThan(12);
    expect(g.cellX).toBeLessThan(13);
    expect(g.cellY).toBeGreaterThan(12);
    expect(g.cellY).toBeLessThan(13);
  });
});

describe("색 잡음이 낀 AI 그림 (압축·미세한 색 차이, #18)", () => {
  // 결정적인 잡음: 픽셀마다 RGB를 ±10 안에서 흔든다
  const noisy = (() => {
    const img = driftingAiImage(original, [12, 13, 12, 13, 13], [13, 12, 12, 13]);
    let seed = 7;
    const rand = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) % 21) - 10;
    const data = img.data.map((v, i) => (i % 4 === 3 || img.data[i - (i % 4) + 3] === 0 ? v : v + rand()));
    return { ...img, data: new Uint8ClampedArray(data) };
  })();

  it("잡음이 경계를 덮어도 팔레트로 묶은 뒤 다시 찾아 16×16으로 90% 이상 되돌린다", () => {
    const { sprite } = fixImage(noisy, DEFAULT_PALETTE);
    expect([sprite.width, sprite.height]).toEqual([16, 16]);
    const same = sprite.rows.join("").split("").filter((ch, i) => ch === hero.rows.join("")[i]).length;
    expect(same / 256).toBeGreaterThanOrEqual(0.9);
  });

  it("진단도 같은 격자를 보여 준다", () => {
    expect(diagnose(noisy, DEFAULT_PALETTE).grid.cellX).toBeGreaterThan(12);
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

  it("교정 결과가 원본의 어느 영역인지 알려 준다 (겹쳐 보기 정렬용, PR #20 리뷰)", () => {
    // 2px 밀린 4배 그림: 왼쪽 위 2px 반쪽 칸은 잘리고 64×64 영역이 16×16이 된다
    expect(fixImage(fake, DEFAULT_PALETTE).report.area).toEqual({ x: 2, y: 2, width: 64, height: 64 });
    expect(fixImage(original, DEFAULT_PALETTE).report.area).toEqual({ x: 0, y: 0, width: 16, height: 16 });
  });

  it("이미 깨끗한 그림은 그대로 둔다", () => {
    expect(fixImage(original, DEFAULT_PALETTE).sprite.rows).toEqual(hero.rows);
  });

  it("알파가 기준(128)보다 낮으면 투명, 높으면 불투명 팔레트 색", () => {
    const px = new Uint8ClampedArray([26, 20, 35, 127, 26, 20, 35, 128]);
    expect(fixImage({ width: 2, height: 1, data: px }, DEFAULT_PALETTE).sprite.rows).toEqual([".K"]);
  });
});
