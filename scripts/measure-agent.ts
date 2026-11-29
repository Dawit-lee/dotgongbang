// 에이전트를 실제 Claude로 여러 판 돌려 성공률·시간·토큰·비용을 잰다. 돈이 든다.
// 사용: pnpm measure:agent [판 수, 기본 5]
// 결과: docs/측정/에이전트_측정_<날짜>.jsonl (판마다 한 줄) + 화면에 요약 표
import { mkdirSync, appendFileSync } from "node:fs";
import { claudeDesigner, MODEL } from "../src/agent/claude.ts";
import { runAgent, type AgentEvent } from "../src/agent/loop.ts";

const PROMPTS = [
  "박쥐를 피하는 동굴 러너",
  "눈 덮인 산을 달리는 펭귄",
  "선인장을 넘는 사막 여우",
  "밤의 지붕 위를 달리는 고양이",
  "버섯을 넘는 숲속 토끼",
  "소화전을 피하는 배달 로봇",
];
// 1백만 토큰당 달러 (claude-opus-5-5, 2026-11 기준). 캐시 쓰기는 입력의 1.25배
const PRICE = { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 };

const n = Number(process.argv[2] ?? 5);
const day = new Date().toISOString().slice(0, 10).replaceAll("-", "");
mkdirSync("docs/측정", { recursive: true });
const out = `docs/측정/에이전트_측정_${day}.jsonl`;

const rows: string[] = [];
for (const prompt of PROMPTS.slice(0, n)) {
  const tokens = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, calls: 0 };
  const events: AgentEvent[] = [];
  const started = Date.now();
  const result = await runAgent(
    prompt,
    claudeDesigner(undefined, (u) => {
      tokens.calls++;
      tokens.input += u.input_tokens;
      tokens.output += u.output_tokens;
      tokens.cacheRead += u.cache_read_input_tokens ?? 0;
      tokens.cacheWrite += u.cache_creation_input_tokens ?? 0;
    }),
    (e) => events.push(e),
  );
  const seconds = (Date.now() - started) / 1000;
  const usd =
    (tokens.input * PRICE.input + tokens.output * PRICE.output + tokens.cacheRead * PRICE.cacheRead + tokens.cacheWrite * PRICE.cacheWrite) / 1e6;
  const attempts = events.filter((e) => e.type === "attempt").length;
  const fails = events.flatMap((e) =>
    e.type === "check" ? e.issues.filter((i) => i.level === "fail").map((i) => `${e.attempt}:${e.stage}:${i.message}`) : e.type === "error" ? [`${e.attempt}:error:${e.message}`] : [],
  );
  const warns = events.flatMap((e) => (e.type === "check" ? e.issues.filter((i) => i.level === "warn").map((i) => `${e.attempt}:${e.stage}:${i.message}`) : []));
  const done = events.find((e) => e.type === "done");
  appendFileSync(
    out,
    JSON.stringify({ model: MODEL, prompt, ok: result.ok, attempts, seconds, tokens, usd, fails, warns, stats: done?.type === "done" ? done.stats : null, spec: result.ok ? result.game.spec : null }) + "\n",
  );
  const title = result.ok ? result.game.spec.title : "-";
  rows.push(`| ${prompt} | ${result.ok ? "통과" : "실패"} | ${attempts} | ${seconds.toFixed(1)}초 | ${tokens.output} | $${usd.toFixed(3)} | ${title} |`);
  console.log(rows.at(-1));
}
console.log(["", "| 입력 | 결과 | 시도 | 시간 | 출력 토큰 | 비용 | 제목 |", "|---|---|---|---|---|---|---|", ...rows, "", `원본: ${out}`].join("\n"));
