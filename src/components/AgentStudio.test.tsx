// @vitest-environment jsdom
import { json, streamResponse } from "./test-setup.ts";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import caveRunner from "@/game/fixtures/cave-runner.json" with { type: "json" };
import { validateSpec } from "@/game/spec.ts";
import { AgentStudio } from "./AgentStudio";

// 캔버스는 jsdom에 없다. 게임 화면은 E2E에서 본다
vi.mock("./GamePlayer", () => ({ GamePlayer: ({ game }: { game: { spec: { title: string } } }) => <div role="img" aria-label={`${game.spec.title} 게임 화면`} /> }));

const r = validateSpec(caveRunner);
if (!r.ok) throw new Error("fixture");
const game = r.game;
const ev = (e: object) => JSON.stringify(e) + "\n";
const fail = { rule: "outline", level: "fail", message: "hero 1번 프레임: 바깥 테두리 중 어두운 칸 0%" };

async function submit(text = "박쥐를 피하는 동굴 러너") {
  await userEvent.type(screen.getByLabelText("만들고 싶은 게임"), text);
  await userEvent.click(screen.getByRole("button", { name: "게임 만들기" }));
}

describe("AgentStudio", () => {
  it("진행 기록을 줄 단위로 그리고(줄이 청크 사이에 잘려 와도), 통과하면 게임과 공유 버튼을 보여 준다", async () => {
    const lines = ev({ type: "attempt", attempt: 1 }) + ev({ type: "check", attempt: 1, stage: "art", issues: [fail] }) + ev({ type: "attempt", attempt: 2 }) + ev({ type: "done", attempt: 2, game, stats: { survival: 1, jumpHeight: 54 } });
    const cut = lines.length / 2 + 3; // 줄 중간에서 자른다
    const fetch = vi.fn(async () => streamResponse([lines.slice(0, cut), lines.slice(cut)]));
    vi.stubGlobal("fetch", fetch);
    render(<AgentStudio />);

    await submit();

    expect(fetch).toHaveBeenCalledWith("/api/generate", expect.objectContaining({ body: JSON.stringify({ prompt: "박쥐를 피하는 동굴 러너" }) }));
    const log = await screen.findByRole("list", { name: "에이전트 기록" });
    expect(log).toHaveTextContent("시도 1");
    expect(log).toHaveTextContent("✗ 그림 검사 ① ② 불합격 1건");
    expect(within(log).getByText(fail.message)).toBeInTheDocument();
    expect(log).toHaveTextContent("✓ 통과 · 봇 생존 100%, 점프 54px");
    expect(screen.getByRole("img", { name: "동굴 러너 게임 화면" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "이 게임 공유 링크 만들기" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "게임 만들기" })).toBeEnabled();
  });

  it("3번 모두 떨어지면 다시 해 보라고 알린다", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => streamResponse([ev({ type: "failed", attempts: 3 })])));
    render(<AgentStudio />);
    await submit();
    expect(await screen.findByText("✗ 3번 시도했지만 통과하지 못했습니다")).toBeInTheDocument();
    expect(screen.getByText(/설명을 조금 바꿔 다시 시도/)).toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it.each([
    [400, { error: "게임 설명은 2~200자로 적어 주세요" }, "게임 설명은 2~200자로"],
    [429, { error: "요청이 너무 많습니다. 10분 뒤에 다시 해 주세요" }, "요청이 너무 많습니다"],
    [503, { error: "서버에 ANTHROPIC_API_KEY가 설정되지 않았습니다" }, "ANTHROPIC_API_KEY"],
  ])("API가 %i이면 서버가 준 이유를 보여 준다", async (status, body, text) => {
    vi.stubGlobal("fetch", vi.fn(async () => json(body, status)));
    render(<AgentStudio />);
    await submit();
    expect(await screen.findByRole("alert")).toHaveTextContent(text);
  });

  it("연결이 끊기면 알리고 버튼을 다시 연다", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("Failed to fetch"))));
    render(<AgentStudio />);
    await submit();
    expect(await screen.findByRole("alert")).toHaveTextContent("연결이 끊겼습니다");
    expect(screen.getByRole("button", { name: "게임 만들기" })).toBeEnabled();
  });

  it("입력 검증: 2~200자 제한을 입력 칸에 건다 (서버도 같은 한도로 400, route.test.ts)", () => {
    render(<AgentStudio />);
    const input = screen.getByLabelText("만들고 싶은 게임");
    expect(input).toBeRequired();
    expect(input).toHaveAttribute("minlength", "2");
    expect(input).toHaveAttribute("maxlength", "200");
  });

  it("예시 버튼은 입력 칸을 채운다", async () => {
    render(<AgentStudio />);
    await userEvent.click(screen.getByRole("button", { name: "눈 덮인 산을 달리는 펭귄" }));
    expect(screen.getByLabelText("만들고 싶은 게임")).toHaveValue("눈 덮인 산을 달리는 펭귄");
  });
});
