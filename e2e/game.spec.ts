import { expect, test } from "@playwright/test";

test.describe("예시 게임", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");
  });

  test("320×180을 정수 배로 키워 그린다", async ({ page }) => {
    const screen = page.getByRole("img", { name: "동굴 러너 게임 화면" });
    const [w, h] = await Promise.all([screen.getAttribute("width"), screen.getAttribute("height")]);
    expect(Number(w) / 320).toBe(Number(h) / 180);
    expect(Number.isInteger(Number(w) / 320)).toBe(true);
  });

  test("시작하고 가만히 있으면 점수가 오르다가 장애물에 부딪혀 끝난다", async ({ page }) => {
    await expect(page.getByText("스페이스·↑·화면 누르기로 시작")).toBeVisible();
    await page.getByRole("img", { name: "동굴 러너 게임 화면" }).click();
    await expect(page.getByText("스페이스·↑·화면 누르기로 점프")).toBeVisible();
    await expect(page.getByText("게임 오버 · 다시 누르면 새 판")).toBeVisible({ timeout: 6000 });
    await expect(page.getByLabel("점수")).not.toHaveText("00000");
  });

  test("키보드 스페이스로도 시작한다", async ({ page }) => {
    await page.keyboard.press("Space");
    await expect(page.getByText("스페이스·↑·화면 누르기로 점프")).toBeVisible();
  });

  test("플레이 검사 결과를 함께 보여 준다", async ({ page }) => {
    await expect(page.getByText("플레이 검사 결과: 문제 없음")).toBeVisible();
    await expect(page.getByText("시드 1~20, 30초씩")).toBeVisible();
  });
});
