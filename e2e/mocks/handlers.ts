import type { RoomGoal, RoomMembership } from "@/entities/room";
import type { BosalColor } from "@/shared/types";

import { addRoom, MY_MEMBER_ID } from "./data";
import { fail, ok } from "./envelope";
import type { Handlers } from "./server";

const ROOM_NOT_FOUND = fail(404, "ROOM_005", "방을 찾을 수 없습니다.");

/** POST /api/rooms 요청 본문이에요. */
interface CreateRoomBody {
  goal: RoomGoal;
  name: string;
  memberLimit: number;
  potGoalAmount: number;
  nickname: string;
  color: BosalColor;
}

/**
 * API별 목 핸들러예요. 흐름을 테스트하며 필요한 API를 여기에 더해요.
 * 쓰기 요청은 바뀌는 응답을 직접 고치고, 서버가 계산하는 값은 테스트가 정한 값을 써요.
 */
export const handlers: Handlers = {
  "POST /api/auth/login": () => ok({ accessToken: "e2e-token", expiresIn: 3600, isNewUser: false }),

  "GET /api/users/me": ({ state }) => ok(state.me),

  // 서버는 보낸 기록과 그 이전 기록을 모두 본 것으로 처리해요.
  "PUT /api/users/me/seen-nabal-loss": ({ state }) => {
    state.me.nabal.unseenFallenNumbers = [];
    return ok();
  },

  "GET /api/rooms/:roomId/today": ({ state, params }) => {
    const today = state.today[Number(params.roomId)];
    return today ? ok(today) : ROOM_NOT_FOUND;
  },

  "GET /api/rooms/new-color": ({ state }) => ok({ color: state.newColor }),

  "POST /api/rooms": ({ state, body }) => {
    const request = body as CreateRoomBody;
    const roomId = state.nextRoomId++;
    addRoom(state, {
      roomId,
      name: request.name,
      goal: request.goal,
      isOwner: true,
      others: [],
      myNickname: request.nickname,
      myColor: request.color,
      memberLimit: request.memberLimit,
    });
    return ok(
      {
        roomId,
        memberId: MY_MEMBER_ID,
        nickname: request.nickname,
        color: request.color,
        isNewUser: state.me.rooms.length === 1,
      } satisfies RoomMembership,
      201,
    );
  },

  "POST /api/rooms/:roomId/members/me/invite-token": () => ok({ inviteToken: "e2e-invite" }),

  // 막힌 초대도 200으로 오고 status로 나눠요.
  "GET /api/invites/:token": ({ state, params }) =>
    ok(
      state.invites[params.token]?.preview ?? {
        status: "UNAVAILABLE",
        room: null,
        inviterNickname: null,
        previousNickname: null,
      },
    ),

  "POST /api/invites/:token/join": ({ state, params, body }) => {
    const invite = state.invites[params.token];
    const room = invite?.preview.room;
    if (!invite || !room) return fail(404, "ROOM_006", "참여할 수 없는 방입니다.");
    const { nickname } = body as { nickname: string };
    addRoom(state, {
      roomId: room.roomId,
      name: room.name,
      goal: room.goal,
      isOwner: false,
      others: [],
      myNickname: nickname,
      myColor: invite.color,
    });
    return ok(
      {
        roomId: room.roomId,
        memberId: MY_MEMBER_ID,
        nickname,
        color: invite.color,
        isNewUser: state.me.rooms.length === 1,
      } satisfies RoomMembership,
      201,
    );
  },

  "GET /api/store": ({ state }) => ok(state.store),
};
