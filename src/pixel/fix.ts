// AI가 만든 픽셀아트 이미지를 진단하고 게임용으로 자동 교정한다.
// 인생싸움 tools/pixel_check(pixlib.py, fix.py)를 옮긴 것. 알고리즘을 바꾸면 그쪽과 결과가 달라진다.
import { TRANSPARENT, type Sprite } from "./grid.ts";
import { rgb, type Palette } from "./palette.ts";

/** ImageData와 같은 모양 (캔버스에서 바로 받는다) */
export type Rgba = { width: number; height: number; data: Uint8ClampedArray };

export type Grid = { cellX: number; cellY: number; offsetX: number; offsetY: number };
export type Diagnosis = { width: number; height: number; colors: number; semiTransparent: number; offPalette: number; grid: Grid };
export type FixReport = {
  from: { width: number; height: number };
  cell: { x: number; y: number };
  colorsBefore: number;
  colorsAfter: number;
  movedPixels: number; // 팔레트 색으로 바뀐 원본 픽셀 수
  worstDistance: number; // 바뀐 색 중 가장 먼 거리 (RGB)
  semiTransparent: number;
};

const MAX_CELL = 32; // AI 이미지는 1024px에 32칸 그림처럼 칸이 크다 (인생싸움은 16)

/** 픽셀 하나를 숫자 하나로. 완전 투명은 색을 따지지 않고 0 */
const pack = (d: Uint8ClampedArray, i: number) => (d[i + 3] === 0 ? 0 : ((d[i] << 24) | (d[i + 1] << 16) | (d[i + 2] << 8) | d[i + 3]) >>> 0);
const unpack = (p: number) => [p >>> 24, (p >>> 16) & 255, (p >>> 8) & 255, p & 255];
const diff = (a: number, b: number) => {
  if (a === b) return 0;
  const x = unpack(a), y = unpack(b);
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2], x[3] - y[3]);
};

/** 한 줄의 차이값 중 이웃보다 큰 것(흐린 경계의 가운데)만 더한다 */
function nmsAdd(acc: number[], d: number[], base: number) {
  d.forEach((v, i) => {
    if (v && (i === 0 || v >= d[i - 1]) && (i === d.length - 1 || v > d[i + 1])) acc[base + i] += v;
  });
}

/** 경계 에너지가 주기 p에 얼마나 몰렸나(0~1)와 그 위상(오프셋) */
function resultant(posE: [number, number][], p: number): [number, number] {
  let c = 0, s = 0, tot = 0;
  const k = (2 * Math.PI) / p;
  for (const [x, e] of posE) {
    c += e * Math.cos(k * x);
    s += e * Math.sin(k * x);
    tot += e;
  }
  if (!tot) return [0, 0];
  const off = Math.round((((Math.atan2(s, c) / k) % p) + p) % p * 100) / 100;
  return [Math.hypot(c, s) / tot, off % p];
}

/** 한 축의 칸 크기 추정 → [주기, 오프셋]. 못 찾으면 주기 1 */
function axisPeriod(energy: number[]): [number, number] {
  const posE = energy.flatMap((e, x) => (e > 0 ? [[x, e] as [number, number]] : []));
  if (posE.length < 4) return [1, 0]; // 경계 2~3개는 어떤 주기에든 우연히 딱 맞을 수 있다
  const top = Math.min(MAX_CELL, energy.length / 2);
  const best: [number, number, number][] = [];
  for (let p = 2; p <= top + 1e-9; p = Math.round((p + 0.02) * 100) / 100) best.push([p, ...resultant(posE, p)]);
  if (!best.length) return [1, 0];
  const rmax = Math.max(...best.map((b) => b[1]));
  // 경계가 적으면 우연히 몰릴 수 있어 기준을 높인다. 원본(pixlib)은 상한이 없어 유효 경계 9개 미만이면 기준이 1을 넘어
  // 완벽한 격자도 놓쳤다(docs/개선기록/003). 0.95로 막는다
  const tot = posE.reduce((n, [, e]) => n + e, 0);
  const neff = (tot * tot) / posE.reduce((n, [, e]) => n + e * e, 0);
  if (rmax < Math.max(0.3, Math.min(0.95, 3 / Math.sqrt(neff)))) return [1, 0];
  // 4배 격자면 2도 몰린다 → 비슷하게 몰린 것 중 가장 큰 주기, 그 근처 국소 최대로 다듬기
  const [p0] = best.filter((b) => b[1] >= rmax * 0.9).reduce((a, b) => (b[0] > a[0] ? b : a));
  let [p, , off] = best.filter((b) => Math.abs(b[0] - p0) <= 0.1).reduce((a, b) => (b[1] > a[1] ? b : a));
  if (Math.abs(p - Math.round(p)) <= 0.04) {
    p = Math.round(p);
    [, off] = resultant(posE, p);
  }
  return [p, off];
}

function estimateGrid(px: number[], w: number, h: number): Grid {
  const ex = Array<number>(w).fill(0), ey = Array<number>(h).fill(0);
  for (let y = 0; y < h; y++) nmsAdd(ex, Array.from({ length: w - 1 }, (_, i) => diff(px[y * w + i], px[y * w + i + 1])), 1);
  for (let x = 0; x < w; x++) nmsAdd(ey, Array.from({ length: h - 1 }, (_, i) => diff(px[i * w + x], px[(i + 1) * w + x])), 1);
  const [cellX, offsetX] = axisPeriod(ex);
  const [cellY, offsetY] = axisPeriod(ey);
  return { cellX, cellY, offsetX, offsetY };
}

const pixels = (img: Rgba) => Array.from({ length: img.width * img.height }, (_, i) => pack(img.data, i * 4));

/** 가장 가까운 팔레트 색 (결과를 기억해 둔다) */
function nearest(palette: Palette) {
  const cols = palette.map((c) => ({ key: c.key, rgb: rgb(c.hex) }));
  const cache = new Map<number, { key: string; d: number }>();
  return (p: number) => {
    const rgbOnly = p >>> 8;
    let hit = cache.get(rgbOnly);
    if (!hit) {
      const [r, g, b] = unpack(p);
      hit = cols.reduce((best, c) => {
        const d = Math.hypot(r - c.rgb[0], g - c.rgb[1], b - c.rgb[2]);
        return d < best.d ? { key: c.key, d } : best;
      }, { key: "", d: Infinity });
      cache.set(rgbOnly, hit);
    }
    return hit;
  };
}

export function diagnose(img: Rgba, palette: Palette): Diagnosis {
  const px = pixels(img);
  const inPalette = new Set(palette.map((c) => (rgb(c.hex)[0] << 16) | (rgb(c.hex)[1] << 8) | rgb(c.hex)[2]));
  let semi = 0, off = 0;
  const colors = new Set<number>();
  for (const p of px) {
    const a = p & 255;
    if (!p) continue;
    colors.add(p);
    if (a < 255) semi++;
    if (!inPalette.has(p >>> 8)) off++;
  }
  return { width: img.width, height: img.height, colors: colors.size, semiTransparent: semi, offPalette: off, grid: estimateGrid(px, img.width, img.height) };
}

/**
 * ① 격자 찾아 한 칸 = 한 색(칸 가운데 픽셀은 3표) ② 팔레트 색으로 묶기 ③ 알파 0/255.
 * 픽셀마다 먼저 팔레트로 묶은 뒤 칸 다수결을 해서, 흐린 그림도 팔레트 색끼리 겨루게 한다.
 * 외톨이 픽셀은 고치지 않는다 (검사기가 위치를 알려 준다).
 */
export function fixImage(img: Rgba, palette: Palette, alphaCut = 128): { sprite: Sprite; report: FixReport } {
  const { width: w, height: h } = img;
  const px = pixels(img);
  const near = nearest(palette);
  let moved = 0, worst = 0, semi = 0;
  const snapped = px.map((p) => {
    const a = p & 255;
    if (a > 0 && a < 255) semi++;
    if (!p || a < alphaCut) return TRANSPARENT;
    const { key, d } = near(p);
    if (d) {
      moved++;
      worst = Math.max(worst, d);
    }
    return key;
  });

  const { cellX: gx, cellY: gy, offsetX: ox, offsetY: oy } = estimateGrid(px, w, h);
  const cellOf = (v: number, g: number, o: number) => (g > 1 ? (v + 0.5 - o) / g : v + 0.5);
  const votes = new Map<string, Map<string, number>>();
  const xs = new Set<number>(), ys = new Set<number>();
  for (let y = 0; y < h; y++) {
    const fy = cellOf(y, gy, oy), cy = Math.floor(fy);
    ys.add(cy);
    for (let x = 0; x < w; x++) {
      const fx = cellOf(x, gx, ox), cx = Math.floor(fx);
      xs.add(cx);
      const inner = fx - cx >= 0.25 && fx - cx < 0.75 && fy - cy >= 0.25 && fy - cy < 0.75;
      const v = votes.get(`${cx},${cy}`) ?? new Map<string, number>();
      const k = snapped[y * w + x];
      v.set(k, (v.get(k) ?? 0) + (inner ? 3 : 1));
      votes.set(`${cx},${cy}`, v);
    }
  }
  const colsX = [...xs].sort((a, b) => a - b), rowsY = [...ys].sort((a, b) => a - b);
  let grid = rowsY.map((cy) =>
    colsX.map((cx) => {
      const v = votes.get(`${cx},${cy}`)!;
      return [...v].reduce((a, b) => (b[1] > a[1] ? b : a))[0];
    }),
  );
  // 가장자리에 걸친 반쪽 칸 줄이 전부 투명이면 잘라 낸다
  const count = (n: number, g: number, o: number, c: number) => Array.from({ length: n }, (_, v) => Math.floor(cellOf(v, g, o))).filter((x) => x === c).length;
  const full = (g: number) => (g > 1 ? Math.round(g) : 1);
  const emptyRow = (r: string[]) => r.every((k) => k === TRANSPARENT);
  const emptyCol = (i: number) => grid.every((r) => r[i] === TRANSPARENT);
  const cut = { top: 0, bottom: grid.length, left: 0, right: colsX.length };
  if (count(h, gy, oy, rowsY[0]) < full(gy) && emptyRow(grid[0])) cut.top = 1;
  if (count(h, gy, oy, rowsY.at(-1)!) < full(gy) && emptyRow(grid.at(-1)!)) cut.bottom--;
  if (count(w, gx, ox, colsX[0]) < full(gx) && emptyCol(0)) cut.left = 1;
  if (count(w, gx, ox, colsX.at(-1)!) < full(gx) && emptyCol(colsX.length - 1)) cut.right--;
  grid = grid.slice(cut.top, cut.bottom).map((r) => r.slice(cut.left, cut.right));

  const rows = grid.map((r) => r.join(""));
  const sprite = { width: rows[0]?.length ?? 0, height: rows.length, rows };
  return {
    sprite,
    report: {
      from: { width: w, height: h },
      cell: { x: gx, y: gy },
      colorsBefore: new Set(px.filter(Boolean)).size,
      colorsAfter: new Set(rows.join("").replaceAll(TRANSPARENT, "")).size,
      movedPixels: moved,
      worstDistance: Math.round(worst),
      semiTransparent: semi,
    },
  };
}
