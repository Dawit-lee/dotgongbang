import { expect, test } from "@playwright/test";

test.describe("AI 픽셀아트 교정", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/#fix");
    await page.waitForLoadState("networkidle");
  });

  test("예시 AI 이미지를 진단하고 16×16으로 교정해 게임에 넣는다 (콘솔 에러 없이)", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push(e.message));
    await page.getByRole("button", { name: "4배 흐림" }).click();

    const before = page.getByRole("region", { name: "교정 전" });
    await expect(before).toContainText("66×66");
    await expect(before).toContainText("4×4칸 (시작 2,2)");

    const after = page.getByRole("region", { name: "교정 후" });
    await expect(after).toContainText("교정 후 · 16×16");
    await expect(after).toContainText("반투명");
    await expect(page.getByRole("img", { name: "교정한 그림" })).toBeVisible();
    await expect(page.getByRole("region", { name: "게임 미리보기" }).getByRole("img", { name: "동굴 러너 게임 화면" })).toBeVisible();
    // 다른 그림·크기로 다시 해도 (게임 미리보기를 새로 마운트) 에러가 없어야 한다
    await page.getByLabel("게임 크기").fill("16x16");
    expect(errors).toEqual([]);
  });

  test("칸이 흔들리고 색 잡음이 낀 예시도 16×16으로 고쳐 합격한다 (#18)", async ({ page }) => {
    await page.getByRole("button", { name: "칸 흔들림 + 색 잡음" }).click();
    await expect(page.getByRole("region", { name: "교정 전" })).toContainText("215×215");
    await expect(page.getByRole("region", { name: "교정 후" })).toContainText("교정 후 · 16×16");
    await expect(page.getByRole("region", { name: "교정 후" })).toContainText("게임에 넣을 수 있음");
  });

  test("겹쳐 보기: 교정 후 그림을 교정 전과 같은 크기로 겹치고, 슬라이더로 경계를 옮긴다 (#18)", async ({ page }) => {
    await page.getByRole("button", { name: "4배 흐림" }).click();
    const compare = page.getByRole("region", { name: "겹쳐 보기" });
    const before = await compare.getByRole("img", { name: "교정 전 (겹쳐 보기)" }).boundingBox();
    const after = await compare.getByRole("img", { name: "교정 후 (겹쳐 보기)" }).boundingBox();
    // 원본(66px)은 교정 영역(64px)이 교정 후 그림과 겹치게 66/64배로 그린다
    expect(before!.width).toBeCloseTo((after!.width * 66) / 64, 0);
    // 교정 후 칸(위)도 교정 전 칸과 같은 크기로 그린다
    const box = await page.getByRole("region", { name: "교정 후" }).getByRole("img", { name: "교정한 그림" }).boundingBox();
    expect(box!.width).toBeGreaterThan(200);
    const slider = compare.getByLabel("비교 경계 위치");
    await slider.fill("80");
    await expect(slider).toHaveValue("80");
  });

  test("AI 처방: 진단을 보내고 다시 생성할 프롬프트와 손볼 곳을 보여 준다 (API는 가로챔, #19)", async ({ page }) => {
    let sent: { name?: string; rows?: string[]; image?: string } = {};
    await page.route("/api/prescribe", async (route) => {
      sent = route.request().postDataJSON();
      await route.fulfill({ json: { summary: "흐림으로 눈이 뭉개졌습니다", prompt: "16x16 pixel art sprite, solid pixels", avoid: "blur, gradient", fixes: [{ where: "6칸 11줄", problem: "외톨이 픽셀", how: "지웁니다" }] } });
    });
    await page.getByRole("button", { name: "4배 흐림" }).click();
    await page.getByRole("button", { name: "AI 처방 받기" }).click();
    const result = page.getByRole("region", { name: "AI 처방 결과" });
    await expect(result).toContainText("흐림으로 눈이 뭉개졌습니다");
    await expect(result.getByLabel("다시 생성할 프롬프트")).toHaveText("16x16 pixel art sprite, solid pixels");
    await expect(result).toContainText("6칸 11줄 · 외톨이 픽셀 → 지웁니다");
    expect(sent.rows).toHaveLength(16);
    expect(sent.image?.startsWith("iVBORw0KGgo")).toBe(true); // 실제 브라우저는 키운 PNG를 같이 보낸다
  });

  test("게임 크기를 적으면 다를 때 불합격으로 알려 준다", async ({ page }) => {
    await page.getByRole("button", { name: "4배 흐림" }).click();
    await page.getByLabel("게임 크기").fill("32x32");
    await expect(page.getByRole("region", { name: "아트 검사 결과" })).toContainText("크기 16×16 (기대 32×32)");
  });

  test("PNG 내려받기는 1배 PNG 파일을 준다", async ({ page }) => {
    await page.getByRole("button", { name: "4배 흐림" }).click();
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "PNG 내려받기 (1배)" }).click();
    expect((await download).suggestedFilename()).toBe("예시_4배흐림_교정.png");
  });

  test("이미지가 아닌 파일과 틀린 팔레트는 이유를 알려 준다", async ({ page }) => {
    await page.getByLabel("AI 픽셀아트 이미지 올리기").setInputFiles({ name: "memo.txt", mimeType: "text/plain", buffer: Buffer.from("hi") });
    await expect(page.getByRole("alert").filter({ hasText: "이미지 파일" })).toBeVisible();
    await page.getByLabel("팔레트 JSON 올리기").setInputFiles({ name: "p.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ colors: [{ key: "AB", hex: "#000000" }] })) });
    await expect(page.getByRole("alert").filter({ hasText: "팔레트 파일 오류" })).toContainText("1번째 색: key는 한 글자여야 한다");
  });
});
