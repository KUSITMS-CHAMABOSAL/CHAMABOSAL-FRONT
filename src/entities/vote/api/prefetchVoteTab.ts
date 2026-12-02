import type { QueryClient } from "@tanstack/react-query";

import { getVoteView } from "../lib/getVoteView";
import { voteQueries } from "./voteQueries";

/**
 * 투표 탭으로 가기 전에 탭 상태를 미리 받고, 그 상태로 바로 그릴 화면의 데이터도 이어서 받아요.
 * 결과 화면이면 결과를, 목탁 수행이면 받은 톡톡을 받아요. 회차는 짐작하지 않고 탭 상태가 알려 준 회차를 써요.
 * 실패는 무시해요. 화면의 useQuery가 다시 받아 처리해요.
 */
export const prefetchVoteTab = async (queryClient: QueryClient, roomId: number) => {
  try {
    const view = getVoteView(await queryClient.query(voteQueries.tab(roomId)));
    if (view.kind === "result") await queryClient.query(voteQueries.result(view.roundId));
    if (view.kind === "moktak") await queryClient.query(voteQueries.receivedTaps(view.roundId));
  } catch {
    // 미리 받기만 실패했어요.
  }
};
