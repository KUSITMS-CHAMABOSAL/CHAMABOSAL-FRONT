import { expect, test, toast } from "../fixtures";
import { certificationOf, certifyMe, ROOM_ID } from "../mocks/data";
import { kstAfter } from "../mocks/time";

// TDS 입력칸의 라벨("한 줄 기록 *")이 입력칸과 이어져 있지 않아, 접근성 이름이 placeholder예요.
const MEMO_FIELD = "오늘 참은 것을 한 줄로 기록해봐요";

test.describe("인증 작성", () => {
  test("참았어요를 사진과 함께 남기면 완료 화면을 거쳐 방 홈에 내 인증이 보여요", async ({
    page,
    server,
  }) => {
    await page.goto(`/rooms/${ROOM_ID}`);
    await page.getByRole("button", { name: "오늘의 인증 남기기" }).click();
    await page.getByRole("button", { name: "참았어요", exact: true }).click();

    await page.getByRole("button", { name: "사진 추가하기" }).click();
    await page.getByRole("dialog").getByText("앨범에서 선택하기").click();
    await expect(page.getByRole("img", { name: "첨부한 사진" })).toBeVisible();
    await expect(page.getByRole("button", { name: "사진 지우기" })).toBeVisible();
    await page.getByRole("textbox", { name: MEMO_FIELD }).fill("치킨을 참았어요");
    await page.getByRole("button", { name: "인증하기" }).click();
    const sheet = page.getByRole("dialog");
    await expect(sheet.getByText("이대로 등록할까요?")).toBeVisible();
    await sheet.getByRole("button", { name: "등록하기" }).click();

    await expect(page.getByText("장바구니 해탈 성공!")).toBeVisible();
    await page.getByRole("button", { name: "방으로 돌아가기" }).click();
    await expect(page).toHaveURL(`/rooms/${ROOM_ID}`);
    await expect(page.getByText("치킨을 참았어요")).toBeVisible();

    expect(server.requests("PUT /upload/:imageKey")).toHaveLength(1);
    expect(server.requests("POST /api/rooms/:roomId/certifications")[0].body).toEqual({
      result: "ENDURED",
      memo: "치킨을 참았어요",
      imageKey: "photo-1",
    });
  });

  test("못 참았어요는 쓴 금액을 키패드로 넣어 남겨요", async ({ page, server }) => {
    await page.goto(`/rooms/${ROOM_ID}/certify`);
    await page.getByRole("button", { name: "못 참았어요" }).click();

    await page.getByRole("textbox", { name: MEMO_FIELD }).fill("야식을 시켰어요");
    // 쓴 금액 칸은 접근성 이름이 없어서, 화면의 라벨과 같은 묶음 안의 입력칸으로 찾아요.
    await page.getByText("쓴 금액 *").locator("..").getByRole("textbox").click();
    for (const digit of "12000")
      await page.getByRole("button", { name: digit, exact: true }).click();
    await page.getByRole("button", { name: "인증하기" }).click();
    const sheet = page.getByRole("dialog");
    await expect(sheet.getByText("이대로 등록할까요?")).toBeVisible();
    await sheet.getByRole("button", { name: "등록하기" }).click();

    await expect(page.getByText("솔직함도 인증이에요")).toBeVisible();
    expect(server.requests("POST /api/rooms/:roomId/certifications")[0].body).toEqual({
      result: "FAILED",
      memo: "야식을 시켰어요",
      spentAmount: 12000,
    });
  });
});

test.describe("내 인증 고치기", () => {
  test.beforeEach(({ server }) => {
    certifyMe(server.state, ROOM_ID);
  });

  test("수정하면 방 홈으로 돌아와 바뀐 기록을 보여줘요", async ({ page, server }) => {
    await page.goto(`/rooms/${ROOM_ID}`);
    await page.getByRole("button", { name: "수정하기" }).click();
    const memo = page.getByRole("textbox", { name: MEMO_FIELD });
    await expect(memo).toHaveValue("치킨을 참았어요");
    await memo.fill("피자도 참았어요");
    await page.getByRole("button", { name: "수정하기" }).click();

    await expect(page).toHaveURL(`/rooms/${ROOM_ID}`);
    await expect(toast(page, "인증을 수정했어요")).toBeVisible();
    await expect(page.getByText("피자도 참았어요")).toBeVisible();
    expect(server.requests("PATCH /api/certifications/:certificationId")[0].body).toMatchObject({
      result: "ENDURED",
      memo: "피자도 참았어요",
      isImageKept: false,
    });
  });

  test("지우면 받은 석을 돌려놓고 다시 인증할 수 있어요", async ({ page }) => {
    await page.goto(`/rooms/${ROOM_ID}`);
    await expect(page.getByText("35 / 450석")).toBeVisible();
    await page.getByRole("button", { name: "삭제하기" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("오늘의 인증을 지울까요?")).toBeVisible();
    await dialog.getByRole("button", { name: "삭제하기" }).click();

    await expect(toast(page, "인증을 지웠어요")).toBeVisible();
    await expect(page.getByText("30 / 450석")).toBeVisible();
    await expect(page.getByRole("button", { name: "오늘의 인증 남기기" })).toBeVisible();
  });
});

test("수정 기한이 지나면 수정·삭제 버튼 대신 이유를 알려요", async ({ page, server }) => {
  certifyMe(server.state, ROOM_ID, certificationOf({ editableUntil: kstAfter(2) }));

  await page.goto(`/rooms/${ROOM_ID}`);
  await expect(page.getByText("2분동안 수정 및 삭제를 할 수 있어요.")).toBeVisible();
  await page.clock.fastForward("03:00");

  await expect(page.getByText("수정기한이 지나 수정할 수 없어요.")).toBeVisible();
  await expect(page.getByRole("button", { name: "수정하기" })).toBeHidden();
});
