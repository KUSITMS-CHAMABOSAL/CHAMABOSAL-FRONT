import { expect, test, toast } from "../fixtures";
import { ROOM_ID } from "../mocks/data";

test.describe("닉네임 수정", () => {
  test("저장하면 시트가 닫히고 새 닉네임이 보여요", async ({ page, server }) => {
    await page.goto(`/my/${ROOM_ID}`);
    await page.getByRole("button", { name: "닉네임 수정" }).click();
    const sheet = page.getByRole("dialog");
    await sheet.getByRole("textbox", { name: "방 닉네임" }).fill("새이름");
    await sheet.getByRole("button", { name: "저장하기" }).click();

    await expect(sheet).toBeHidden();
    await expect(page.getByText("새이름")).toBeVisible();
    expect(server.requests("PATCH /api/rooms/:roomId/members/me/nickname")[0].body).toEqual({
      nickname: "새이름",
    });
  });

  test("투표 중이면 시트를 열지 않고 바꿀 수 없다고 알려요", async ({ page, server }) => {
    server.state.today[ROOM_ID].room.hasVotingRound = true;

    await page.goto(`/my/${ROOM_ID}`);
    await page.getByRole("button", { name: "닉네임 수정" }).click();

    await expect(toast(page, "투표 중에는 변경할 수 없어요.")).toBeVisible();
    await expect(page.getByRole("dialog")).toBeHidden();
  });
});

test.describe("방 정보", () => {
  test("방에서 나가면 사라질 공양미를 알리고, 나간 뒤 처음 화면으로 가요", async ({ page }) => {
    await page.goto(`/rooms/${ROOM_ID}/info`);
    await page.getByRole("button", { name: "방 나가기" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("이 방에서 모은 공양미는 20석 사라져요.")).toBeVisible();
    await dialog.getByRole("button", { name: "나가기" }).click();

    // 예전에는 나가는 동안 화면이 바뀌며 버튼이 사라져, 이동하지 못하고 멈췄어요(#116).
    await expect(page).toHaveURL("/intro");
  });

  test("방장은 멤버를 내보낼 수 있어요", async ({ page, server }) => {
    await page.goto(`/rooms/${ROOM_ID}/info`);
    await page.getByRole("button", { name: /^들깨/ }).click();
    await page.getByRole("dialog").getByRole("button", { name: "내보내기" }).click();
    // 멤버 시트가 닫히는 동안 확인 다이얼로그가 함께 떠 있어서, 안내 문구로 다이얼로그를 골라요.
    await page
      .getByRole("dialog")
      .filter({ hasText: "내보내면 이 방에 다시 들어올 수 없어요." })
      .getByRole("button", { name: "내보내기" })
      .click();

    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^들깨/ })).toBeHidden();
    expect(server.requests("DELETE /api/rooms/:roomId/members/:memberId")[0].path).toBe(
      `/api/rooms/${ROOM_ID}/members/2`,
    );
  });

  test("투표가 열리면 내보낼 수 없어요", async ({ page, server }) => {
    server.state.today[ROOM_ID].room.hasVotingRound = true;

    await page.goto(`/rooms/${ROOM_ID}/info`);
    await page.getByRole("button", { name: /^들깨/ }).click();

    await expect(page.getByRole("dialog").getByRole("button", { name: "내보내기" })).toBeDisabled();
  });
});

test.describe("솥을 채운 뒤 방장의 선택", () => {
  test.beforeEach(({ server }) => {
    server.state.today[ROOM_ID].me.isPotDecisionPending = true;
  });

  test("더 수행하기를 고르면 팝업이 닫히고 방 홈에 남아요", async ({ page, server }) => {
    await page.goto(`/rooms/${ROOM_ID}`);
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("목표를 달성했어요")).toBeVisible();
    await dialog.getByRole("button", { name: "더 수행하기" }).click();

    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(`/rooms/${ROOM_ID}`);
    expect(server.requests("POST /api/rooms/:roomId/pot-decision/continue")).toHaveLength(1);
  });

  test("방을 닫으면 한 번 더 묻고, 닫은 뒤 처음 화면으로 가요", async ({ page, server }) => {
    await page.goto(`/rooms/${ROOM_ID}`);
    await page.getByRole("dialog").getByRole("button", { name: "방 닫기" }).click();
    const confirm = page.getByRole("dialog");
    await expect(confirm.getByText("정말 방을 종료할까요?")).toBeVisible();
    await confirm.getByRole("button", { name: "종료할게요" }).click();

    await expect(page).toHaveURL("/intro");
    expect(server.requests("DELETE /api/rooms/:roomId")).toHaveLength(1);
  });
});
