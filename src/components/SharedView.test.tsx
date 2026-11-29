// @vitest-environment jsdom
import { json } from "./test-setup.ts";
import { act, render, screen } from "@testing-library/react";
import { Suspense } from "react";
import { describe, expect, it, vi } from "vitest";
import caveRunner from "@/game/fixtures/cave-runner.json" with { type: "json" };
import { validateSpec } from "@/game/spec.ts";
import { DEFAULT_PALETTE } from "@/pixel/palette.ts";
import { SharedView } from "./SharedView";

vi.mock("./GamePlayer", () => ({ GamePlayer: ({ game }: { game: { spec: { title: string } } }) => <div role="img" aria-label={`${game.spec.title} 게임 화면`} /> }));
vi.mock("./SpriteCanvas", () => ({ SpriteCanvas: ({ label }: { label: string }) => <div role="img" aria-label={label} /> }));

const r = validateSpec(caveRunner);
if (!r.ok) throw new Error("fixture");
const example = r.game;

// use(params)가 풀리는 갱신은 act 안에서만 흘러간다
async function open(id: string) {
  await act(async () =>
    render(
    <Suspense fallback="…">
      <SharedView params={Promise.resolve({ id })} example={example} />
    </Suspense>,
    ),
  );
}

describe("SharedView", () => {
  it("그림 링크: API에서 읽어 이름·크기·그림·게임 미리보기를 보여 준다", async () => {
    const fetch = vi.fn(async () => json({ kind: "sprite", data: { name: "주인공", palette: DEFAULT_PALETTE, rows: ["KK.", ".KK"] } }));
    vi.stubGlobal("fetch", fetch);
    await open("abcdefghij");
    expect(await screen.findByRole("heading", { name: "주인공 · 3×2" })).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledWith("/api/shares/abcdefghij");
    expect(screen.getByRole("img", { name: "공유된 그림" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "동굴 러너 게임 화면" })).toBeInTheDocument();
  });

  it("게임 링크: 스펙을 다시 검증해 게임을 띄운다", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => json({ kind: "game", data: { spec: { ...caveRunner, title: "박쥐 동굴" } } })));
    await open("abcdefghij");
    expect(await screen.findByRole("heading", { name: "박쥐 동굴" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "박쥐 동굴 게임 화면" })).toBeInTheDocument();
  });

  it.each([
    ["없는 링크(404)", json({ error: "없는 링크입니다" }, 404), "없는 링크입니다"],
    ["저장소 없음(503)", json({ error: "서버에 저장소(DATABASE_URL)가 설정되지 않았습니다" }, 503), "DATABASE_URL"],
    ["깨진 게임 데이터", json({ kind: "game", data: { spec: { genre: "shooter" } } }), "저장된 게임을 읽을 수 없습니다"],
    ["깨진 그림 데이터", json({ kind: "sprite", data: { name: "x", palette: DEFAULT_PALETTE, rows: ["KZ"] } }), "저장된 그림을 읽을 수 없습니다"],
  ])("%s는 이유를 보여 준다", async (_, res, text) => {
    vi.stubGlobal("fetch", vi.fn(async () => res));
    await open("abcdefghij");
    expect(await screen.findByRole("alert")).toHaveTextContent(text);
  });

  it("id를 주소에 넣을 때 이스케이프한다", async () => {
    const fetch = vi.fn(async () => json({ error: "없는 링크입니다" }, 404));
    vi.stubGlobal("fetch", fetch);
    await open("../x?y");
    await screen.findByRole("alert");
    expect(fetch).toHaveBeenCalledWith("/api/shares/..%2Fx%3Fy");
  });
});
