import type { Page } from "@playwright/test";

import { expect, test, toast } from "../fixtures";
import { ROOM_ID } from "../mocks/data";

/**
 * 곳간의 아이템 카드예요. 카드 버튼([구매하기], [착용하기])은 이름에 아이템이 없어서,
 * 아이템 이름에서 가장 가까운, 버튼이 든 칸으로 범위를 좁혀요.
 */
const closetCard = (page: Page, name: string) =>
  page.getByText(name, { exact: true }).locator("xpath=ancestor::div[.//button][1]");

test.describe("곳간", () => {
  test("아이템을 사면 바로 입히고 공양미가 줄어요", async ({ page, server }) => {
    await page.goto("/storehouse");
    await expect(page.getByText("120석")).toBeVisible();
    await closetCard(page, "산타 모자").getByRole("button", { name: "구매하기" }).click();

    await expect(toast(page, "아이템을 사서 입혔어요")).toBeVisible();
    await expect(page.getByText("20석")).toBeVisible();
    await expect(page.getByText("산타 모자 착용 중")).toBeVisible();
    expect(server.requests("POST /api/items/:itemId/purchases")[0].path).toBe(
      "/api/items/1/purchases",
    );
  });

  test("공양미가 모자라면 요청하지 않고 알려요", async ({ page, server }) => {
    server.state.store.riceBalance = 30;

    await page.goto("/storehouse");
    await closetCard(page, "산타 모자").getByRole("button", { name: "구매하기" }).click();

    await expect(toast(page, "공양미가 부족해요")).toBeVisible();
    expect(server.requests("POST /api/items/:itemId/purchases")).toHaveLength(0);
  });

  test("입어 본 아이템은 곳간을 떠날 때 한 번에 저장해요", async ({ page, server }) => {
    const sunglasses = server.state.store.items.find(item => item.code === "SUNGLASSES")!;
    sunglasses.isOwned = true;

    await page.goto(`/rooms/${ROOM_ID}`);
    await page.getByRole("navigation").getByRole("button", { name: "곳간" }).click();
    await closetCard(page, "선글라스").getByRole("button", { name: "착용하기" }).click();
    await expect(page.getByText("선글라스 착용 중")).toBeVisible();
    // 입어 보는 동안에는 보내지 않아요.
    expect(server.requests("PUT /api/users/me/equipped-items")).toHaveLength(0);
    await page.getByRole("navigation").getByRole("button", { name: "홈" }).click();

    await expect(page).toHaveURL(`/rooms/${ROOM_ID}`);
    await expect.poll(() => server.requests("PUT /api/users/me/equipped-items").length).toBe(1);
    expect(server.requests("PUT /api/users/me/equipped-items")[0].body).toEqual({ itemIds: [8] });
  });
});

test.describe("나발 심기", () => {
  test("빈 자리를 골라 심으면 공양미를 내고 빈 자리가 줄어요", async ({ page, server }) => {
    server.state.me.nabal.fallenNumbers = [3, 5];

    await page.goto("/storehouse");
    await page.getByRole("button", { name: /심으러 가기/ }).click();
    await expect(page).toHaveURL("/storehouse/hair");
    await page.getByRole("button", { name: "나발을 심을 빈 자리, 2곳 중 1번째" }).click();
    await page.getByRole("button", { name: "15석으로 나발 심기" }).click();

    await expect(toast(page, "나발이 심어졌어요")).toBeVisible();
    await expect(page.getByRole("button", { name: /나발을 심을 빈 자리, 1곳 중/ })).toHaveCount(1);
    expect(server.requests("POST /api/users/me/nabal-replants")[0].body).toEqual({
      nabalNumbers: [3],
    });
  });
});
