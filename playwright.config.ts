import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: "http://localhost:3000", trace: "on-first-retry" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: process.env.CI ? "pnpm start" : "pnpm dev",
    url: "http://localhost:3000",
    reuseExistingServer: !process.env.CI,
    // 공유 링크 E2E는 실제 Postgres에 쓴다 (로컬: pnpm db:up, CI: 서비스 컨테이너)
    env: { DATABASE_URL: process.env.DATABASE_URL ?? "postgres://dot:dot@localhost:54329/dotgongbang" },
  },
});
