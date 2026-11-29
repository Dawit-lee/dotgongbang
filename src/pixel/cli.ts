// 사용: pnpm check:art <그림.txt> [--size 16x16]
// 개발 에이전트와 서비스 에이전트가 같은 검사기를 쓴다. 불합격이 하나라도 있으면 종료 코드 1.
import { readFileSync } from "node:fs";
import { checkArt } from "./checkArt.ts";
import { parseGrid } from "./grid.ts";
import { DEFAULT_PALETTE } from "./palette.ts";

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--"));
const sizeArg = args[args.indexOf("--size") + 1];
const [width, height] = (args.includes("--size") ? sizeArg : "16x16").split("x").map(Number);
if (!file || !width || !height) {
  console.error("사용: pnpm check:art <그림.txt> [--size 16x16]");
  process.exit(2);
}

const parsed = parseGrid(readFileSync(file, "utf8"), DEFAULT_PALETTE);
if (!parsed.ok) {
  parsed.errors.forEach((e) => console.log(`FAIL parse ${e}`));
  process.exit(1);
}
const issues = checkArt(parsed.sprite, DEFAULT_PALETTE, { width, height });
issues.forEach((i) => console.log(`${i.level.toUpperCase()} ${i.rule} ${i.message}`));
console.log(issues.length ? `${file}: 문제 ${issues.length}개` : `${file}: 통과`);
process.exit(issues.some((i) => i.level === "fail") ? 1 : 0);
