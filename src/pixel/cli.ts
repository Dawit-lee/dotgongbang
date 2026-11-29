// 사용: pnpm check:art <그림.txt> [더 많은 프레임.txt ...] [--size 16x16] [--motion idle|run]
// 그림 하나는 아트 검사 ①, 여러 장이면 장마다 ①을 하고 묶음으로 애니메이션 검사 ②까지 한다.
// 개발 에이전트와 서비스 에이전트가 같은 검사기를 쓴다. 불합격이 하나라도 있으면 종료 코드 1.
import { readFileSync } from "node:fs";
import { checkAnimation, type Motion } from "./checkAnimation.ts";
import { checkArt, type Issue } from "./checkArt.ts";
import { parseGrid, type Sprite } from "./grid.ts";
import { DEFAULT_PALETTE } from "./palette.ts";

const args = process.argv.slice(2);
const opt = (name: string, fallback: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const files = args.filter((a, i) => !a.startsWith("--") && !args[i - 1]?.startsWith("--"));
const [width, height] = opt("--size", "16x16").split("x").map(Number);
const motion = opt("--motion", "idle");
if (!files.length || !width || !height || (motion !== "idle" && motion !== "run")) {
  console.error("사용: pnpm check:art <그림.txt> [프레임.txt ...] [--size 16x16] [--motion idle|run]");
  process.exit(2);
}

let failed = false;
const report = (label: string, issues: Issue[]) => {
  issues.forEach((i) => console.log(`${i.level.toUpperCase()} ${i.rule} ${i.message}`));
  console.log(issues.length ? `${label}: 문제 ${issues.length}개` : `${label}: 통과`);
  failed ||= issues.some((i) => i.level === "fail");
};

const sprites: Sprite[] = [];
for (const file of files) {
  const parsed = parseGrid(readFileSync(file, "utf8"), DEFAULT_PALETTE);
  if (!parsed.ok) {
    parsed.errors.forEach((e) => console.log(`FAIL parse ${e}`));
    console.log(`${file}: 읽기 실패`);
    failed = true;
    continue;
  }
  sprites.push(parsed.sprite);
  report(file, checkArt(parsed.sprite, DEFAULT_PALETTE, { width, height }));
}
if (files.length > 1 && sprites.length === files.length) report(`애니메이션(${motion}) ${files.length}프레임`, checkAnimation(sprites, motion as Motion));
process.exit(failed ? 1 : 0);
