import type { CalendarDay } from "@/entities/certification";
import type { StoreResponse } from "@/entities/item";
import type {
  RoomGoal,
  TodayCertification,
  TodayMember,
  TodayResponse,
  useInvitePreviewQuery,
} from "@/entities/room";
import type { MeResponse } from "@/entities/session";
import type {
  ReceivedTapsResponse,
  RoundResultResponse,
  VoteCandidate,
  VoteTabStatusResponse,
} from "@/entities/vote";
import type { BosalColor } from "@/shared/types";

import { kstAfter } from "./time";

/** GET /api/invites/{token} 응답이에요. 방 배럴이 이 타입을 내보내지 않아 조회 훅에서 꺼내요. */
export type InvitePreview = NonNullable<ReturnType<typeof useInvitePreviewQuery>["data"]>;

/** 초대 링크 하나예요. 참여하면 `color` 보살로 `roomId` 방에 들어가요. */
export interface MockInvite {
  preview: InvitePreview;
  color: BosalColor;
  /** 이미 방에 있는 멤버예요. 참여하면 이 멤버들과 함께 방에 들어가요. */
  members: TodayMember[];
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
  /**
   * 방 멤버였던 적이 있는지예요. 나간 방도 포함해서, 방을 모두 나가도 true로 남아요.
   * 서버는 처음 방에 들어갈 때만 `isNewUser: true`를 줘요.
   */
  hasBeenMember: boolean;
  /** 방 번호별 이번 달 내 인증 기록 */
  calendar: Record<number, CalendarDay[]>;
  /** 지금 나가면 사라질 공양미 */
  riceToLose: number;
  /** 방 번호별 투표 탭 상태 */
  vote: Record<number, VoteTabStatusResponse>;
  /** 회차별 투표 결과 */
  results: Record<number, RoundResultResponse>;
  /** 회차별 내가 받은 톡톡 */
  receivedTaps: Record<number, ReceivedTapsResponse>;
  /** 인증을 등록하거나 지울 때 서버가 계산하는 값이에요. 테스트가 정해요. */
  certification: {
    nextId: number;
    /** 등록하면 한 솥에 들어가는 석, 지우면 돌려놓는 석 */
    potAmount: number;
    /** 등록하면 받는 개인 공양미, 지우면 돌려놓는 공양미 */
    riceAmount: number;
  };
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

/** 1×1 투명 PNG예요. 인증 사진 주소로 써서 사진을 받으러 네트워크에 나가지 않아요. */
export const IMAGE_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

/** 방금 등록해 아직 고칠 수 있는 참았어요 인증이에요. */
export const certificationOf = (
  overrides: Partial<TodayCertification> = {},
): TodayCertification => ({
  certificationId: 77,
  result: "ENDURED",
  memo: "치킨을 참았어요",
  spentAmount: null,
  imageUrl: null,
  certifiedAt: kstAfter(-1),
  goodCount: 0,
  badCount: 0,
  myReaction: null,
  editableUntil: kstAfter(9),
  lockReason: null,
  ...overrides,
});

/** 오늘 이 방에서 내가 인증한 상태로 만들어요. 인증 수, 한 솥 석, 내 공양미도 함께 늘어요. */
export const certifyMe = (
  state: MockState,
  roomId: number,
  certification: TodayCertification = certificationOf(),
) => {
  const today = state.today[roomId];
  const me = today.members.find(member => member.isMe)!;
  me.certification = certification;
  today.round.certifiedCount += 1;
  today.pot.amount += state.certification.potAmount;
  state.store.riceBalance += state.certification.riceAmount;
};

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
  state.hasBeenMember = true;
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
    hasBeenMember: false,
    calendar: {},
    riceToLose: 20,
    certification: { nextId: 77, potAmount: 5, riceAmount: 5 },
    vote: {},
    results: {},
    receivedTaps: {},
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
  state.vote[ROOM_ID] = {
    status: "BEFORE_FIRST_VOTE",
    uncertifiedCount: 2,
    firstUncertifiedMember: { memberId: 2, nickname: "들깨", color: "MINT" },
  };
  return state;
};

const ROUND_DATE = kstAfter(0).slice(0, 10);

/** 기본 방의 다른 멤버 두 명이에요. 둘 다 참았어요로 인증했어요. */
export const CANDIDATES: VoteCandidate[] = [
  {
    memberId: 2,
    nickname: "들깨",
    color: "MINT",
    equippedItemCodes: [],
    certification: {
      result: "ENDURED",
      memo: "커피를 참았어요",
      spentAmount: null,
      imageUrl: null,
      certifiedAt: kstAfter(-120),
    },
  },
  {
    memberId: 3,
    nickname: "호두",
    color: "YELLOW",
    equippedItemCodes: [],
    certification: {
      result: "FAILED",
      memo: "야식을 시켰어요",
      spentAmount: 15000,
      imageUrl: null,
      certifiedAt: kstAfter(-90),
    },
  },
];

/** 모두 인증해 투표가 열렸고 나는 아직 투표하지 않은 상태로 만들어요. */
export const openVoting = (state: MockState, roomId = ROOM_ID) => {
  state.today[roomId].room.hasVotingRound = true;
  state.today[roomId].round.status = "VOTING";
  state.vote[roomId] = {
    status: "VOTING",
    roundId: ROUND_ID,
    roundDate: ROUND_DATE,
    closesAt: kstAfter(120),
    votedCount: 0,
    voterCount: 3,
    candidates: CANDIDATES,
  };
};

/** 투표가 끝나 `picked`가 지목된 결과예요. 나는 지목되지 않았고 톡톡을 보낼 수 있어요. */
export const resultOf = (overrides: Partial<RoundResultResponse> = {}): RoundResultResponse => ({
  roundId: ROUND_ID,
  roundDate: ROUND_DATE,
  resultType: "PICKED",
  picked: {
    memberId: 3,
    nickname: "호두",
    color: "YELLOW",
    equippedItemCodes: [],
    isLeft: false,
    certificationResult: "FAILED",
    spentAmount: 15000,
  },
  voteCounts: [],
  allBosalCount: null,
  isMePicked: false,
  defenseUsableUntil: null,
  defenseTicketCount: null,
  canUseDefense: false,
  canTap: true,
  isTapExpired: false,
  tappedMemberCount: 0,
  isDefensePending: false,
  ...overrides,
});

/** 결과가 발표된 상태로 만들어요. `seen`이 false면 앱을 열 때 결과부터 보여줘요. */
export const announceResult = (
  state: MockState,
  {
    seen,
    result = resultOf(),
    roomId = ROOM_ID,
  }: { seen: boolean; result?: RoundResultResponse; roomId?: number },
) => {
  state.today[roomId].round.status = "ANNOUNCED";
  state.results[result.roundId] = result;
  state.today[roomId].entry.unseenResultRoundId = seen ? null : result.roundId;
  state.vote[roomId] = {
    status: seen ? "RESULT_SEEN" : "RESULT_UNSEEN",
    roundId: result.roundId,
    roundDate: result.roundDate,
  };
};
