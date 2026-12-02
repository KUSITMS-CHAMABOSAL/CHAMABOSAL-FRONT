import { test as base, expect, type Page } from "@playwright/test";

import { ROOM_ID, ROUND_ID } from "./mocks/data";
import { MockServer } from "./mocks/server";
import { NOW } from "./mocks/time";

/**
 * 기기 저장소(앱인토스 Storage)의 기본값이에요. 진입 팝업이 흐름을 가리지 않게 온보딩과 인증 전 안내를 이미 본 사용자로 시작해요.
 * 팝업 자체를 테스트할 때는 `test.use({ deviceStorage: {} })`로 비워요.
 */
export const SEEN_STORAGE: Record<string, string> = {
  serviceTourSeen: "true",
  [`certifyReminderRound:${ROOM_ID}`]: String(ROUND_ID),
};

interface Fixtures {
  /** API 목이에요. 화면을 열기 전에 `server.state`를 바꿔 상황을 만들어요. */
  server: MockServer;
  deviceStorage: Record<string, string>;
}

/**
 * 모든 e2e 테스트가 쓰는 `test`예요.
 * - API는 목으로 돌려주고, 목에 없는 요청이 있었으면 테스트를 실패시켜요.
 * - 브라우저 시계를 `NOW`로 맞춰, 목 데이터의 시각과 같은 기준으로 계산하게 해요.
 * - 화면에서 잡히지 않은 에러가 있었으면 테스트를 실패시켜요.
 */
export const test = base.extend<Fixtures>({
  deviceStorage: [SEEN_STORAGE, { option: true }],

  server: [
    async ({ context }, provide) => {
      const server = new MockServer();
      await server.attach(context);
      await provide(server);
      expect(server.unhandled, "목에 없는 요청").toEqual([]);
    },
    { auto: true },
  ],

  page: async ({ page, deviceStorage }, provide) => {
    // devtools mock은 Storage를 `__ait_storage:` 접두사로 localStorage에 둬요. 앱이 바꾼 값을 덮지 않게 비어 있을 때만 넣어요.
    await page.addInitScript(entries => {
      for (const [key, value] of entries) {
        const storageKey = `__ait_storage:${key}`;
        if (localStorage.getItem(storageKey) === null) localStorage.setItem(storageKey, value);
      }
    }, Object.entries(deviceStorage));
    await page.clock.install({ time: NOW });

    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await provide(page);
    expect(errors, "화면에서 잡히지 않은 에러").toEqual([]);
  },
});

export { expect };

/**
 * 화면에 뜬 토스트예요. 스크린 리더가 읽는 영역(`aria-live`) 안에서 찾아요.
 * TDS가 크기를 재려고 화면 밖에 잠깐 숨겨 두는 같은 글자의 복사본은 빼요.
 */
export const toast = (page: Page, message: string) =>
  page.locator("[aria-live]").getByText(message);

/**
 * 토스 앱의 뒤로 가기 버튼을 눌러요. devtools mock의 `backEvent`로 흉내 내요.
 * 화면이 뒤로 가기를 직접 처리할 때(목탁 수행) 써요. 그 외에는 `page.goBack()`이에요.
 */
export const pressTossBack = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { __ait: { trigger: (event: string) => void } }).__ait.trigger(
      "backEvent",
    ),
  );
