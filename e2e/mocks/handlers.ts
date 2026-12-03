import type { RoomGoal, RoomMembership } from "@/entities/room";
import type { BosalColor, CertificationResult } from "@/shared/types";

import {
  addRoom,
  certificationOf,
  certifyMe,
  IMAGE_URL,
  type MockState,
  MY_MEMBER_ID,
  removeRoom,
} from "./data";
import { STORAGE_ORIGIN } from "./origin";
import { kstAfter, NOW } from "./time";
import { fail, ok } from "./envelope";
import type { Handlers } from "./server";

const ROOM_NOT_FOUND = fail(404, "ROOM_005", "방을 찾을 수 없습니다.");

/** 인증 번호로 오늘 탭의 내 인증을 찾아요. */
const findMyCertification = (state: MockState, certificationId: number) => {
  for (const today of Object.values(state.today)) {
    const me = today.members.find(member => member.isMe);
    if (me?.certification?.certificationId === certificationId) return { today, me };
  }
};

const CERTIFICATION_NOT_FOUND = fail(404, "CERT_002", "없거나 삭제된 인증입니다.");
const ROUND_NOT_FOUND = fail(404, "ROUND_001", "회차를 찾을 수 없습니다.");
const NOT_ENOUGH_RICE = fail(409, "STORE_001", "공양미가 부족합니다.");

/** 나발 한 가닥을 다시 심는 값이에요(API 문서: 개당 15석). */
const NABAL_PRICE = 15;
const VOTE_CLOSED = fail(409, "VOTE_001", "투표 중이 아닙니다.");

/** 회차 번호로 그 회차를 진행 중인 방을 찾아요. */
const findRoomOfRound = (state: MockState, roundId: number) =>
  Object.values(state.today).find(today => today.round.roundId === roundId)?.room.roomId;

/** 서버 기준 이번 달(yyyy-MM)이에요. */
const NOW_MONTH = new Date(NOW.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 7);

/** POST /api/rooms/{roomId}/certifications 요청 본문이에요. */
interface CertificationCreateBody {
  result: CertificationResult;
  memo: string;
  spentAmount?: number;
  imageKey?: string;
}

/** PATCH /api/certifications/{id} 요청 본문이에요. */
interface CertificationUpdateBody extends CertificationCreateBody {
  isImageKept: boolean;
}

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
    const isNewUser = !state.hasBeenMember;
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
        isNewUser,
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
    if (!invite || !room) return fail(403, "ROOM_006", "들어갈 수 없는 방입니다.");
    const { nickname } = body as { nickname: string };
    const isNewUser = !state.hasBeenMember;
    addRoom(state, {
      roomId: room.roomId,
      name: room.name,
      goal: room.goal,
      isOwner: false,
      others: invite.members,
      myNickname: nickname,
      myColor: invite.color,
    });
    return ok(
      {
        roomId: room.roomId,
        memberId: MY_MEMBER_ID,
        nickname,
        color: invite.color,
        isNewUser,
      } satisfies RoomMembership,
      201,
    );
  },

  "GET /api/store": ({ state }) => ok(state.store),

  // 사는 순간 입혀요. 같은 슬롯에 입고 있던 아이템은 벗고 보유로 남아요.
  "POST /api/items/:itemId/purchases": ({ state, params }) => {
    const item = state.store.items.find(item => item.itemId === Number(params.itemId));
    if (!item) return fail(404, "STORE_002", "없는 아이템입니다.");
    if (item.isOwned) return fail(409, "STORE_003", "이미 보유한 아이템입니다.");
    if (state.store.riceBalance < item.price) return NOT_ENOUGH_RICE;
    state.store.riceBalance -= item.price;
    for (const other of state.store.items) if (other.slot === item.slot) other.isEquipped = false;
    item.isOwned = true;
    item.isEquipped = true;
    state.me.equippedItemCodes = state.store.items.filter(i => i.isEquipped).map(i => i.code);
    return ok(
      {
        riceBalance: state.store.riceBalance,
        equippedItemIds: state.store.items.filter(i => i.isEquipped).map(i => i.itemId),
      },
      201,
    );
  },

  // 착용 목록을 통째로 바꿔요. 목록에 없는 아이템은 벗어요.
  "PUT /api/users/me/equipped-items": ({ state, body }) => {
    const { itemIds } = body as { itemIds: number[] };
    for (const item of state.store.items) item.isEquipped = itemIds.includes(item.itemId);
    state.me.equippedItemCodes = state.store.items.filter(i => i.isEquipped).map(i => i.code);
    return ok();
  },

  "POST /api/users/me/nabal-replants": ({ state, body }) => {
    const { nabalNumbers } = body as { nabalNumbers: number[] };
    const { nabal } = state.me;
    if (nabalNumbers.some(number => !nabal.fallenNumbers.includes(number)))
      return fail(409, "NABAL_001", "빠지지 않은 나발입니다.");
    const price = NABAL_PRICE * nabalNumbers.length;
    if (state.store.riceBalance < price) return NOT_ENOUGH_RICE;
    state.store.riceBalance -= price;
    nabal.fallenNumbers = nabal.fallenNumbers.filter(number => !nabalNumbers.includes(number));
    return ok({ riceBalance: state.store.riceBalance, fallenNumbers: nabal.fallenNumbers }, 201);
  },

  "GET /api/rooms/:roomId/vote": ({ state, params }) => {
    const vote = state.vote[Number(params.roomId)];
    return vote ? ok(vote) : ROOM_NOT_FOUND;
  },

  // 투표하면 내 투표 탭이 투표 완료로 바뀌어요. 마감 여부는 테스트가 상태로 정해요.
  "POST /api/rounds/:roundId/votes": ({ state, params }) => {
    const roomId = findRoomOfRound(state, Number(params.roundId));
    const vote = roomId === undefined ? undefined : state.vote[roomId];
    if (roomId === undefined || vote?.status !== "VOTING") return VOTE_CLOSED;
    state.vote[roomId] = {
      status: "VOTED",
      roundId: vote.roundId,
      roundDate: vote.roundDate,
      closesAt: vote.closesAt,
      votedCount: vote.votedCount + 1,
      voterCount: vote.voterCount,
    };
    return ok({ riceEarned: 5, potEarned: 5, isClosed: false }, 201);
  },

  "GET /api/rounds/:roundId/result": ({ state, params }) => {
    const result = state.results[Number(params.roundId)];
    return result ? ok(result) : ROUND_NOT_FOUND;
  },

  "PUT /api/rooms/:roomId/members/me/seen-result": ({ state, params }) => {
    const roomId = Number(params.roomId);
    const vote = state.vote[roomId];
    if (vote?.status === "RESULT_UNSEEN") state.vote[roomId] = { ...vote, status: "RESULT_SEEN" };
    const today = state.today[roomId];
    if (today) today.entry.unseenResultRoundId = null;
    return ok();
  },

  "POST /api/rounds/:roundId/taps/start": () => ok(undefined, 201),

  "POST /api/rounds/:roundId/taps": () => ok({ riceEarned: 5, potEarned: 5 }, 201),

  "GET /api/rounds/:roundId/taps/received": ({ state, params }) => {
    const taps = state.receivedTaps[Number(params.roundId)];
    return taps ? ok(taps) : ROUND_NOT_FOUND;
  },

  "POST /api/rounds/:roundId/moktak": ({ state, params }) => {
    const taps = state.receivedTaps[Number(params.roundId)];
    if (taps) taps.isMoktakDone = true;
    return ok({ riceEarned: 10 }, 201);
  },

  // 달을 비우면 서버 기준 이번 달이에요.
  "GET /api/rooms/:roomId/members/me/calendar": ({ state, params, query }) =>
    ok({
      month: query.get("month") ?? NOW_MONTH,
      calendar: state.calendar[Number(params.roomId)] ?? [],
    }),

  "GET /api/rooms/:roomId/members/me/leave-preview": ({ state }) =>
    ok({ riceToLose: state.riceToLose }),

  "PATCH /api/rooms/:roomId/members/me/nickname": ({ state, params, body }) => {
    const roomId = Number(params.roomId);
    const { nickname } = body as { nickname: string };
    const room = state.me.rooms.find(room => room.roomId === roomId);
    if (!room) return ROOM_NOT_FOUND;
    room.nickname = nickname;
    const me = state.today[roomId]?.members.find(member => member.isMe);
    if (me) me.nickname = nickname;
    return ok();
  },

  "DELETE /api/rooms/:roomId/members/me": ({ state, params }) => {
    removeRoom(state, Number(params.roomId));
    return ok();
  },

  "DELETE /api/rooms/:roomId/members/:memberId": ({ state, params }) => {
    const today = state.today[Number(params.roomId)];
    if (!today) return ROOM_NOT_FOUND;
    today.members = today.members.filter(member => member.memberId !== Number(params.memberId));
    today.room.memberCount = today.members.length;
    return ok();
  },

  "POST /api/rooms/:roomId/pot-decision/continue": ({ state, params }) => {
    const today = state.today[Number(params.roomId)];
    if (!today) return ROOM_NOT_FOUND;
    today.me.isPotDecisionPending = false;
    return ok();
  },

  "DELETE /api/rooms/:roomId": ({ state, params }) => {
    removeRoom(state, Number(params.roomId));
    return ok();
  },

  "POST /api/certifications/upload-urls": () =>
    ok({ uploadUrl: `${STORAGE_ORIGIN}/upload/photo-1`, imageKey: "photo-1", expiresIn: 300 }, 201),

  // presigned URL로 사진을 올려요. 저장소는 빈 본문으로 답해요.
  "PUT /upload/:imageKey": () => ({ status: 200, body: undefined }),

  "POST /api/rooms/:roomId/certifications": ({ state, params, body }) => {
    const roomId = Number(params.roomId);
    const today = state.today[roomId];
    if (!today) return ROOM_NOT_FOUND;
    if (today.members.find(member => member.isMe)?.certification) {
      return fail(409, "CERT_001", "이미 인증했습니다.");
    }
    const request = body as CertificationCreateBody;
    const certificationId = state.certification.nextId++;
    const certification = certificationOf({
      certificationId,
      result: request.result,
      memo: request.memo,
      spentAmount: request.spentAmount ?? null,
      imageUrl: request.imageKey ? IMAGE_URL : null,
      certifiedAt: kstAfter(0),
      editableUntil: kstAfter(10),
    });
    certifyMe(state, roomId, certification);
    return ok(
      {
        certificationId,
        roundDate: certification.certifiedAt.slice(0, 10),
        certifiedAt: certification.certifiedAt,
        editableUntil: certification.editableUntil,
        riceEarned: state.certification.riceAmount,
        potEarned: state.certification.potAmount,
        isVoteStarted: false,
      },
      201,
    );
  },

  "PATCH /api/certifications/:certificationId": ({ state, params, body }) => {
    const found = findMyCertification(state, Number(params.certificationId));
    if (!found?.me.certification) return CERTIFICATION_NOT_FOUND;
    const request = body as CertificationUpdateBody;
    const certification = found.me.certification;
    certification.result = request.result;
    certification.memo = request.memo;
    certification.spentAmount = request.spentAmount ?? null;
    if (request.imageKey) certification.imageUrl = IMAGE_URL;
    else if (!request.isImageKept) certification.imageUrl = null;
    return ok({
      certificationId: certification.certificationId,
      result: certification.result,
      memo: certification.memo,
      spentAmount: certification.spentAmount,
      imageUrl: certification.imageUrl,
      editableUntil: certification.editableUntil,
    });
  },

  "DELETE /api/certifications/:certificationId": ({ state, params }) => {
    const found = findMyCertification(state, Number(params.certificationId));
    if (!found) return CERTIFICATION_NOT_FOUND;
    found.me.certification = null;
    found.today.round.certifiedCount -= 1;
    found.today.pot.amount -= state.certification.potAmount;
    state.store.riceBalance -= state.certification.riceAmount;
    return ok({
      riceRecalled: state.certification.riceAmount,
      potRecalled: state.certification.potAmount,
    });
  },
};
