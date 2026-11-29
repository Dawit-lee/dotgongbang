// 변이 테스트: 핵심 로직을 자동으로 조금씩 바꿔 보고, 테스트가 그 변화를 잡는지 잰다 (pnpm test:mutation)
/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
const config = {
  testRunner: "vitest",
  // 폴더 이름에 공백이 있어 자동 찾기가 실패한다. 플러그인을 직접 적는다
  plugins: ["@stryker-mutator/vitest-runner"],
  vitest: { configFile: "vitest.config.ts" },
  mutate: ["src/pixel/checkArt.ts", "src/pixel/fix.ts", "src/share/validate.ts", "src/game/spec.ts"],
  reporters: ["clear-text", "progress", "html", "json"],
  htmlReporter: { fileName: "reports/mutation/index.html" },
  jsonReporter: { fileName: "reports/mutation/mutation.json" },
  coverageAnalysis: "perTest",
  concurrency: 4,
  timeoutMS: 60000,
  tempDirName: ".stryker-tmp",
};

export default config;
