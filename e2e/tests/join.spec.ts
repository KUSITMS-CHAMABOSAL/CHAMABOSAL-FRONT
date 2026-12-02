import { expect, test, toast } from "../fixtures";
import { type InvitePreview, member, type MockState, ROOM_ID } from "../mocks/data";

const INVITE_CODE = "abc123";
const INVITED_ROOM_ID = 7;

/** 들깨와 호두가 있는 간식 참기 방에 들어올 수 있는 초대 링크를 만들어요. */
const addInvite = (state: MockState, overrides: Partial<InvitePreview> = {}) => {
  const members = [member(2, "들깨", { color: "YELLOW" }), member(3, "호두", { color: "PURPLE" })];
  state.invites[INVITE_CODE] = {
    color: "MINT",
    members,
    preview: {
      status: "JOINABLE",
      room: {
        roomId: INVITED_ROOM_ID,
        name: "간식 참기 방",
        goal: "SNACK",
        goalTitle: "간식 참기 방",
        goalDescription: "간식을 참아요",
        memberCount: members.length,
      },
      inviterNickname: "들깨",
      previousNickname: null,
      ...overrides,
    },
  };
};

/** 방에 들어간 적이 없는 처음 온 사용자예요. */
const asNewUser = (state: MockState) => {
  state.me.rooms = [];
  state.today = {};
  state.hasBeenMember = false;
};

test.describe("초대로 참여", () => {
  test.describe("기기에 온보딩을 본 기록이 없을 때", () => {
    test.use({ deviceStorage: {} });

    test("처음 온 사람은 닉네임과 보살을 받고 온보딩을 거쳐 방 홈으로 가요", async ({
      page,
      server,
    }) => {
      asNewUser(server.state);
      addInvite(server.state);

      await page.goto(`/invite?code=${INVITE_CODE}`);
      // 분석 로그에 남지 않게 초대 코드를 주소에서 지워요.
      await expect(page).toHaveURL("/invite");
      await page.getByRole("button", { name: "참여하기" }).click();
      await page.getByRole("textbox").fill("새싹");
      await page.getByRole("button", { name: "다음" }).click();
      await page.getByRole("button", { name: "내 보살 받기" }).click();
      await page.getByRole("button", { name: "스킵하기" }).click();

      await expect(page).toHaveURL(`/rooms/${INVITED_ROOM_ID}`);
      await expect(page.getByText("오늘의 보살들")).toBeVisible();
      expect(server.requests("POST /api/invites/:token/join")[0].body).toEqual({
        nickname: "새싹",
      });
    });

    test("다른 방이 있으면 기록이 없어도 온보딩 없이 방 홈으로 가요", async ({ page, server }) => {
      addInvite(server.state);

      await page.goto(`/invite?code=${INVITE_CODE}`);
      await page.getByRole("button", { name: "참여하기" }).click();
      await page.getByRole("textbox").fill("새싹");
      await page.getByRole("button", { name: "다음" }).click();
      await page.getByRole("button", { name: "내 보살 받기" }).click();

      await expect(page).toHaveURL(`/rooms/${INVITED_ROOM_ID}`);
    });
  });

  test("방이 가득 찼으면 들어갈 수 없다고 알리고 처음으로 보내요", async ({ page, server }) => {
    addInvite(server.state, { status: "ROOM_FULL" });

    await page.goto(`/invite?code=${INVITE_CODE}`);
    await expect(page.getByText("방이 가득 찼어요.")).toBeVisible();
    await page.getByRole("button", { name: "처음으로" }).click();

    await expect(page).toHaveURL(`/rooms/${ROOM_ID}`);
  });

  test("이미 멤버인 방이면 바로 그 방 홈으로 가요", async ({ page, server }) => {
    addInvite(server.state, {
      status: "ALREADY_MEMBER",
      room: {
        roomId: ROOM_ID,
        name: "배달 끊기 방",
        goal: "DELIVERY",
        goalTitle: "배달 끊기 방",
        goalDescription: "배달을 끊어요",
        memberCount: 3,
      },
    });

    await page.goto(`/invite?code=${INVITE_CODE}`);

    await expect(page).toHaveURL(`/rooms/${ROOM_ID}`);
    expect(server.requests("POST /api/invites/:token/join")).toHaveLength(0);
  });
});

test.describe("방 만들기", () => {
  test.describe("처음 온 사람", () => {
    test.use({ deviceStorage: {} });

    // 장마다 넘기는 애니메이션이 끝나야 다음 장으로 넘어가서, 애니메이션을 켠 채로도 돌려요.
    test(
      "온보딩 6장을 끝까지 넘기면 방 만들기로 가고 다시 보여주지 않아요",
      { tag: "@motion" },
      async ({ page, server }) => {
        asNewUser(server.state);

        await page.goto("/rooms/new");
        await page.getByRole("textbox").fill("새싹");
        await page.getByRole("button", { name: "다음" }).click();
        await page.getByRole("button", { name: "내 보살 받기" }).click();

        const pages = page.locator("section");
        await expect(pages).toHaveCount(6);
        // 위로 쓸어 넘기지 못하는 사용자를 위한 [다음 화면]이에요. 화면에는 숨겨져 있어 키보드로 눌러요.
        for (let index = 1; index < 6; index++) {
          await page.getByRole("button", { name: "다음 화면" }).press("Enter");
          await expect(pages.nth(index)).toHaveAttribute("aria-hidden", "false");
        }
        await page.getByRole("button", { name: "다음 화면" }).press("Enter");

        await expect(page.getByRole("radiogroup", { name: "절약 목표" })).toBeVisible();
        expect(
          await page.evaluate(() => localStorage.getItem("__ait_storage:serviceTourSeen")),
        ).toBe("true");
      },
    );
  });

  test("목표를 고르면 방 이름이 채워지고, 만든 뒤 초대 링크를 복사하고 방으로 가요", async ({
    page,
    server,
  }) => {
    const newRoomId = server.state.nextRoomId;

    await page.goto("/rooms/new");
    await page.getByRole("textbox").fill("새싹");
    await page.getByRole("button", { name: "다음" }).click();
    await page.getByRole("button", { name: "내 보살 받기" }).click();
    await page.getByRole("radio", { name: "간식 참기" }).click();
    await expect(page.getByRole("textbox", { name: "방 이름" })).toHaveValue("간식 참기 방");
    await page.getByRole("button", { name: "방 만들기" }).click();

    await page.getByRole("button", { name: "친구 초대하기" }).click();
    await expect(toast(page, "초대링크를 복사했어요.")).toBeVisible();
    await page.getByRole("button", { name: "내 방으로 가기" }).click();

    await expect(page).toHaveURL(`/rooms/${newRoomId}`);
    expect(server.requests("POST /api/rooms")[0].body).toMatchObject({
      goal: "SNACK",
      name: "간식 참기 방",
      nickname: "새싹",
      color: server.state.newColor,
    });
  });
});
