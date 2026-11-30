// @vitest-environment jsdom
import { json } from "./test-setup.ts";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DEFAULT_PALETTE } from "@/pixel/palette.ts";
import { PrescriptionPanel } from "./PrescriptionPanel";

const request = {
  name: "주인공",
  palette: DEFAULT_PALETTE,
  rows: ["KK.", ".KK"],
  before: { width: 215, height: 215, colors: 16332, semiTransparent: 4626, offPalette: 19547, cell: 12.4 },
  issues: [{ rule: "lone", level: "warn" as const, message: "외톨이 픽셀 3개 (첫 위치 6칸 11줄)" }],
};
const prescription = {
  summary: "흐림 때문에 눈이 뭉개졌습니다",
  prompt: "16x16 pixel art sprite of a cave explorer, solid pixels, dark outline",
  avoid: "blur, anti-aliasing, gradient",
  fixes: [{ where: "6칸 11줄", problem: "외톨이 픽셀", how: "옆 칸 색으로 바꿉니다" }],
};

describe("PrescriptionPanel", () => {
  it("보내는 내용을 먼저 알리고, 누르면 그림·진단을 보내 처방(요약·프롬프트·피할 것·손볼 곳)을 보여 준다", async () => {
    const fetch = vi.fn(async () => json(prescription));
    vi.stubGlobal("fetch", fetch);
    render(<PrescriptionPanel request={request} />);
    expect(screen.getByText(/원본 이미지는 보내지 않습니다/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "AI 처방 받기" }));

    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/prescribe");
    expect(JSON.parse(init.body as string)).toMatchObject({ name: "주인공", rows: ["KK.", ".KK"], issues: request.issues });
    const panel = await screen.findByRole("region", { name: "AI 처방 결과" });
    expect(panel).toHaveTextContent(prescription.summary);
    expect(within(panel).getByLabelText("다시 생성할 프롬프트")).toHaveTextContent(prescription.prompt);
    expect(panel).toHaveTextContent(prescription.avoid);
    expect(within(panel).getByRole("listitem")).toHaveTextContent("6칸 11줄 · 외톨이 픽셀 → 옆 칸 색으로 바꿉니다");
  });

  it("받는 동안 버튼을 막는다", async () => {
    let finish!: (r: Response) => void;
    vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>((r) => (finish = r))));
    render(<PrescriptionPanel request={request} />);
    await userEvent.click(screen.getByRole("button", { name: "AI 처방 받기" }));
    expect(screen.getByRole("button", { name: "처방 받는 중… (10~30초)" })).toBeDisabled();
    finish(json(prescription));
    expect(await screen.findByRole("region", { name: "AI 처방 결과" })).toBeInTheDocument();
  });

  it("프롬프트 복사 버튼은 프롬프트를 클립보드에 넣는다", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json(prescription)));
    const user = userEvent.setup();
    render(<PrescriptionPanel request={request} />);
    await user.click(screen.getByRole("button", { name: "AI 처방 받기" }));
    await user.click(await screen.findByRole("button", { name: "프롬프트 복사" }));
    expect(await navigator.clipboard.readText()).toBe(prescription.prompt);
  });

  it.each([
    [429, { error: "처방 요청이 너무 많습니다. 10분 뒤에 다시 해 주세요" }, "처방 요청이 너무 많습니다"],
    [503, { error: "서버에 ANTHROPIC_API_KEY가 설정되지 않았습니다" }, "ANTHROPIC_API_KEY"],
    [502, { error: "AI 처방을 받지 못했습니다. 잠시 뒤에 다시 해 주세요" }, "잠시 뒤에 다시"],
  ])("API가 %i이면 서버가 준 이유를 보여 주고 다시 누를 수 있다", async (status, body, text) => {
    vi.stubGlobal("fetch", vi.fn(async () => json(body, status)));
    render(<PrescriptionPanel request={request} />);
    await userEvent.click(screen.getByRole("button", { name: "AI 처방 받기" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(text);
    expect(screen.getByRole("button", { name: "AI 처방 받기" })).toBeEnabled();
  });

  it("검증에 떨어지면 서버가 준 이유 목록도 보여 준다 (PR #21 리뷰)", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json({ error: "처방할 수 없는 내용입니다", errors: ["image: PNG base64 400,000자 이하"] }, 400)));
    render(<PrescriptionPanel request={request} />);
    await userEvent.click(screen.getByRole("button", { name: "AI 처방 받기" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("처방할 수 없는 내용입니다 (image: PNG base64 400,000자 이하)");
  });

  it("연결이 끊기면 알린다", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("Failed to fetch"))));
    render(<PrescriptionPanel request={request} />);
    await userEvent.click(screen.getByRole("button", { name: "AI 처방 받기" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("연결이 끊겼습니다");
  });
});
