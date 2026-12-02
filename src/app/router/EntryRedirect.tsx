import { useEffect } from "react";

import { useQueryClient } from "@tanstack/react-query";
import { FullScreenLoader } from "@toss/tds-mobile";
import { Navigate, useLocation } from "react-router";

import { roomQueries } from "@/entities/room";
import { useMeQuery } from "@/entities/session";
import { type HairGuideState, paths } from "@/shared/config";

/** 방 없이 방 탭을 눌러 진입 분기로 왔을 때, 방을 고른 뒤 그 탭으로 보내려고 받아요. */
export interface EntryState {
  tab?: "home" | "vote" | "my";
}

const getRoomPath = (roomId: number, tab: EntryState["tab"]) => {
  if (tab === "my") return paths.my(roomId);
  if (tab === "vote") return paths.room.vote(roomId);
  return paths.room.home(roomId);
};

// 진입 분기예요. 참여 중인 방이 없으면 인트로로 가요. 🔖 마지막으로 본 방(Storage)은 해당 화면 이슈에서 붙여요.
const EntryRedirect = () => {
  const me = useMeQuery();
  const state = useLocation().state as EntryState | null;
  const queryClient = useQueryClient();
  const roomId = me.data?.rooms[0]?.roomId;

  // 처음 나발이 빠졌으면 곳간의 나발 설명부터 보여주고, 닫으면 원래 가려던 화면으로 가요.
  // 🔖 두 번째부터 빠지는 연출은 시안이 없어 띄우지 않고 '안 봄'으로 남겨요.
  const nabal = me.data?.nabal;
  const lastNabalLossId = nabal?.lastNabalLossId ?? null;
  const isNabalGuideFirst =
    !!nabal?.isFirstLoss && nabal.unseenFallenNumbers.length > 0 && lastNabalLossId !== null;
  const homeRoomId = !isNabalGuideFirst && state?.tab === undefined ? roomId : undefined;

  // 방이 있으면 대부분 방 홈으로 가요. 로그인과 me를 기다리는 동안 방 홈 화면 코드를 미리 받아요.
  // 라우터의 lazy와 같은 모듈이라 한 번만 받아요. 실패하면 이동할 때 라우터가 다시 받아요.
  useEffect(() => {
    import("@/pages/home").catch(() => {});
  }, []);

  // 방 홈으로 갈 방이 정해지면 화면 코드를 기다리지 않고 today를 바로 요청해요. 홈 화면은 같은 요청을 이어받아요.
  // 실패는 홈 화면의 useQuery가 다시 받아 처리해요.
  useEffect(() => {
    if (homeRoomId !== undefined) queryClient.query(roomQueries.today(homeRoomId)).catch(() => {});
  }, [queryClient, homeRoomId]);

  if (me.error) throw me.error;
  if (!me.data) return <FullScreenLoader />;
  const target = roomId === undefined ? paths.intro : getRoomPath(roomId, state?.tab);

  // Navigate는 아무것도 그리지 않아요. 갈 화면 코드를 받는 동안 이 화면이 남아 있어서 로더를 함께 그려요.
  return (
    <>
      <FullScreenLoader />
      {isNabalGuideFirst ? (
        <Navigate
          to={paths.hairGuide}
          replace
          state={{ nabalLossId: lastNabalLossId, returnTo: target } satisfies HairGuideState}
        />
      ) : (
        <Navigate to={target} replace />
      )}
    </>
  );
};

export default EntryRedirect;
