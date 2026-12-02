import { expect, pressTossBack, test } from "../fixtures";
import { announceResult, openVoting, ROOM_ID, ROUND_ID } from "../mocks/data";

test.describe("투표하기", () => {
  test.beforeEach(({ server }) => {
    openVoting(server.state);
  });

  test("후보를 고르고 확인하면 투표 완료를 보여줘요", async ({ page, server }) => {
    await page.goto(`/rooms/${ROOM_ID}/vote`);
    await page.getByRole("button", { name: "투표하러 가기" }).click();
    const card = page.getByRole("button", { name: /들깨 보살/ });
    await card.click();
    await expect(card).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "투표하기" }).click();
    const sheet = page.getByRole("dialog");
    await expect(sheet.getByText("들깨 보살에게 투표할까요?")).toBeVisible();
    await sheet.getByRole("button", { name: "투표하기" }).click();

    await expect(page.getByText("투표 완료!")).toBeVisible();
    expect(server.requests("POST /api/rounds/:roundId/votes")[0].body).toEqual({
      targetType: "MEMBER",
      targetMemberId: 2,
    });
  });

  test("오늘은 모두 보살에도 투표할 수 있어요", async ({ page, server }) => {
    await page.goto(`/rooms/${ROOM_ID}/vote`);
    await page.getByRole("button", { name: "투표하러 가기" }).click();
    await page.getByRole("button", { name: /오늘은 모두 보살/ }).click();
    await page.getByRole("button", { name: "투표하기" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "투표하기" }).click();

    await expect(page.getByText("투표 완료!")).toBeVisible();
    expect(server.requests("POST /api/rounds/:roundId/votes")[0].body).toEqual({
      targetType: "ALL_BOSAL",
    });
  });
});

test.describe("투표 결과", () => {
  test("앱을 열 때 안 본 결과가 있으면 투표 탭의 결과부터 보여주고 봤다고 알려요", async ({
    page,
    server,
  }) => {
    announceResult(server.state, { seen: false });

    await page.goto("/");

    await expect(page).toHaveURL(`/rooms/${ROOM_ID}/vote`);
    await expect(page.getByText("오늘의 가장 흔들린 보살")).toBeVisible();
    await expect(page.getByText("호두", { exact: false }).first()).toBeVisible();
    // 개발 모드(StrictMode)는 effect를 두 번 실행해 같은 요청이 두 번 나갈 수 있어요. 서버는 다시 받아도 성공해요.
    await expect
      .poll(() => server.requests("PUT /api/rooms/:roomId/members/me/seen-result").length)
      .toBeGreaterThan(0);
    expect(server.requests("PUT /api/rooms/:roomId/members/me/seen-result")[0].body).toEqual({
      roundId: ROUND_ID,
    });
  });
});

test.describe("이마 톡톡", () => {
  test.beforeEach(({ server }) => {
    announceResult(server.state, { seen: true });
  });

  test("결과에서 톡톡하러 가서 친 횟수를 종료할 때 보내요", async ({ page, server }) => {
    await page.goto(`/rooms/${ROOM_ID}/vote`);
    await page.getByRole("button", { name: "이마 톡톡 하러가기" }).click();
    const forehead = page.getByRole("button", { name: /호두보살 이마 톡톡하기/ });
    for (let i = 0; i < 3; i++) await forehead.click();
    await expect(forehead).toHaveAccessibleName("호두보살 이마 톡톡하기, 지금 3번");
    await page.getByRole("button", { name: "종료하기" }).click();

    await expect(page).toHaveURL(`/rooms/${ROOM_ID}/vote`);
    await expect.poll(() => server.requests("POST /api/rounds/:roundId/taps").length).toBe(1);
    expect(server.requests("POST /api/rounds/:roundId/taps")[0].body).toEqual({ count: 3 });
  });

  test("뒤로 가기로 떠나도 친 횟수를 보내요", async ({ page, server }) => {
    await page.goto(`/rooms/${ROOM_ID}/vote`);
    await page.getByRole("button", { name: "이마 톡톡 하러가기" }).click();
    const forehead = page.getByRole("button", { name: /호두보살 이마 톡톡하기/ });
    for (let i = 0; i < 2; i++) await forehead.click();
    await expect(forehead).toHaveAccessibleName("호두보살 이마 톡톡하기, 지금 2번");
    await page.goBack();

    await expect(page).toHaveURL(`/rooms/${ROOM_ID}/vote`);
    await expect.poll(() => server.requests("POST /api/rounds/:roundId/taps").length).toBe(1);
    expect(server.requests("POST /api/rounds/:roundId/taps")[0].body).toEqual({ count: 2 });
  });
});

test.describe("목탁 수행", () => {
  test.beforeEach(({ server }) => {
    announceResult(server.state, { seen: true });
    server.state.vote[ROOM_ID] = {
      status: "MOKTAK",
      roundId: ROUND_ID,
      roundDate: server.state.results[ROUND_ID].roundDate,
      moktakCount: 3,
    };
    server.state.receivedTaps[ROUND_ID] = {
      isDelivered: true,
      deliveredAt: null,
      totalCount: 3,
      isMoktakDone: false,
      taps: [
        { nickname: "들깨", color: "MINT", count: 2 },
        { nickname: "호두", color: "YELLOW", count: 1 },
      ],
    };
  });

  test("받은 톡톡만큼 목탁을 치면 수행을 마쳐요", async ({ page, server }) => {
    await page.goto(`/rooms/${ROOM_ID}/vote`);
    await expect(page).toHaveURL(`/rooms/${ROOM_ID}/vote/${ROUND_ID}/tap`);
    const moktak = page.getByRole("button", { name: "목탁 치기" });
    for (let i = 0; i < 3; i++) await moktak.click();

    await expect(page.getByText("수행을 완료했어요")).toBeVisible();
    expect(server.requests("POST /api/rounds/:roundId/moktak")[0].body).toEqual({ count: 3 });
  });

  test("수행 중에 뒤로 가기를 누르면 종료할지 한 번 더 물어요", async ({ page }) => {
    await page.goto(`/rooms/${ROOM_ID}/vote/${ROUND_ID}/tap`);
    await page.getByRole("button", { name: "목탁 치기" }).click();
    await pressTossBack(page);

    const sheet = page.getByRole("dialog");
    await expect(sheet.getByText("지금 나가면 수행이 종료돼요")).toBeVisible();
    await sheet.getByRole("button", { name: "더 수행하기" }).click();
    await expect(sheet).toBeHidden();
    await expect(page).toHaveURL(`/rooms/${ROOM_ID}/vote/${ROUND_ID}/tap`);
  });
});
