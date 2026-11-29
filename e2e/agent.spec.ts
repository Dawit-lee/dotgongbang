import { expect, test, type Page } from "@playwright/test";
import caveRunner from "../src/game/fixtures/cave-runner.json" with { type: "json" };

// 서버(LLM)를 부르지 않고 정해진 진행 기록을 흘려보낸다. API 키·비용 없이 화면 흐름만 본다
const game = {
  spec: { ...caveRunner, title: "박쥐 동굴" },
  sprites: Object.fromEntries(
    Object.entries(caveRunner.sprites).map(([name, frames]) => [name, frames.map((rows) => ({ width: rows[0].length, height: rows.length, rows }))]),
  ),
};
const fail = { rule: "outline", level: "fail", message: "hero 1번 프레임: 바깥 테두리 중 어두운 칸 0% (기준 60% 이상)" };
const events = [
  { type: "attempt", attempt: 1 },
  { type: "check", attempt: 1, stage: "spec", issues: [] },
  { type: "check", attempt: 1, stage: "art", issues: [fail] },
  { type: "attempt", attempt: 2 },
  { type: "check", attempt: 2, stage: "spec", issues: [] },
  { type: "check", attempt: 2, stage: "art", issues: [] },
  { type: "check", attempt: 2, stage: "play", issues: [] },
  { type: "done", attempt: 2, game, stats: { survival: 1, jumpHeight: 54 } },
];

async function mockGenerate(page: Page, body: string, status = 200) {
  await page.route("/api/generate", (route) =>
    route.fulfill({ status, contentType: status === 200 ? "application/x-ndjson" : "application/json", body }),
  );
}

test.describe("게임 만들기", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/#make");
    await page.waitForLoadState("networkidle");
  });

  test("떨어진 시도와 고친 시도를 기록으로 보여 주고 통과한 게임을 띄운다", async ({ page }) => {
    await mockGenerate(page, events.map((e) => JSON.stringify(e)).join("\n") + "\n");
    await page.getByLabel("만들고 싶은 게임").fill("박쥐를 피하는 동굴 러너");
    await page.getByRole("button", { name: "게임 만들기" }).click();

    const log = page.getByRole("list", { name: "에이전트 기록" });
    await expect(log).toContainText("시도 1");
    await expect(log).toContainText("✗ 그림 검사 ① ② 불합격 1건");
    await expect(log).toContainText("바깥 테두리 중 어두운 칸 0%");
    await expect(log).toContainText("시도 2");
    await expect(log).toContainText("✓ 플레이 검사 ③ 통과");
    await expect(log).toContainText("✓ 통과 · 봇 생존 100%, 점프 54px");
    await expect(page.getByRole("img", { name: "박쥐 동굴 게임 화면" })).toBeVisible();
  });

  test("예시 버튼은 입력칸을 채운다", async ({ page }) => {
    await page.getByRole("button", { name: "눈 덮인 산을 달리는 펭귄" }).click();
    await expect(page.getByLabel("만들고 싶은 게임")).toHaveValue("눈 덮인 산을 달리는 펭귄");
  });

  test("서버가 거절하면 이유를 보여 준다", async ({ page }) => {
    await mockGenerate(page, JSON.stringify({ error: "요청이 너무 많습니다. 10분 뒤에 다시 해 주세요" }), 429);
    await page.getByLabel("만들고 싶은 게임").fill("펭귄 러너");
    await page.getByRole("button", { name: "게임 만들기" }).click();
    // Next.js의 페이지 이동 안내(role=alert)와 구분한다
    await expect(page.getByRole("alert").filter({ hasText: "요청이" })).toHaveText("요청이 너무 많습니다. 10분 뒤에 다시 해 주세요");
  });
});
