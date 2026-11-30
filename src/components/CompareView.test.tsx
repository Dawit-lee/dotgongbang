// @vitest-environment jsdom
import "./test-setup.ts";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DEFAULT_PALETTE } from "@/pixel/palette.ts";
import { CompareView } from "./CompareView";

vi.mock("./SpriteCanvas", () => ({ SpriteCanvas: ({ label }: { label: string }) => <div role="img" aria-label={label} /> }));

const sprite = { width: 16, height: 16, rows: Array(16).fill("K".repeat(16)) };
// 66×66 원본에서 (2,2)부터 64×64가 교정 결과
const report = { from: { width: 66, height: 66 }, area: { x: 2, y: 2, width: 64, height: 64 } };

describe("CompareView", () => {
  it("원본을 교정 영역만 보이게 옮겨 같은 자리끼리 겹친다 (가장자리 여백, PR #20 리뷰)", () => {
    render(<CompareView src="blob:x" sprite={sprite} palette={DEFAULT_PALETTE} report={report} />);
    const img = screen.getByRole("img", { name: "교정 전 (겹쳐 보기)" });
    expect(img.style.width).toBe("103.125%"); // 66/64
    expect(img.style.left).toBe("-3.125%"); // -2/64
    expect(img.style.top).toBe("-3.125%");
  });

  it("가로로 긴 그림은 칸도 가로로 길다", () => {
    const { container } = render(<CompareView src="blob:x" sprite={sprite} palette={DEFAULT_PALETTE} report={{ from: { width: 424, height: 184 }, area: { x: 12, y: 12, width: 400, height: 160 } }} />);
    expect((container.querySelector("[style*='aspect-ratio']") as HTMLElement).style.aspectRatio).toBe("400 / 160");
  });

  it("슬라이더를 옮기면 교정 후 그림이 보이는 범위가 바뀐다", () => {
    render(<CompareView src="blob:x" sprite={sprite} palette={DEFAULT_PALETTE} report={report} />);
    const layer = screen.getByTestId("after-layer");
    expect(layer.style.clipPath).toMatch(/50%\)$/);
    fireEvent.change(screen.getByLabelText("비교 경계 위치"), { target: { value: "80" } });
    expect(layer.style.clipPath).toMatch(/80%\)$/);
  });
});
