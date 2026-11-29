import { expect, test } from "@playwright/test";

// 실제 Postgres에 쓰고 읽는다 (로컬: pnpm db:up, CI: 서비스 컨테이너). API를 가로채지 않는다
test.describe("공유 링크", () => {
  test("교정한 그림을 저장하고, 링크를 열면 같은 그림과 게임 미리보기가 나온다 (콘솔 에러 없이)", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push(e.message));

    await page.goto("/#fix");
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: /예시 AI 이미지로 해 보기/ }).click();
    await page.getByRole("button", { name: "공유 링크 만들기" }).click();

    const link = page.getByRole("link", { name: "공유 링크" });
    await expect(link).toHaveText(/\/s\/[A-Za-z0-9_-]{10}$/);
    await page.goto((await link.textContent())!);

    const shared = page.getByRole("region", { name: "공유된 그림" });
    await expect(shared).toContainText("예시_AI_주인공 · 16×16");
    await expect(shared.getByRole("img", { name: "공유된 그림" })).toBeVisible();
    await expect(shared.getByRole("img", { name: "동굴 러너 게임 화면" })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("없는 링크는 이유와 돌아갈 길을 보여 준다", async ({ page }) => {
    await page.goto("/s/AAAAAAAAAA");
    const alert = page.getByRole("alert").filter({ hasText: "없는 링크입니다" });
    await expect(alert).toBeVisible();
    await alert.getByRole("link", { name: "도트공방으로 가기" }).click();
    await expect(page).toHaveURL("/");
  });

  test("형식이 틀린 링크도 404로 처리한다", async ({ page }) => {
    await page.goto("/s/not-an-id");
    await expect(page.getByRole("alert").filter({ hasText: "없는 링크입니다" })).toBeVisible();
  });
});
