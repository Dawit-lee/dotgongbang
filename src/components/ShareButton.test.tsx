// @vitest-environment jsdom
import { json } from "./test-setup.ts";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ShareButton } from "./ShareButton";

const payload = { kind: "sprite", name: "주인공", palette: [], rows: ["K"] };

describe("ShareButton", () => {
  it("누르면 본문을 JSON으로 보내고, 받은 링크를 절대 주소로 보여 준다", async () => {
    const fetch = vi.fn(async () => json({ id: "abcdefghij", url: "/s/abcdefghij" }, 201));
    vi.stubGlobal("fetch", fetch);
    render(<ShareButton payload={payload} />);

    await userEvent.click(screen.getByRole("button", { name: "공유 링크 만들기" }));

    expect(fetch).toHaveBeenCalledWith("/api/shares", expect.objectContaining({ method: "POST", body: JSON.stringify(payload) }));
    expect(await screen.findByRole("link", { name: "공유 링크" })).toHaveAttribute("href", `${location.origin}/s/abcdefghij`);
    expect(screen.queryByRole("button", { name: "공유 링크 만들기" })).not.toBeInTheDocument();
  });

  it("저장하는 동안 버튼을 막아 두 번 저장되지 않게 한다", async () => {
    let finish!: (r: Response) => void;
    vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>((r) => (finish = r))));
    render(<ShareButton payload={payload} />);

    await userEvent.click(screen.getByRole("button", { name: "공유 링크 만들기" }));
    expect(screen.getByRole("button", { name: "저장 중…" })).toBeDisabled();
    finish(json({ url: "/s/abcdefghij" }, 201));
    expect(await screen.findByRole("link", { name: "공유 링크" })).toBeInTheDocument();
  });

  it.each([
    ["서버가 준 이유를 그대로", json({ error: "저장 요청이 너무 많습니다. 10분 뒤에 다시 해 주세요" }, 429), "저장 요청이 너무 많습니다"],
    ["본문이 없으면 상태 코드", new Response("oops", { status: 500 }), "서버 오류 (500)"],
  ])("실패하면 %s 보여 주고 다시 누를 수 있다", async (_, res, text) => {
    vi.stubGlobal("fetch", vi.fn(async () => res));
    render(<ShareButton payload={payload} />);
    await userEvent.click(screen.getByRole("button", { name: "공유 링크 만들기" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(text);
    expect(screen.getByRole("button", { name: "공유 링크 만들기" })).toBeEnabled();
  });

  it("연결이 끊기면 다시 시도하라고 알린다", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("Failed to fetch"))));
    render(<ShareButton payload={payload} />);
    await userEvent.click(screen.getByRole("button", { name: "공유 링크 만들기" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("연결이 끊겼습니다");
  });
});
