import { expect, test } from "@playwright/test";

test.describe("검사기 직접 써 보기", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/#playground");
    // 개발 서버는 하이드레이션이 늦어, 그 전에 입력하면 처음 값과 섞인다
    await page.waitForLoadState("networkidle");
  });

  const result = (page: import("@playwright/test").Page) => page.getByRole("region", { name: "검사 결과" });

  test("합격 예시는 통과하고 그림이 그려진다", async ({ page }) => {
    await expect(result(page)).toContainText("통과");
    await expect(result(page)).toContainText("모든 규칙을 지켰습니다");
    await expect(page.getByRole("img", { name: "검사 중인 그림" })).toHaveAttribute("width", "192");
  });

  test("외곽선 없는 견본은 불합격 이유를 숫자로 보여 준다", async ({ page }) => {
    await page.getByRole("button", { name: "외곽선 없음" }).click();
    await expect(result(page)).toContainText("불합격");
    await expect(result(page)).toContainText("바깥 테두리 중 어두운 칸 0%");
  });

  test("잡티 견본은 경고 위치를 알려 준다", async ({ page }) => {
    await page.getByRole("button", { name: "잡티 한 점" }).click();
    await expect(result(page)).toContainText("통과 (경고 있음)");
    await expect(result(page)).toContainText("외톨이 픽셀 1개 (첫 위치 6칸 11줄)");
  });

  test("줄 길이가 틀리면 몇 번 줄인지 알려 주고 그림을 그리지 않는다", async ({ page }) => {
    await page.getByRole("button", { name: "칸 수 틀림" }).click();
    await expect(result(page)).toContainText("4번 줄: 길이 14 (기대 16)");
    await expect(page.getByText("그림을 읽지 못했습니다")).toBeVisible();
  });

  test("격자 코드를 직접 고치면 결과가 바로 바뀐다", async ({ page }) => {
    await page.getByLabel("격자 코드").fill("KK\nKK");
    await expect(result(page)).toContainText("크기 2×2 (기대 16×16)");
  });
});
