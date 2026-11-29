export type PaletteColor = { key: string; hex: string; role: string };
export type Palette = readonly PaletteColor[];

// shortcut: 시작용 16색 팔레트(미확정), 기획서 10절에서 팔레트가 정해지면 바꾼다.
export const DEFAULT_PALETTE: Palette = [
  { key: "K", hex: "#1a1423", role: "외곽선" },
  { key: "D", hex: "#3b2f4a", role: "깊은 그늘" },
  { key: "G", hex: "#8b8fa3", role: "회색" },
  { key: "W", hex: "#f4f1e8", role: "흰색·하이라이트" },
  { key: "S", hex: "#f2c6a0", role: "피부" },
  { key: "s", hex: "#d9966b", role: "피부 그늘" },
  { key: "R", hex: "#c8453c", role: "빨강" },
  { key: "r", hex: "#8a2b2e", role: "빨강 그늘" },
  { key: "B", hex: "#4f7cc9", role: "파랑" },
  { key: "b", hex: "#2f4c8a", role: "파랑 그늘" },
  { key: "Y", hex: "#f2d24b", role: "노랑" },
  { key: "y", hex: "#c9952e", role: "노랑 그늘" },
  { key: "N", hex: "#6b4a33", role: "갈색" },
  { key: "n", hex: "#45301f", role: "갈색 그늘" },
  { key: "L", hex: "#7fc26b", role: "초록" },
  { key: "l", hex: "#3f7a4a", role: "초록 그늘" },
];

export function rgb(hex: string): [number, number, number] {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
}

/** 밝기 0~255 (ITU-R BT.601) */
export function luminance(hex: string): number {
  const [r, g, b] = rgb(hex);
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

/** 사용자가 올린 팔레트 JSON 검사 (신뢰 경계). 형식: {"colors":[{"key","hex","role"}]} */
export function parsePalette(input: unknown): { ok: true; palette: Palette } | { ok: false; errors: string[] } {
  const colors = typeof input === "object" && input !== null && "colors" in input ? input.colors : undefined;
  if (!Array.isArray(colors) || colors.length === 0) return { ok: false, errors: ["colors 배열에 색이 1개 이상 필요"] };
  const errors: string[] = [];
  const seen = new Set<string>();
  const palette: PaletteColor[] = [];
  colors.forEach((c: unknown, i) => {
    const at = `${i + 1}번째 색`;
    const { key, hex, role } = (typeof c === "object" && c !== null ? c : {}) as Record<string, unknown>;
    if (typeof key !== "string" || [...key].length !== 1 || key === "." || !key.trim())
      return errors.push(`${at}: key는 한 글자여야 한다 (받은 값 ${JSON.stringify(key)})`);
    const h = typeof hex === "string" ? hex.trim().replace(/^#/, "").toLowerCase() : "";
    if (!/^[0-9a-f]{6}$/.test(h)) return errors.push(`${at}: hex는 #rrggbb여야 한다 (받은 값 ${JSON.stringify(hex)})`);
    if (seen.has(key)) return errors.push(`${at}: key '${key}'가 겹친다`);
    seen.add(key);
    palette.push({ key, hex: `#${h}`, role: typeof role === "string" ? role : "" });
  });
  return errors.length ? { ok: false, errors } : { ok: true, palette };
}
