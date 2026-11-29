import { expect, test } from "@playwright/test";

test("첫 화면이 콘솔 에러 없이 뜬다", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));

  await page.goto("/");

  await expect(page).toHaveTitle("도트공방");
  await expect(page.getByRole("heading", { name: "도트공방" })).toBeVisible();
  expect(errors).toEqual([]);
});
