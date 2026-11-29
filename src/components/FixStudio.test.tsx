// @vitest-environment jsdom
import "./test-setup.ts";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import caveRunner from "@/game/fixtures/cave-runner.json" with { type: "json" };
import { validateSpec } from "@/game/spec.ts";
import { FixStudio } from "./FixStudio";

// 이미지 해석·캔버스는 jsdom에 없어 E2E(실제 브라우저)에서 본다. 여기서는 입력 검증과 화면 상태만 본다
const r = validateSpec(caveRunner);
if (!r.ok) throw new Error("fixture");
const file = (name: string, type: string, body: BlobPart | number) =>
  new File([typeof body === "number" ? new Uint8Array(body) : body], name, { type });

describe("FixStudio 입력 검증", () => {
  it("이미지가 아닌 파일은 이유를 알린다", async () => {
    render(<FixStudio example={r.game} />);
    await userEvent.upload(screen.getByLabelText("AI 픽셀아트 이미지 올리기"), file("memo.txt", "text/plain", "hi"), { applyAccept: false });
    expect(await screen.findByRole("alert")).toHaveTextContent("이미지 파일(PNG·JPG·WebP)만");
  });

  it("10MB를 넘는 이미지는 막는다 (경계: 10MB + 1바이트)", async () => {
    const decode = vi.fn();
    vi.stubGlobal("createImageBitmap", decode);
    render(<FixStudio example={r.game} />);
    await userEvent.upload(screen.getByLabelText("AI 픽셀아트 이미지 올리기"), file("big.png", "image/png", 10 * 1024 * 1024 + 1));
    expect(await screen.findByRole("alert")).toHaveTextContent("10MB 이하");
    expect(decode).not.toHaveBeenCalled();
  });

  it("1536px보다 큰 이미지는 크기를 알려 준다", async () => {
    vi.stubGlobal("createImageBitmap", vi.fn(async () => ({ width: 2048, height: 1024, close() {} })));
    render(<FixStudio example={r.game} />);
    await userEvent.upload(screen.getByLabelText("AI 픽셀아트 이미지 올리기"), file("wide.png", "image/png", 10));
    expect(await screen.findByRole("alert")).toHaveTextContent("1536px 이하로 줄여 올려 주세요 (지금 2048×1024)");
  });

  it("깨진 이미지는 읽지 못했다고 알린다", async () => {
    vi.stubGlobal("createImageBitmap", vi.fn(async () => Promise.reject(new Error("decode"))));
    render(<FixStudio example={r.game} />);
    await userEvent.upload(screen.getByLabelText("AI 픽셀아트 이미지 올리기"), file("bad.png", "image/png", 10));
    expect(await screen.findByRole("alert")).toHaveTextContent("이미지를 읽지 못했습니다");
  });

  it.each([
    ["JSON이 아닌 파일", "{", "JSON이 아닙니다"],
    ["키가 두 글자", JSON.stringify({ colors: [{ key: "AB", hex: "#000000" }] }), "1번째 색: key는 한 글자여야 한다"],
    ["색이 없음", JSON.stringify({ colors: [] }), "colors 배열에 색이 1개 이상 필요"],
  ])("틀린 팔레트(%s)는 이유를 알리고 기본 팔레트를 유지한다", async (_, body, text) => {
    render(<FixStudio example={r.game} />);
    await userEvent.upload(screen.getByLabelText("팔레트 JSON 올리기"), file("p.json", "application/json", body));
    expect(await screen.findByRole("alert")).toHaveTextContent(text);
    expect(screen.getByText("지금: 기본 16색 (16색)")).toBeInTheDocument();
  });

  it("맞는 팔레트는 이름과 색 수를 보여 주고, 앞의 오류를 지운다", async () => {
    render(<FixStudio example={r.game} />);
    const pal = screen.getByLabelText("팔레트 JSON 올리기");
    await userEvent.upload(pal, file("bad.json", "application/json", "{"));
    await screen.findByRole("alert");
    await userEvent.upload(pal, file("내팔레트.json", "application/json", JSON.stringify({ colors: [{ key: "a", hex: "#102030" }, { key: "b", hex: "fafafa" }] })));
    expect(await screen.findByText("지금: 내팔레트.json (2색)")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
