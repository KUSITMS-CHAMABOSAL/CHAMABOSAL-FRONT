import { defineConfig, devices } from "@playwright/test";

import { API_ORIGIN } from "./e2e/mocks/origin.ts";

const PORT = 5299;
const CI = !!process.env.CI;

/**
 * e2e 테스트 설정이에요.
 * 개발 서버를 띄워 앱인토스 SDK는 devtools mock으로, API는 테스트마다 목으로 돌려줘요.
 */
export default defineConfig({
  testDir: "./e2e/tests",
  forbidOnly: CI,
  retries: CI ? 2 : 0,
  reporter: CI
    ? [["github"], ["html", { open: "never" }]]
    : [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    // 기본은 동작 줄이기예요. 애니메이션을 기다리지 않아 빠르고 결과가 흔들리지 않아요.
    reducedMotion: "reduce",
    // 서버 시각은 시간대 없는 KST 문자열이라, 시간대가 다르면 남은 시간 계산이 어긋나요.
    timezoneId: "Asia/Seoul",
    locale: "ko-KR",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "android", use: { ...devices["Pixel 5"] } },
    { name: "ios", use: { ...devices["iPhone 12"] } },
    // 애니메이션이 끝나야 다음으로 넘어가는 흐름(@motion)은 애니메이션을 켠 채로도 돌려요.
    {
      name: "android-motion",
      grep: /@motion/,
      use: { ...devices["Pixel 5"], reducedMotion: "no-preference" },
    },
    {
      name: "ios-motion",
      grep: /@motion/,
      use: { ...devices["iPhone 12"], reducedMotion: "no-preference" },
    },
  ],
  webServer: {
    command: `pnpm exec vite --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    // 이미 떠 있는 개발 서버는 .env의 테스트 키와 실서버 주소를 쓸 수 있어 다시 쓰지 않아요.
    reuseExistingServer: false,
    env: {
      ...(process.env as Record<string, string>),
      // 테스트 키를 비워 실제 로그인 경로(devtools mock 인증 코드 → /api/auth/login)를 타요.
      VITE_TEST_TOKEN_KEY: "",
      // 없는 주소라 목에서 빠진 요청이 실서버로 나가지 않아요.
      VITE_API_BASE_URL: API_ORIGIN,
    },
  },
});
