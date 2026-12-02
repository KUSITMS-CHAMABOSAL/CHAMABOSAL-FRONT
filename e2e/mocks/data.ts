import type { CalendarDay } from "@/entities/certification";
import type { StoreResponse } from "@/entities/item";
import type { RoomGoal, TodayMember, TodayResponse, useInvitePreviewQuery } from "@/entities/room";
import type { MeResponse } from "@/entities/session";
import type { BosalColor } from "@/shared/types";

/** GET /api/invites/{token} 응답이에요. 방 배럴이 이 타입을 내보내지 않아 조회 훅에서 꺼내요. */
export type InvitePreview = NonNullable<ReturnType<typeof useInvitePreviewQuery>["data"]>;

/** 초대 링크 하나예요. 참여하면 `color` 보살로 `roomId` 방에 들어가요. */
export interface MockInvite {
  preview: InvitePreview;
  color: BosalColor;
}

/**
 * 목의 상태예요. 화면이 받는 응답 모양 그대로 들고 있어요.
 * 기본은 방 하나에 3명이 있고, 오늘 회차는 인증 중이며 아무도 인증하지 않은 상태예요.
 * 테스트마다 새로 만들어서 서로 영향을 주지 않아요.
 */
export interface MockState {
  me: MeResponse;
  /** 방 번호별 오늘 탭 응답 */
  today: Record<number, TodayResponse>;
  store: StoreResponse;
  /** 초대 코드별 초대 */
  invites: Record<string, MockInvite>;
  /** 방 만들기에서 뽑힐 보살 색 */
  newColor: BosalColor;
  /** 새로 만들거나 들어가는 방이 받을 번호 */
  nextRoomId: number;
  /** 방 번호별 이번 달 내 인증 기록 */
  calendar: Record<number, CalendarDay[]>;
  /** 지금 나가면 사라질 공양미 */
  riceToLose: number;
}

export const ROOM_ID = 1;
export const ROUND_ID = 101;
export const MY_NICKNAME = "참깨";
export const MY_MEMBER_ID = 1;

export const member = (memberId: number, nickname: string, overrides: Partial<TodayMember> = {}) =>
  ({
    memberId,
    nickname,
    color: "PINK",
    equippedItemCodes: [],
    fallenNabalNumbers: [],
    isMe: false,
    monthlyEnduredCount: 0,
    monthlyPickedCount: 0,
    certification: null,
    ...overrides,
  }) satisfies TodayMember;

interface RoomSeed {
  roomId: number;
  name: string;
  goal: RoomGoal;
  isOwner: boolean;
  /** 나 말고 이미 있는 멤버 */
  others: TodayMember[];
  myNickname: string;
  myColor: BosalColor;
  memberLimit?: number;
}

/** 인증 중인 오늘 회차에 아무도 인증하지 않은 방의 오늘 탭이에요. */
const createToday = (seed: RoomSeed): TodayResponse => ({
  room: {
    roomId: seed.roomId,
    name: seed.name,
    goal: seed.goal,
    memberCount: seed.others.length + 1,
    memberLimit: seed.memberLimit ?? 4,
    isOwner: seed.isOwner,
    potCompletedCount: 0,
    hasVotingRound: false,
    daysTogether: 3,
  },
  pot: { amount: 30, goalAmount: 450, rewardAmount: 45 },
  round: {
    roundId: ROUND_ID,
    status: "CERTIFYING",
    certifiedCount: 0,
    isAllCertified: false,
    isCertificationOpen: true,
  },
  members: [
    member(MY_MEMBER_ID, seed.myNickname, { isMe: true, color: seed.myColor }),
    ...seed.others,
  ],
  me: { isLastCertifier: false, receivedPokeCount: 0, isPotDecisionPending: false },
  entry: { unseenResultRoundId: null, hasUnseenPotCelebration: false },
});

/** 내가 방에서 나간 상태로 만들어요. 내 방 목록과 그 방의 오늘 탭이 함께 사라져요. */
export const removeRoom = (state: MockState, roomId: number) => {
  state.me.rooms = state.me.rooms.filter(room => room.roomId !== roomId);
  delete state.today[roomId];
};

/** 내가 방에 들어간 상태로 만들어요. 내 방 목록과 그 방의 오늘 탭이 함께 생겨요. */
export const addRoom = (state: MockState, seed: RoomSeed) => {
  state.me.rooms.push({
    roomId: seed.roomId,
    name: seed.name,
    nickname: seed.myNickname,
    color: seed.myColor,
    hasUnseen: false,
  });
  state.today[seed.roomId] = createToday(seed);
};

export const createState = (): MockState => {
  const state: MockState = {
    me: {
      isPokePushEnabled: false,
      isResultPushEnabled: false,
      isVoteOpenedPushEnabled: false,
      isCertReminderPushEnabled: false,
      isCertReminderAgreed: false,
      equippedItemCodes: [],
      rooms: [],
      canCreateRoom: true,
      nabal: {
        fallenNumbers: [],
        unseenFallenNumbers: [],
        lastNabalLossId: null,
        isFirstLoss: false,
      },
    },
    today: {},
    store: {
      riceBalance: 120,
      defenseTicket: { status: "NONE", count: 0, isUsedThisWeek: false },
      items: [
        {
          itemId: 1,
          code: "SANTA_HAT",
          name: "산타 모자",
          price: 100,
          slot: "HAT",
          isOwned: false,
          isEquipped: false,
        },
        {
          itemId: 8,
          code: "SUNGLASSES",
          name: "선글라스",
          price: 50,
          slot: "FACE",
          isOwned: false,
          isEquipped: false,
        },
        {
          itemId: 14,
          code: "JADE_RING",
          name: "옥반지",
          price: 100,
          slot: "ACCESSORY",
          isOwned: false,
          isEquipped: false,
        },
      ],
    },
    invites: {},
    newColor: "PURPLE",
    nextRoomId: 2,
    calendar: {},
    riceToLose: 20,
  };
  addRoom(state, {
    roomId: ROOM_ID,
    name: "배달 끊기 방",
    goal: "DELIVERY",
    isOwner: true,
    others: [member(2, "들깨", { color: "MINT" }), member(3, "호두", { color: "YELLOW" })],
    myNickname: MY_NICKNAME,
    myColor: "PINK",
  });
  return state;
};
