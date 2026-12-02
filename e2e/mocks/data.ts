import type { StoreResponse } from "@/entities/item";
import type { TodayMember, TodayResponse } from "@/entities/room";
import type { MeResponse } from "@/entities/session";

/**
 * 목의 기본 상태예요. 화면이 받는 응답 모양 그대로 들고 있어요.
 * 기본은 방 하나에 3명이 있고, 오늘 회차는 인증 중이며 아무도 인증하지 않은 상태예요.
 * 테스트마다 새로 만들어서 서로 영향을 주지 않아요.
 */
export interface MockState {
  me: MeResponse;
  /** 방 번호별 오늘 탭 응답 */
  today: Record<number, TodayResponse>;
  store: StoreResponse;
}

export const ROOM_ID = 1;
export const ROUND_ID = 101;
export const MY_NICKNAME = "참깨";

const member = (memberId: number, nickname: string, overrides: Partial<TodayMember> = {}) =>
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

export const createState = (): MockState => ({
  me: {
    isPokePushEnabled: false,
    isResultPushEnabled: false,
    isVoteOpenedPushEnabled: false,
    isCertReminderPushEnabled: false,
    isCertReminderAgreed: false,
    equippedItemCodes: [],
    rooms: [
      {
        roomId: ROOM_ID,
        name: "배달 끊기 방",
        nickname: MY_NICKNAME,
        color: "PINK",
        hasUnseen: false,
      },
    ],
    canCreateRoom: true,
    nabal: {
      fallenNumbers: [],
      unseenFallenNumbers: [],
      lastNabalLossId: null,
      isFirstLoss: false,
    },
  },
  today: {
    [ROOM_ID]: {
      room: {
        roomId: ROOM_ID,
        name: "배달 끊기 방",
        goal: "DELIVERY",
        memberCount: 3,
        memberLimit: 4,
        isOwner: true,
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
        member(1, MY_NICKNAME, { isMe: true }),
        member(2, "들깨", { color: "MINT" }),
        member(3, "호두", { color: "YELLOW" }),
      ],
      me: { isLastCertifier: false, receivedPokeCount: 0, isPotDecisionPending: false },
      entry: { unseenResultRoundId: null, hasUnseenPotCelebration: false },
    },
  },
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
});
