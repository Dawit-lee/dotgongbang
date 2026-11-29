import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    include: ["src/**/*.test.{ts,tsx}"],
    passWithNoTests: true,
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      // 테스트 도우미·고정 데이터, 화면 뼈대(page·layout은 E2E에서 본다), 실제 Claude 호출(테스트에서 LLM을 부르지 않는다)
      exclude: ["src/**/*.test.{ts,tsx}", "src/**/fixtures/**", "src/db/testDb.ts", "src/components/test-setup.ts", "src/app/**/page.tsx", "src/app/layout.tsx", "src/agent/claude.ts", "src/pixel/cli.ts"],
      reporter: ["text-summary", "json-summary", "html"],
    },
  },
});
