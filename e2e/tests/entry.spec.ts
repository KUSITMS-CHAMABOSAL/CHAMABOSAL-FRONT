import { expect, test } from "../fixtures";
import { ROOM_ID } from "../mocks/data";

test.describe("진입 분기", () => {
  test("참여 중인 방이 없으면 인트로로 가요", async ({ page, server }) => {
    server.state.me.rooms = [];

    await page.goto("/");

    await expect(page).toHaveURL("/intro");
    await expect(page.getByText("이용약관")).toBeVisible();
  });

  test("참여 중인 방이 있으면 그 방 홈으로 가요", async ({ page }) => {
    await page.goto("/");

    await expect(page).toHaveURL(`/rooms/${ROOM_ID}`);
    await expect(page.getByText("오늘의 보살들")).toBeVisible();
  });

  test("나발이 처음 빠졌으면 나발 빠짐 설명부터 보여줘요", async ({ page, server }) => {
    server.state.me.nabal = {
      fallenNumbers: [3],
      unseenFallenNumbers: [3],
      lastNabalLossId: 7,
      isFirstLoss: true,
    };

    await page.goto("/");

    await expect(page).toHaveURL("/storehouse/hair/guide");
    await expect(page.getByText("헉! 나발 한 알이 떨어졌어요")).toBeVisible();
  });
});
