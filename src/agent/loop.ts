import { checkPlay, type PlayStats } from "../game/play.ts";
import { validateSpec, type Game } from "../game/spec.ts";
import { checkAnimation } from "../pixel/checkAnimation.ts";
import { checkArt, type Issue } from "../pixel/checkArt.ts";
import { DEFAULT_PALETTE } from "../pixel/palette.ts";
import { toSpec } from "./draft.ts";

export const MAX_ATTEMPTS = 3; // 참고 영상의 "약 3번 다시 뽑고 고른다"
export const PROMPT_LIMIT = { min: 2, max: 200 }; // 사용자가 적는 게임 설명 글자 수
const HERO_SIZE = { width: 16, height: 16 };
const MAX_OBSTACLE = 16;

/** 다시 물어도 소용없는 오류(키 없음·틀린 키 등). 루프는 재시도하지 않고 바로 끝낸다 */
export class FatalError extends Error {}

/** 대화를 이어 가는 디자이너. 메시지를 받아 초안(JSON)을 돌려준다. 실제로는 Claude, 테스트에서는 가짜 */
export type Designer = (message: string) => Promise<unknown>;

export type Stage = "spec" | "art" | "play";
export type AgentEvent =
  | { type: "attempt"; attempt: number }
  | { type: "check"; attempt: number; stage: Stage; issues: Issue[] }
  | { type: "error"; attempt: number; message: string }
  | { type: "done"; attempt: number; game: Game; stats: PlayStats }
  | { type: "failed"; attempts: number };

const LABEL: Record<Stage, string> = { spec: "스펙", art: "그림", play: "플레이" };

/** 그림 검사 ① ②. 메시지 앞에 어느 그림 몇 번 프레임인지 붙인다 */
function checkSprites(game: Game): Issue[] {
  const { spec, sprites } = game;
  const issues: Issue[] = [];
  for (const [name, frames] of Object.entries(sprites)) {
    const isHero = name === spec.player.sprite;
    frames.forEach((s, i) => {
      const at = `${name} ${i + 1}번 프레임`;
      if (!isHero && (s.width > MAX_OBSTACLE || s.height > MAX_OBSTACLE))
        issues.push({ rule: "size", level: "fail", message: `${at}: 크기 ${s.width}×${s.height} (장애물은 ${MAX_OBSTACLE}×${MAX_OBSTACLE} 이하)` });
      const size = isHero ? HERO_SIZE : { width: s.width, height: s.height };
      issues.push(...checkArt(s, DEFAULT_PALETTE, size).map((x) => ({ ...x, message: `${at}: ${x.message}` })));
    });
    if (isHero && frames.length > 1)
      issues.push(...checkAnimation(frames, "run").map((x) => ({ ...x, message: `${name} 달리기: ${x.message}` })));
  }
  return issues;
}

function feedback(stage: Stage, issues: Issue[]) {
  const line = (i: Issue) => `- [${LABEL[stage]}] ${i.message}`;
  const fails = issues.filter((i) => i.level === "fail").map(line);
  const warns = issues.filter((i) => i.level === "warn").map(line);
  return [
    "검사에서 불합격했다. 지적된 곳만 고치고 나머지는 유지해 전체 결과를 다시 내라.",
    ...fails,
    ...(warns.length ? ["참고(경고, 되도록 같이 고친다):", ...warns] : []),
  ].join("\n");
}

const failed = (issues: Issue[]) => issues.some((i) => i.level === "fail");

/**
 * 에이전트 루프: 초안 → 스펙 검증 → 그림 검사 → 플레이 검사. 떨어지면 이유를 돌려주고 다시 묻는다.
 * 어느 단계에서 떨어지면 뒤 단계는 하지 않는다 (틀린 그림으로 플레이 검사를 돌리지 않는다).
 */
export async function runAgent(prompt: string, designer: Designer, emit: (e: AgentEvent) => void): Promise<{ ok: true; game: Game } | { ok: false }> {
  let message = prompt;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    emit({ type: "attempt", attempt });
    let draft: unknown;
    try {
      draft = await designer(message);
    } catch (e) {
      const text = e instanceof Error ? e.message : String(e);
      emit({ type: "error", attempt, message: text });
      if (e instanceof FatalError) {
        emit({ type: "failed", attempts: attempt });
        return { ok: false };
      }
      message = `응답을 쓰지 못했다 (${text}). 같은 요청으로 전체 결과를 다시 내라.`;
      continue;
    }

    const v = validateSpec(toSpec(draft));
    const specIssues: Issue[] = v.ok ? [] : v.errors.map((message) => ({ rule: "schema", level: "fail", message }));
    emit({ type: "check", attempt, stage: "spec", issues: specIssues });
    if (!v.ok) {
      message = feedback("spec", specIssues);
      continue;
    }

    const art = checkSprites(v.game);
    emit({ type: "check", attempt, stage: "art", issues: art });
    if (failed(art)) {
      message = feedback("art", art);
      continue;
    }

    const play = checkPlay(v.game);
    emit({ type: "check", attempt, stage: "play", issues: play.issues });
    if (failed(play.issues)) {
      message = feedback("play", play.issues);
      continue;
    }

    emit({ type: "done", attempt, game: v.game, stats: play.stats });
    return { ok: true, game: v.game };
  }
  emit({ type: "failed", attempts: MAX_ATTEMPTS });
  return { ok: false };
}
